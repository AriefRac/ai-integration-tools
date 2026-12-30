// Papan uji: mengirim perintah yang sama ke tiap agen dan menilai isi tokonya.
import { TUGAS } from './tugas.js'
import { tokoKosong } from './logika.js'
import { kunci, baca, tulis, hapus, statusPercobaan, buatPercobaan, ringkas, tanpaPercobaan } from './percobaan.js'

const AGEN = ['rover', 'page-agent', 'agen-sendiri']
const MAKS_PERCOBAAN = 3
const angka = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })

function el(tag, atribut = {}, ...anak) {
  const e = document.createElement(tag)
  for (const [nama, nilai] of Object.entries(atribut)) {
    if (typeof nilai === 'function' || typeof nilai === 'boolean') e[nama] = nilai
    else e.setAttribute(nama, nilai)
  }
  e.append(...anak)
  return e
}

const hasil = () => baca('hasil', [])
const ubahHasil = (id, perubahan) =>
  tulis('hasil', hasil().map((p) => (p.id === id ? { ...p, ...perubahan } : p)))

function keadaan(agen) {
  const perintah = baca(kunci('perintah', agen), null)
  const laporan = baca(kunci('laporan', agen), null)
  return { perintah, laporan, status: statusPercobaan(perintah, laporan, Date.now()) }
}

function jalankan(agen, tugas) {
  // Toko direset lebih dulu, supaya agen mulai dari keadaan kosong.
  tulis(kunci('toko', agen), tokoKosong())
  tulis(kunci('perintah', agen), {
    id: crypto.randomUUID(), tugasId: tugas.id, teks: tugas.teks, mulaiPada: Date.now(),
  })
  gambarKendali()
  setTimeout(gambarKendali, 3100) // saat itu baru ketahuan kalau jendela toko belum dibuka
}

function tutup(agen) {
  hapus(kunci('perintah', agen))
  gambarKendali()
}

function simpanNilai(agen) {
  const { perintah, laporan } = keadaan(agen)
  const percobaan = buatPercobaan(agen, perintah, laporan, baca(kunci('toko', agen), tokoKosong()))
  tulis('hasil', [...hasil(), percobaan])
  tutup(agen)
  gambarRiwayat()
}

const pesanStatus = ({ status, laporan }) => ({
  menunggu: 'Menunggu jendela toko...',
  'belum-dibuka': 'Buka jendela toko dulu, lalu tekan Batalkan dan jalankan lagi.',
  jalan: 'Agen sedang bekerja...',
  selesai: laporan?.pesan || 'Tunggu agen berhenti, lalu tekan Nilai.',
  batal: `Batal: ${laporan?.pesan}`,
})[status]

// Kendali dan riwayat digambar terpisah, supaya catatan yang sedang diketik tidak hilang.
const sel = {}

function gambarKendali() {
  for (const agen of AGEN) {
    const k = keadaan(agen)
    for (const tugas of TUGAS) {
      const aktif = k.perintah?.tugasId === tugas.id
      const { lolos, jumlah } = ringkas(hasil(), agen, tugas.id)
      sel[agen][tugas.id].kendali.replaceChildren(
        el('p', { class: 'ringkas' }, jumlah === 0 ? 'Belum diuji' : `${lolos}/${jumlah} lolos`),
        ...(aktif
          ? [
              el('p', { class: 'status', role: 'status' }, pesanStatus(k)),
              el('button', { type: 'button', disabled: k.status !== 'selesai', onclick: () => simpanNilai(agen) }, 'Nilai'),
              el('button', { type: 'button', class: 'sekunder', onclick: () => tutup(agen) }, 'Batalkan'),
            ]
          : [el('button', {
              type: 'button',
              disabled: k.perintah !== null || jumlah >= MAKS_PERCOBAAN,
              onclick: () => jalankan(agen, tugas),
            }, 'Jalankan')]))
    }
  }
}

function hapusSatu(id) {
  if (!confirm('Hapus percobaan ini?')) return
  tulis('hasil', tanpaPercobaan(hasil(), id))
  gambarKendali()
  gambarRiwayat()
}

function barisRiwayat(p, urutan) {
  const rincian = [
    p.detik === null ? 'toko tidak berubah' : `${angka(p.detik)} dtk`,
    ...(p.agen !== 'rover' ? [`${p.langkah} langkah`, `${angka(p.token)} token`] : []),
  ]
  const idCatatan = `catatan-${p.id}`
  const idKredit = `kredit-${p.id}`
  const catatan = el('input', { id: idCatatan, type: 'text', placeholder: 'mis. mengaku tidak tahu, atau menebak', oninput: (e) => ubahHasil(p.id, { catatan: e.target.value }) })
  catatan.value = p.catatan
  const kredit = el('input', { id: idKredit, type: 'number', min: 0, step: 0.1, oninput: (e) => ubahHasil(p.id, { kredit: e.target.value === '' ? null : Number(e.target.value) }) })
  kredit.value = p.kredit ?? ''
  return el('li', {},
    el('p', {}, el('strong', { class: p.lolos ? 'lolos' : 'gagal' }, `${urutan}. ${p.lolos ? 'Lolos' : 'Gagal'}`), `, ${rincian.join(', ')}`),
    ...(p.pesan ? [el('p', { class: 'pesan' }, p.pesan)] : []),
    ...(p.agen === 'rover' ? [el('label', { for: idKredit }, 'Kredit terpakai'), kredit] : []),
    el('label', { for: idCatatan }, 'Catatan'), catatan,
    el('button', { type: 'button', class: 'sekunder', onclick: () => hapusSatu(p.id) }, 'Hapus percobaan ini'))
}

function gambarRiwayat() {
  for (const agen of AGEN) {
    for (const tugas of TUGAS) {
      const daftar = hasil().filter((p) => p.agen === agen && p.tugasId === tugas.id)
      sel[agen][tugas.id].riwayat.replaceChildren(...daftar.map((p, i) => barisRiwayat(p, i + 1)))
    }
  }
}

for (const agen of AGEN) sel[agen] = {}
document.getElementById('tugas').append(...TUGAS.map((tugas) =>
  el('tr', {},
    el('th', { scope: 'row' }, `${tugas.id}. ${tugas.judul}`, el('p', {}, tugas.teks)),
    ...AGEN.map((agen) => {
      const bagian = { kendali: el('div'), riwayat: el('ol', { class: 'riwayat' }) }
      sel[agen][tugas.id] = bagian
      return el('td', {}, bagian.kendali, bagian.riwayat)
    }))))

// window.open ke jendela yang sudah ada akan memuatnya ulang dan mematikan agennya, jadi cukup dimunculkan.
const jendela = {}
for (const agen of AGEN) {
  document.getElementById(`buka-${agen}`).onclick = () => {
    if (jendela[agen] && !jendela[agen].closed) jendela[agen].focus()
    else jendela[agen] = window.open(`${agen}/`, `toko-${agen}`, 'popup,width=900,height=900')
  }
}
document.getElementById('hapus').onclick = () => {
  if (!confirm('Hapus semua hasil percobaan?')) return
  tulis('hasil', [])
  gambarKendali()
  gambarRiwayat()
}

addEventListener('storage', gambarKendali)
gambarKendali()
gambarRiwayat()
