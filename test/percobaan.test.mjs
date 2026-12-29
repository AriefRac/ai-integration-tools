import test from 'node:test'
import assert from 'node:assert/strict'
import { kunci, baca, tulis } from '../bersama/percobaan.js'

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
