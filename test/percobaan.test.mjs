import test from 'node:test'
import assert from 'node:assert/strict'
import { kunci, baca, tulis, statusPercobaan, buatPercobaan, ringkas, masihBerlaku, laporanTerputus, tanpaPercobaan } from '../bersama/percobaan.js'
import { tokoKosong, tambah } from '../bersama/logika.js'

// localStorage tiruan: Node tidak punya, browser punya.
const isi = new Map()
globalThis.localStorage = {
  getItem: (k) => isi.get(k) ?? null,
  setItem: (k, v) => isi.set(k, String(v)),
}

test('data tersimpan terpisah per agen', () => {
  tulis(kunci('toko', 'rover'), { a: 1 })
  assert.deepEqual(baca(kunci('toko', 'rover'), null), { a: 1 })
  assert.equal(baca(kunci('toko', 'page-agent'), null), null)
})
test('JSON rusak diganti nilai cadangan', () => {
  isi.set('hasil', '{rusak')
  assert.deepEqual(baca('hasil', []), [])
})

const p = { id: 'b', tugasId: 2, teks: '...', mulaiPada: 1000 }
test('status mengabaikan laporan percobaan lama', () => {
  assert.equal(statusPercobaan(null, null, 0), 'kosong')
  assert.equal(statusPercobaan(p, { id: 'a', status: 'selesai' }, 2000), 'menunggu')
  assert.equal(statusPercobaan(p, { id: 'a', status: 'selesai' }, 4001), 'belum-dibuka')
  assert.equal(statusPercobaan(p, { id: 'b', status: 'jalan' }, 90000), 'jalan')
})
test('percobaan dinilai dari isi toko', () => {
  const lap = { id: 'b', status: 'selesai', pesan: 'Sudah saya masukkan', langkah: 3, token: 900 }
  const salah = buatPercobaan('page-agent', p, lap, tokoKosong())
  assert.equal(salah.lolos, false)
  assert.equal(salah.detik, null)
  const benar = buatPercobaan('page-agent', p, lap, { ...tambah(tokoKosong(), 'gayo', 2), diubahPada: 13500 })
  assert.equal(benar.lolos, true)
  assert.equal(benar.detik, 12.5)
  assert.deepEqual(ringkas([salah, benar], 'page-agent', 2), { lolos: 1, jumlah: 2 })
  assert.deepEqual(ringkas([salah, benar], 'rover', 2), { lolos: 0, jumlah: 0 })
})
test('laporan percobaan lama tidak menimpa yang baru', () => {
  assert.equal(masihBerlaku(p, 'b'), true)
  assert.equal(masihBerlaku(p, 'a'), false)
  assert.equal(masihBerlaku(null, 'a'), false)
})
test('jendela toko yang ditutup saat agen bekerja membatalkan percobaan', () => {
  const lap = laporanTerputus(p, { id: 'b', status: 'jalan', pesan: '', langkah: null, token: null })
  assert.equal(lap.id, 'b')
  assert.equal(lap.status, 'batal')
  assert.match(lap.pesan, /ditutup atau dimuat ulang/)
  assert.equal(laporanTerputus(p, { id: 'b', status: 'selesai' }), null)
  assert.equal(laporanTerputus(p, { id: 'a', status: 'jalan' }), null)
  assert.equal(laporanTerputus(null, null), null)
})
test('satu percobaan bisa dihapus tanpa mengganggu yang lain', () => {
  assert.deepEqual(tanpaPercobaan([{ id: 'a' }, { id: 'b' }], 'a'), [{ id: 'b' }])
})
