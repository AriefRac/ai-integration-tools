import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const dir = new URL('../agen/', import.meta.url)

// Agen harus bisa dipasang di web mana pun, jadi tidak boleh memuat aturan khusus demo ini.
test('agen tidak tahu apa pun soal toko', () => {
  const berkas = readdirSync(dir)
  assert.deepEqual(berkas.sort(), ['agen.js', 'halaman.js', 'otak.js', 'panel.js'])
  for (const f of berkas) {
    const isi = readFileSync(new URL(f, dir), 'utf8')
    assert.doesNotMatch(isi, /bersama\//, f)
    assert.doesNotMatch(isi, /\b(kopi|keranjang|toko|checkout|cupping)\b/i, f)
  }
})
