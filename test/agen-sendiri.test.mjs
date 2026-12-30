import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pilihLlm } from '../agen-sendiri/pasang.js'

test('tanpa pilihan, LLM-nya sama dengan Page Agent', () => {
  const { url, model } = pilihLlm('')
  const pageAgent = readFileSync(new URL('../page-agent/pasang.js', import.meta.url), 'utf8')
  assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//)
  assert.ok(pageAgent.includes(`MODEL = '${model}'`), model)
})
test('OpenRouter dipilih lewat alamat halaman', () => {
  const { url, model } = pilihLlm('?llm=openrouter')
  assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions')
  assert.match(model, /:free$/) // tanpa akhiran ini permintaannya berbayar
})
test('key satu penyedia tidak terkirim ke penyedia lain', () => {
  assert.notEqual(pilihLlm('').kunciSesi, pilihLlm('?llm=openrouter').kunciSesi)
})
test('penyedia yang salah ketik ditolak, bukan diam-diam diganti Gemini', () => {
  assert.throws(() => pilihLlm('?llm=openruter'), /"openruter" tidak dikenal.*gemini, openrouter/)
  assert.throws(() => pilihLlm('?llm=toString'), /tidak dikenal/)
})
