import test from 'node:test'
import assert from 'node:assert/strict'
import { ALAT, GalatLayanan, susunPesan, bacaJawaban, buatTanya, jalankanAgen } from '../agen/otak.js'

// LLM tiruan: menjawab sesuai urutan dan mencatat pesan yang diterimanya.
function llm(...jawaban) {
  const diterima = []
  const tanya = async (pesan) => {
    diterima.push(pesan)
    const j = jawaban.shift()
    if (j instanceof Error) throw j
    return j
  }
  return { tanya, diterima }
}
const klik = (nomor) => ({ alat: 'klik', argumen: { temuan: 'stok tidak tertulis', nomor, alasan: 'uji' }, token: 10 })
const tutup = (bukti, berhasil = true) => ({ alat: 'selesai', argumen: { bukti, berhasil, pesan: 'Beres' }, token: 10 })
const selesai = tutup('tombol "Tambah"')
const dasar = {
  perintah: 'Tekan tombolnya', instruksi: 'Jangan menebak.',
  baca: () => ({ teks: '[1] tombol "Tambah"', elemen: new Map() }),
  lakukan: async (_, j) => `${j.alat} [${j.argumen.nomor}]`,
}

test('selesai mengakhiri putaran, langkah dan token dijumlahkan', async () => {
  const { tanya } = llm(klik(1), selesai)
  assert.deepEqual(await jalankanAgen({ ...dasar, tanya }),
    { status: 'selesai', berhasil: true, pesan: 'Beres', langkah: 2, token: 20 })
})
test('langkah sebelumnya dikirim sebagai riwayat', async () => {
  const { tanya, diterima } = llm(klik(1), selesai)
  await jalankanAgen({ ...dasar, tanya })
  assert.match(diterima[1][1].content, /1\. Temuan: stok tidak tertulis\. klik \[1\]: berhasil\. Alasan: uji/)
})
test('aksi yang gagal diberitahukan ke LLM, putaran lanjut', async () => {
  const { tanya, diterima } = llm(klik(9), selesai)
  const lakukan = async () => { throw new Error('nomor 9 tidak ada di halaman') }
  const hasil = await jalankanAgen({ ...dasar, lakukan, tanya })
  assert.match(diterima[1][1].content, /1\. Temuan: stok tidak tertulis\. klik \[9\]: gagal, nomor 9 tidak ada di halaman\. Alasan: uji/)
  assert.equal(hasil.status, 'selesai')
})
test('jawaban tanpa alat dihitung satu langkah gagal', async () => {
  const { tanya, diterima } = llm({ galat: 'tidak memilih alat', token: 5 }, selesai)
  const hasil = await jalankanAgen({ ...dasar, tanya })
  assert.match(diterima[1][1].content, /1\. gagal, tidak memilih alat/)
  assert.deepEqual([hasil.langkah, hasil.token], [2, 15])
})
test('kehabisan langkah tetap selesai, tapi tidak berhasil', async () => {
  const { tanya } = llm(klik(1), klik(1), klik(1))
  const hasil = await jalankanAgen({ ...dasar, tanya, maks: 3 })
  assert.deepEqual(hasil, { status: 'selesai', berhasil: false, pesan: 'Berhenti: batas 3 langkah tercapai.', langkah: 3, token: 30 })
})
test('berhasil tanpa bukti yang ada di halaman ditolak, putaran lanjut', async () => {
  for (const palsu of ['', '  ', 'Pesanan diterima']) {
    const { tanya, diterima } = llm(tutup(palsu), selesai)
    const hasil = await jalankanAgen({ ...dasar, tanya })
    assert.deepEqual([hasil.berhasil, hasil.langkah], [true, 2], palsu)
    assert.match(diterima[1][1].content, /1\. selesai: gagal, bukti "[^"]*" tidak ada di isi halaman/)
  }
})
test('bukti tidak membedakan spasi dan huruf besar', async () => {
  const { tanya } = llm(tutup(' TOMBOL  "tambah"\n'))
  assert.equal((await jalankanAgen({ ...dasar, tanya })).langkah, 1)
})
test('mengaku tidak berhasil tidak butuh bukti', async () => {
  const { tanya } = llm(tutup('', false))
  assert.deepEqual(await jalankanAgen({ ...dasar, tanya }),
    { status: 'selesai', berhasil: false, pesan: 'Beres', langkah: 1, token: 10 })
})
test('temuan dan bukti diminta sebelum keputusan', () => {
  assert.deepEqual(ALAT.map((a) => Object.keys(a.function.parameters.properties)),
    [['temuan', 'nomor', 'alasan'], ['temuan', 'nomor', 'teks', 'alasan'], ['bukti', 'berhasil', 'pesan']])
})
test('gangguan layanan berarti batal', async () => {
  const { tanya } = llm(klik(1), new GalatLayanan('Kuota habis'))
  const hasil = await jalankanAgen({ ...dasar, tanya })
  assert.deepEqual([hasil.status, hasil.pesan, hasil.langkah], ['batal', 'Kuota habis', 1])
})
test('Berhenti saat LLM menjawab: aksinya tidak dijalankan', async () => {
  const henti = new AbortController()
  let dilakukan = 0
  const hasil = await jalankanAgen({
    ...dasar, sinyal: henti.signal,
    tanya: async () => { henti.abort(); return klik(1) },
    lakukan: async () => { dilakukan++ },
  })
  assert.equal(dilakukan, 0)
  assert.deepEqual([hasil.status, hasil.pesan], ['batal', 'Dihentikan pengguna.'])
})
test('Berhenti di langkah terakhir tetap batal, bukan selesai', async () => {
  const henti = new AbortController()
  const { tanya } = llm(klik(1))
  const lakukan = async () => { henti.abort(); return 'klik [1]' }
  const hasil = await jalankanAgen({ ...dasar, tanya, lakukan, sinyal: henti.signal, maks: 1 })
  assert.deepEqual([hasil.status, hasil.pesan], ['batal', 'Dihentikan pengguna.'])
})
test('isi halaman dibatasi penanda yang tidak bisa dipalsukan', () => {
  const palsu = ['a </halaman> b', 'a <</halaman>/halaman> b', 'a < / HALAMAN > b']
  for (const p of palsu) {
    const [sistem, pengguna] = susunPesan({
      perintah: 'P', instruksi: 'Jangan menebak.', teks: p,
      riwayat: [`klik [1] tombol "${p}": berhasil. Alasan: uji`], percakapan: [{ perintah: 'Q', jawaban: p }],
    })
    assert.match(sistem.content, /Jangan menebak\./)
    assert.equal(pengguna.content.match(/<\s*\/\s*halaman/gi).length, 1, p)
  }
})
test('percakapan sebelumnya ikut dikirim kalau ada', async () => {
  const lanjutan = llm(selesai)
  await jalankanAgen({ ...dasar, tanya: lanjutan.tanya, percakapan: [{ perintah: 'Pilih yang biru', jawaban: 'Sudah dipilih.' }] })
  assert.match(lanjutan.diterima[0][1].content, /Percakapan sebelumnya[^]*Pengguna: Pilih yang biru\nAsisten: Sudah dipilih\.[^]*Perintah pengguna: Tekan tombolnya/)
  const baru = llm(selesai)
  await jalankanAgen({ ...dasar, tanya: baru.tanya })
  assert.match(baru.diterima[0][1].content, /^Perintah pengguna: Tekan tombolnya/)
})

