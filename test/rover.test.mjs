import test from 'node:test'
import assert from 'node:assert/strict'
import { pasangRover } from '../rover/pasang.js'

test('Rover menerima teks yang sama persis, di percakapan baru', async () => {
  const panggilan = []
  globalThis.rover = Object.fromEntries(['open', 'newTask', 'send'].map((n) => [n, (...a) => panggilan.push([n, ...a])]))
  const lap = await pasangRover()('Masukkan 2 bungkus kopi Gayo ke keranjang.')
  assert.deepEqual(panggilan, [['open'], ['newTask'], ['send', 'Masukkan 2 bungkus kopi Gayo ke keranjang.']])
  assert.deepEqual(lap, { status: 'selesai', pesan: 'Tunggu Rover berhenti, lalu tekan Nilai.', langkah: null, token: null })
})
test('tanpa Rover, percobaan batal dengan pesan jelas', async () => {
  delete globalThis.rover
  await assert.rejects(pasangRover()('x'), /Rover belum dipasang atau menolak domain ini\./)
})
