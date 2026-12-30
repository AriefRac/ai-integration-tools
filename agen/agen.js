// Pintu masuk: menyatukan otak, halaman, dan panel.
import { buatTanya, jalankanAgen } from './otak.js'
import { bacaHalaman, lakukan } from './halaman.js'
import { buatPanel } from './panel.js'

// Tanpa query string, karena alamat bisa memuat data pribadi di sana.
function baca() {
  const { teks, elemen } = bacaHalaman()
  return { teks: `Halaman "${document.title}" di ${location.pathname}${location.hash}\n${teks}`, elemen }
}

// ambilKey menerima fungsi yang meminta key lewat panel. Tanpa ambilKey, permintaan dikirim tanpa key.
export function mulaiAgen({ url, model, instruksi = '', ambilKey = async () => null, fetch }) {
  let key = null
  let siap = false
  let henti = null // AbortController selama agen bekerja

  const panel = buatPanel({
    padaKirim: (teks) => jalankan(teks).catch((err) => panel.tulis('galat', err.message)),
    padaBerhenti: () => henti?.abort(),
  })
  const kirim = buatTanya({ url, model, ambilKey: () => key, fetch })
  const tanya = (pesan, sinyal) => {
    console.log('Dikirim ke LLM:\n' + pesan[1].content)
    return kirim(pesan, sinyal)
  }
  ambilKey(panel.mintaKey).then((k) => { key = k; siap = true }, (err) => panel.tulis('galat', err.message))

  async function jalankan(perintah) {
    if (!siap) throw new Error('Isi API key dulu di panel.')
    if (henti) throw new Error('Agen masih mengerjakan perintah sebelumnya. Hentikan dulu dari panelnya.')
    henti = new AbortController()
    panel.buka()
    panel.tulis('pengguna', perintah)
    panel.sibuk(true)
    try {
      const hasil = await jalankanAgen({
        perintah, instruksi, tanya, baca, lakukan, sinyal: henti.signal,
        padaLangkah: (teks) => panel.tulis('langkah', teks),
      })
      panel.tulis(hasil.status === 'batal' ? 'galat' : 'agen', hasil.pesan)
      return hasil
    } finally {
      henti = null
      panel.sibuk(false)
    }
  }
  return { jalankan, buka: panel.buka }
}