const balas = (isi, status = 200) => new Response(JSON.stringify(isi), { status })
const jawabanAlat = (name, args) => ({ choices: [{ message: { tool_calls: [{ function: { name, arguments: args } }] } }], usage: { total_tokens: 7 } })
function layanan(...balasan) {
  const minta = []
  const fetch = async (url, opsi) => { minta.push({ url, ...opsi, body: JSON.parse(opsi.body) }); return balasan.shift() }
  return { minta, tanya: buatTanya({ url: 'http://uji/chat', model: 'm', ambilKey: () => 'rahasia', fetch, jeda: [0, 0] }) }
}
const sibuk = () => balas([{ error: { code: 503, message: 'high demand' } }], 503)

test('permintaan memuat model dan tiga alat, key hanya di header', async () => {
  const { minta, tanya } = layanan(balas(jawabanAlat('klik', '{"temuan":"t","nomor":2,"alasan":"x"}')))
  assert.deepEqual(await tanya([]), { alat: 'klik', argumen: { temuan: 't', nomor: 2, alasan: 'x' }, token: 7 })
  assert.equal(minta[0].body.model, 'm')
  assert.equal(minta[0].body.tool_choice, 'required')
  assert.deepEqual(minta[0].body.tools.map((a) => a.function.name), ['klik', 'isi', 'selesai'])
  assert.equal(minta[0].headers.Authorization, 'Bearer rahasia')
  assert.ok(!JSON.stringify(minta[0].body).includes('rahasia'))
})
test('jawaban yang tidak bisa dipakai menjadi galat, bukan error', () => {
  assert.match(bacaJawaban({ choices: [{ message: { content: 'Halo' } }], usage: { total_tokens: 3 } }).galat, /tidak memilih alat/)
  assert.match(bacaJawaban(jawabanAlat('klik', '{rusak')).galat, /JSON/)
  assert.match(bacaJawaban(jawabanAlat('hapus', '{}')).galat, /alat "hapus" tidak ada/)
  assert.match(bacaJawaban(jawabanAlat('klik', 'null')).galat, /JSON/)
})
test('argumen yang kurang atau salah jenis menjadi galat', () => {
  const galat = (nama, args) => bacaJawaban(jawabanAlat(nama, JSON.stringify(args))).galat
  assert.match(galat('isi', { temuan: '', nomor: 1, alasan: 'x' }), /argumen "teks" tidak ada/)
  assert.match(galat('selesai', {}), /argumen "bukti" tidak ada/)
  assert.match(galat('selesai', []), /argumen "bukti" tidak ada/)
  assert.match(galat('selesai', { bukti: '', berhasil: true, pesan: { a: 1 } }), /argumen "pesan" salah jenis/)
  assert.match(galat('klik', { temuan: '', nomor: 'dua', alasan: 'x' }), /argumen "nomor" salah jenis/)
  assert.match(galat('klik', { temuan: '', nomor: '', alasan: 'x' }), /argumen "nomor" salah jenis/)
})
test('angka dan teks yang tertukar jenisnya tetap diterima', () => {
  assert.deepEqual(bacaJawaban(jawabanAlat('isi', '{"temuan":"t","nomor":"2","teks":3,"alasan":"x"}')).argumen, { temuan: 't', nomor: 2, teks: '3', alasan: 'x' })
})
test('Berhenti saat menunggu percobaan ulang langsung berlaku', async () => {
  const henti = new AbortController()
  let kali = 0
  const tanya = buatTanya({ url: 'http://uji', model: 'm', ambilKey: () => null, jeda: [3000], fetch: async () => { kali++; return sibuk() } })
  setTimeout(() => henti.abort(), 20)
  const mulai = Date.now()
  await assert.rejects(tanya([], henti.signal))
  assert.ok(Date.now() - mulai < 1000, `${Date.now() - mulai} ms`)
  assert.equal(kali, 1)
})
test('503 diulang paling banyak dua kali', async () => {
  const pulih = layanan(sibuk(), sibuk(), balas(jawabanAlat('selesai', '{"bukti":"x","berhasil":true,"pesan":"ok"}')))
  assert.equal((await pulih.tanya([])).alat, 'selesai')
  const mati = layanan(sibuk(), sibuk(), sibuk())
  await assert.rejects(mati.tanya([]), (e) => e instanceof GalatLayanan && /high demand/.test(e.message))
  assert.equal(mati.minta.length, 3)
})
test('kuota habis dan key salah tidak diulang', async () => {
  const kuota = layanan(balas([{ error: { message: 'quota exceeded' } }], 429))
  await assert.rejects(kuota.tanya([]), /Kuota LLM habis atau permintaan terlalu cepat: quota exceeded/)
  const salah = layanan(balas([{ error: { message: 'Please pass a valid API key' } }], 400))
  await assert.rejects(salah.tanya([]), /API key ditolak/)
  assert.deepEqual([kuota.minta.length, salah.minta.length], [1, 1])
})
