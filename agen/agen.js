// Pintu masuk: menyatukan otak, halaman, dan panel.
import { GalatLayanan, buatTanya, jalankanAgen } from './otak.js'
import { bacaHalaman, lakukan } from './halaman.js'
import { buatPanel } from './panel.js'

const MAKS_PERCAKAPAN = 5

// Query string dan bagian sejenis di belakang # dibuang, karena bisa memuat token atau data pribadi.
function baca() {
  const { teks, elemen } = bacaHalaman()
  return { teks: `Halaman "${document.title}" di ${location.pathname}${location.hash.split(/[?&=]/)[0]}\n${teks}`, elemen }
}

// ambilKey menerima fungsi yang meminta key lewat panel. Tanpa ambilKey, permintaan dikirim tanpa key.
// Perintah dari panel membawa percakapan sebelumnya, sedangkan jalankan() selalu mulai baru.
export function mulaiAgen({ url, model, instruksi = '', ambilKey = async () => null, fetch }) {
  let key = null
  let siap = false
  let henti = null // AbortController selama agen bekerja
  const percakapan = []
  const memuatKey = (teks) => Boolean(key) && teks.includes(key)

  const panel = buatPanel({
    padaKirim: (teks) => kerjakan(teks, percakapan.slice(-MAKS_PERCAKAPAN)).catch((err) => panel.tulis('galat', err.message)),
    padaBerhenti: () => henti?.abort(),
  })
  const kirim = buatTanya({ url, model, ambilKey: () => key, fetch })
  const tanya = async (pesan, sinyal) => {
    if (pesan.some((p) => memuatKey(p.content))) throw new GalatLayanan('Dihentikan: API key terlihat di halaman. Hapus dulu dari sana, lalu ulangi.')
    console.log('Dikirim ke LLM:\n' + pesan[1].content)
    return kirim(pesan, sinyal)
  }
  ambilKey(panel.mintaKey).then((k) => { key = k; siap = true }, (err) => panel.tulis('galat', err.message))

  async function kerjakan(perintah, sebelumnya) {
    if (!siap) throw new Error('Isi API key dulu di panel.')
    if (henti) throw new Error('Agen masih mengerjakan perintah sebelumnya. Hentikan dulu dari panelnya.')
    if (memuatKey(perintah)) throw new Error('Perintah memuat API key, jadi tidak dikirim. Tulis ulang tanpa key itu.')
    henti = new AbortController()
    panel.buka()
    panel.tulis('pengguna', perintah)
    panel.sibuk(true)
    try {
      const hasil = await jalankanAgen({
        perintah, instruksi, percakapan: sebelumnya, tanya, baca, lakukan, sinyal: henti.signal,
        padaLangkah: (teks) => panel.tulis('langkah', teks),
      })
      panel.tulis(hasil.status === 'batal' ? 'galat' : 'agen', hasil.pesan)
      percakapan.push({ perintah, jawaban: hasil.pesan })
      return hasil
    } finally {
      henti = null
      panel.sibuk(false)
    }
  }
  return { jalankan: (perintah) => kerjakan(perintah, []), buka: panel.buka }
}
