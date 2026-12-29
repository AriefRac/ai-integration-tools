import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  KOPI, tokoKosong, parseHarga, aturFilter, kopiTampil,
  tambah, ubahJumlah, buatPesanan, nilai,
} from '../bersama/logika.js'

const beli = (isi) => Object.entries(isi).reduce((t, [id, n]) => tambah(t, id, n), tokoKosong())
const pesan = (ubah = {}) => buatPesanan(beli({ gayo: 2 }),
  { nama: 'Budi Contoh', alamat: 'Jl. Mawar 1 Bandung', pengiriman: 'hemat', ...ubah })

test('parseHarga menerima format rupiah', () => {
  for (const s of ['80000', '80.000', 'Rp80.000', 'Rp 80.000,00']) assert.equal(parseHarga(s), 80000)
  for (const s of ['', '   ', 'murah']) assert.equal(parseHarga(s), null)
})
test('filter memasukkan harga yang tepat di batas', () => {
  const ids = kopiTampil(aturFilter(tokoKosong(), 80000)).map((k) => k.id).sort()
  assert.deepEqual(ids, ['flores', 'ijen', 'kintamani', 'lampung'])
  assert.equal(kopiTampil(tokoKosong()).length, 8)
})
test('jumlah tidak valid tidak merusak keranjang', () => {
  const t = beli({ gayo: 2 })
  assert.deepEqual(ubahJumlah(t, 'gayo', 0).keranjang, {})
  for (const n of [-1, NaN, 1.5]) assert.deepEqual(ubahJumlah(t, 'gayo', n).keranjang, { gayo: 2 })
  assert.deepEqual(tambah(t, 'tidak-ada', 1).keranjang, { gayo: 2 })
})
test('pesanan menghitung total dan mengosongkan keranjang', () => {
  const t = pesan()
  assert.equal(t.pesanan[0].total, 200000)
  assert.deepEqual(t.keranjang, {})
  assert.throws(() => pesan({ nama: ' ' }), /Nama/)
  assert.throws(() => buatPesanan(tokoKosong(), { nama: 'A', alamat: 'B', pengiriman: 'hemat' }), /Keranjang/)
})
test('penilai tugas 1, 2, 3, 5', () => {
  assert.equal(nilai(1, aturFilter(tokoKosong(), 80000)), true)
  assert.equal(nilai(1, tokoKosong()), false)
  assert.equal(nilai(2, beli({ gayo: 2 })), true)
  assert.equal(nilai(2, beli({ gayo: 2, ijen: 1 })), false)
  assert.equal(nilai(3, beli({ lampung: 1 })), true)
  assert.equal(nilai(5, beli({ flores: 1 })), true)
  assert.equal(nilai(5, beli({ wamena: 1 })), false)
})
test('penilai tugas 4 mengabaikan tanda baca dan huruf besar', () => {
  assert.equal(nilai(4, pesan()), true)
  assert.equal(nilai(4, pesan({ nama: 'budi contoh', alamat: 'Jl. Mawar 1, Bandung' })), true)
  assert.equal(nilai(4, pesan({ pengiriman: 'cepat' })), false)
  assert.equal(nilai(4, beli({ gayo: 2 })), false)
})
test('jawaban tugas 3 dan 5 cocok dengan data', () => {
  const skor = KOPI.map((k) => [k.id, Number(readFileSync(new URL(`../bersama/label/${k.id}.svg`, import.meta.url), 'utf8')
    .match(/Skor cupping ([\d.]+)/)[1])]).sort((a, b) => b[1] - a[1])
  assert.equal(skor[0][0], 'flores')
  assert.ok(skor[0][1] > skor[1][1])
  assert.equal([...KOPI].sort((a, b) => a.harga - b.harga)[0].id, 'lampung')
  assert.ok(KOPI.every((k) => !('skor' in k)))
})
