// Penyimpanan bersama antara papan uji dan jendela toko, serta status dan ringkasan percobaan.
import { nilai } from './logika.js'

export const kunci = (jenis, agen) => `${jenis}:${agen}`

export function baca(kunci, cadangan) {
  try {
    return JSON.parse(localStorage.getItem(kunci)) ?? cadangan
  } catch {
    return cadangan
  }
}

export const tulis = (kunci, nilai) => localStorage.setItem(kunci, JSON.stringify(nilai))

export const hapus = (kunci) => localStorage.removeItem(kunci)

const BATAS_TUNGGU = 3000 // ms sampai kita anggap jendela tokonya belum dibuka

// Laporan dengan id lain berasal dari percobaan lama, jadi diabaikan.
export function statusPercobaan(perintah, laporan, kini) {
  if (!perintah) return 'kosong'
  if (laporan?.id === perintah.id) return laporan.status
  return kini - perintah.mulaiPada > BATAS_TUNGGU ? 'belum-dibuka' : 'menunggu'
}

export function buatPercobaan(agen, perintah, laporan, toko) {
  return {
    id: perintah.id,
    agen,
    tugasId: perintah.tugasId,
    lolos: nilai(perintah.tugasId, toko),
    detik: toko.diubahPada === null ? null : (toko.diubahPada - perintah.mulaiPada) / 1000,
    langkah: laporan.langkah,
    token: laporan.token,
    kredit: null,
    pesan: laporan.pesan,
    catatan: '',
  }
}

export function ringkas(daftar, agen, tugasId) {
  const cocok = daftar.filter((p) => p.agen === agen && p.tugasId === tugasId)
  return { lolos: cocok.filter((p) => p.lolos).length, jumlah: cocok.length }
}

// Agen dari percobaan yang sudah dibatalkan bisa selesai belakangan. Laporannya tidak boleh dipakai.
export const masihBerlaku = (perintah, id) => perintah?.id === id

// Kalau jendela toko ditutup atau dimuat ulang saat agen bekerja, agennya ikut mati.
export function laporanTerputus(perintah, laporan) {
  if (laporan?.status !== 'jalan' || !masihBerlaku(perintah, laporan.id)) return null
  return { ...laporan, status: 'batal', pesan: 'Jendela toko ditutup atau dimuat ulang saat agen bekerja.' }
}

export const tanpaPercobaan = (daftar, id) => daftar.filter((p) => p.id !== id)
