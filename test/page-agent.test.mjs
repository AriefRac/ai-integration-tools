import test from 'node:test'
import assert from 'node:assert/strict'
import { laporanPageAgent, pastikanTanpaKey } from '../page-agent/pasang.js'

const langkah = (n) => ({ type: 'step', usage: { totalTokens: n } })
test('selesai: langkah dan token dijumlahkan', () => {
  assert.deepEqual(laporanPageAgent({ success: true, data: 'Beres', history: [langkah(100), { type: 'observation' }, langkah(50)] }),
    { status: 'selesai', pesan: 'Beres', langkah: 2, token: 150 })
})
test('error API berarti batal, bukan gagal', () => {
  const h = [langkah(100), { type: 'error', message: '429 quota' }]
  assert.equal(laporanPageAgent({ success: false, data: '429 quota', history: h }).status, 'batal')
})
test('kehabisan langkah tetap dinilai', () => {
  const m = 'Step count exceeded maximum limit'
  assert.equal(laporanPageAgent({ success: false, data: m, history: [langkah(1), { type: 'error', message: m }] }).status, 'selesai')
})
test('key tidak boleh ikut terkirim', () => {
  assert.equal(pastikanTanpaKey('isi halaman', 'rahasia'), 'isi halaman')
  assert.throws(() => pastikanTanpaKey('value=rahasia', 'rahasia'), /API key/)
})
test('key yang ditolak Gemini dijelaskan', () => {
  // Bentuk asli balasan Gemini: HTTP 400 berisi array, bukan objek.
  const rawResponse = { type: 'unknown', rawError: [{ error: { code: 400, message: 'Please pass a valid API key' } }] }
  const h = [{ type: 'error', message: 'InvokeError: HTTP 400: ', rawResponse }]
  const lap = laporanPageAgent({ success: false, data: 'InvokeError: HTTP 400: ', history: h })
  assert.equal(lap.status, 'batal')
  assert.equal(lap.pesan, 'API key ditolak. Tutup jendela toko ini, lalu buka lagi untuk mengisi key baru.')
})
test('error lain memakai pesan asli dari Gemini', () => {
  const galat = (type, message) => laporanPageAgent({ success: false, data: '', history: [
    { type: 'error', message: 'InvokeError: ', rawResponse: { type, rawError: [{ error: { message } }] } }] }).pesan
  assert.match(galat('rate_limit', 'Quota exceeded'), /Kuota.*Quota exceeded/)
  assert.equal(galat('unknown', 'Unsupported schema'), 'Unsupported schema')
})
test('model yang salah format dinilai, gangguan layanan dibatalkan', () => {
  const status = (type) => laporanPageAgent({ success: false, data: 'x', history: [
    { type: 'error', message: 'InvokeError: x', rawResponse: { type } }] }).status
  for (const t of ['no_tool_call', 'invalid_tool_args', 'tool_execution_error', 'invalid_response', 'invalid_schema']) assert.equal(status(t), 'selesai', t)
  for (const t of ['network_error', 'auth_error', 'rate_limit', 'server_error', 'unknown', undefined]) assert.equal(status(t), 'batal', String(t))
})
