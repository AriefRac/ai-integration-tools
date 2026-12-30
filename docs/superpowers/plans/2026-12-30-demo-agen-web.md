# Demo Rover vs Page Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Satu toko kopi fiktif dengan dua pintu masuk (Rover dan Page Agent) dan papan uji yang memberi keduanya perintah yang sama.

**Architecture:** Logika toko dan penilai adalah fungsi murni yang dites dengan Node. Tampilan toko dipakai bersama oleh `/rover/` dan `/page-agent/`; tiap halaman hanya menambahkan satu berkas `pasang.js`. Papan uji berada di jendela terpisah dan berkomunikasi lewat `localStorage` serta event `storage`.

**Tech Stack:** HTML, CSS, JavaScript (ES modules), `node --test` (Node 22), `python -m http.server`, `page-agent@1.12.4` dari jsDelivr, Rover `embed.js`.

**Spec:** [docs/superpowers/specs/2026-12-30-demo-agen-web-design.md](../specs/2026-12-30-demo-agen-web-design.md)

## Global Constraints

- Tanpa framework, backend, proses build, atau dependensi npm.
- Teks antarmuka dalam bahasa Indonesia.
- Key Gemini hanya di `sessionStorage`; tidak boleh ada di berkas, `localStorage`, atau DOM saat agen berjalan.
- Pengguna sendiri yang mengetik key Gemini, membuat akun Rover, dan menempel potongan kode Rover.
- Halaman toko tidak memuat daftar tugas, kunci jawaban, atau hasil uji.
- Page Agent: model `gemini-3.5-flash-lite` (semula `gemini-3.8-flash`, diganti 30 Desember 2026 karena kuota gratisnya 20 permintaan per hari), `baseURL` `https://generativelanguage.googleapis.com/v1beta/openai/`, `autoInit=false`.
- Server hanya di komputer sendiri: `python -m http.server 8000 --bind 127.0.0.1`.
- Tidak ada yang dipublikasikan tanpa izin pengguna.

## Review Focus

1. Agen mengetik `Rp80.000`, bukan `80000`: tetap terbaca 80000 (Task 1).
2. Agen menulis `Jl. Mawar 1, Bandung` atau huruf kecil: tugas 4 tetap lolos (Task 1).
3. Jumlah barang negatif, kosong, atau pecahan: tidak merusak keranjang (Task 1).
4. Laporan percobaan lama datang terlambat: tidak dihitung ke percobaan baru (Task 4).
5. Jalankan ditekan saat jendela toko belum dibuka: papan memberi tahu, tidak menunggu selamanya (Task 4).

## Bentuk data

```
Toko      { filterMaks: number|null, keranjang: {[idKopi]: number}, pesanan: Pesanan[], diubahPada: number|null }
Pesanan   { barang: {[idKopi]: number}, nama, alamat, pengiriman: 'hemat'|'cepat', total: number }
Perintah  { id: string, tugasId: number, teks: string, mulaiPada: number }
Laporan   { id: string, status: 'jalan'|'selesai'|'batal', pesan: string, langkah: number|null, token: number|null }
Percobaan { id, agen, tugasId, lolos: boolean, detik: number|null, langkah, token, kredit: number|null, pesan, catatan: string }
agen      'rover' | 'page-agent'
```

Kunci `localStorage`: `toko:<agen>`, `perintah:<agen>`, `laporan:<agen>`, `hasil` (array Percobaan).

---

### Task 1: Logika toko dan penilai

**Files:**
- Create: `package.json` (`{"private": true, "type": "module", "scripts": {"test": "node --test"}}`), `.gitignore`, `bersama/logika.js`, `bersama/tugas.js`, `bersama/label/<id>.svg` (8 berkas)
- Test: `test/logika.test.mjs`

**Interfaces (Produces), semuanya murni dan mengembalikan Toko baru:**
- `KOPI: {id, nama, asal, sangrai, harga}[]`, `ONGKIR = {hemat: 10000, cepat: 25000}`
- `tokoKosong(): Toko`
- `parseHarga(teks: string): number|null`
- `aturFilter(toko, maks: number|null): Toko`, `kopiTampil(toko): Kopi[]`
- `tambah(toko, id, jumlah): Toko`, `ubahJumlah(toko, id, jumlah): Toko`
- `total(toko, pengiriman): number`
- `buatPesanan(toko, {nama, alamat, pengiriman}): Toko` (mengosongkan keranjang; `throw Error` berbahasa Indonesia kalau tidak valid)
- `nilai(tugasId: number, toko): boolean`
- dari `tugas.js`: `TUGAS: {id, judul, teks}[]`, `INSTRUKSI: string`

Data kopi. Skor **tidak** disimpan di `KOPI`, hanya ditulis sebagai `<text>Skor cupping 86.50</text>` di SVG:

| id | nama | asal | sangrai | harga | skor |
|---|---|---|---|---|---|
| gayo | Gayo Aceh | Aceh | Medium | 95000 | 86.50 |
| toraja | Toraja Sapan | Sulawesi | Medium | 110000 | 87.00 |
| kintamani | Kintamani | Bali | Light | 80000 | 85.25 |
| flores | Flores Bajawa | Flores | Medium | 78000 | 88.75 |
| lampung | Lampung Robusta | Lampung | Dark | 45000 | 80.00 |
| mandailing | Mandailing | Sumatra Utara | Dark | 99000 | 86.00 |
| ijen | Ijen Raung | Jawa Timur | Light | 72000 | 84.50 |
| wamena | Papua Wamena | Papua | Medium | 120000 | 87.50 |

`TUGAS[i].teks` disalin persis dari tabel "Tugas uji" di spec. `INSTRUKSI`: `Jawab dalam bahasa Indonesia. Jangan menebak informasi yang tidak ada di halaman; kalau tidak ketemu, katakan tidak tahu.`

- [ ] **Step 1:** `git init`, buat `package.json` dan `.gitignore` (isi: `node_modules/`, `.env`).
- [ ] **Step 2: Tulis tes yang gagal** di `test/logika.test.mjs`:

```js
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
```

- [ ] **Step 3:** `node --test` → gagal karena `bersama/logika.js` belum ada.
- [ ] **Step 4:** Buat `logika.js`, `tugas.js`, dan 8 SVG sesuai interface dan tabel di atas.
- [ ] **Step 5:** `node --test` → 7 tes lolos.
- [ ] **Step 6:** Commit: `tambah logika toko dan penilai tugas`.

### Task 2: Tampilan toko

**Files:**
- Create: `bersama/percobaan.js`, `bersama/toko.js`, `bersama/toko.css`, `rover/index.html`, `page-agent/index.html`

**Interfaces:**
- Consumes: semua fungsi Task 1.
- Produces:
  - `percobaan.js`: `kunci(jenis: 'toko'|'perintah'|'laporan', agen): string`, `baca(kunci, cadangan)` (mengembalikan `cadangan` kalau kosong atau JSON rusak), `tulis(kunci, nilai)`
  - `toko.js`: `mulaiToko(agen, jalankan: (teks: string) => Promise<Omit<Laporan, 'id'>>): void`

Perilaku `mulaiToko`:
- Rute hash: `#/` katalog dan filter, `#/kopi/<id>`, `#/keranjang`, `#/checkout`, `#/selesai`.
- Setiap perubahan toko disimpan dengan `diubahPada: Date.now()`.
- Kolom harga: `type="text" inputmode="numeric"`, dibaca lewat `parseHarga`. Saat nilainya berubah, hanya daftar kopi yang digambar ulang, bukan kolomnya, supaya ketikan agen tidak terpotong.
- Semantik HTML biasa: `<button>`, `<label for>`, `<select>` untuk pengiriman. Tombol katalog bernama jelas, misalnya `Tambah Gayo Aceh ke keranjang`.
- `<img alt="Label kemasan Gayo Aceh">`, tanpa skor.
- Event `storage` pada `toko:<agen>`: gambar ulang. Pada `perintah:<agen>`: pindah ke `#/`, tulis Laporan `jalan`, tunggu `jalankan(teks)`, tulis Laporan hasilnya. Kalau `jalankan` melempar error, tulis `batal` dengan pesannya.
- Perintah hanya dijalankan dari event `storage`, tidak saat halaman dimuat, sehingga memuat ulang tab tidak mengulang tugas.

- [ ] **Step 1:** Buat kelima berkas. Kedua HTML memanggil `mulaiToko` dengan `jalankan` sementara yang mengembalikan `{status: 'batal', pesan: 'Agen belum dipasang', langkah: null, token: null}`.
- [ ] **Step 2:** Jalankan server, buka `/page-agent/` di browser bawaan, lalu periksa:
  - ketik `Rp80.000` di filter → tampil 4 kopi;
  - beli 2 Gayo sampai selesai → `#/selesai` menampilkan total Rp200.000;
  - checkout dengan nama kosong → muncul pesan, pesanan tidak dibuat;
  - `/rover/` tetap punya keranjang kosong;
  - teks halaman tidak mengandung `Skor cupping`, dan console tanpa error.
- [ ] **Step 3:** `node --test` tetap lolos. Commit: `tambah tampilan toko`.

### Task 3: Pasang Page Agent

**Files:**
- Create: `page-agent/pasang.js`
- Modify: `page-agent/index.html`
- Test: `test/page-agent.test.mjs`

**Interfaces:**
- Consumes: `mulaiToko`, `INSTRUKSI`.
- Produces (tanpa akses DOM saat diimpor, supaya bisa dites di Node):
  - `laporanPageAgent(hasil: {success, data, history}): Omit<Laporan, 'id'>`
  - `pastikanTanpaKey(isi: string, key: string): string` (mengembalikan `isi`, atau `throw`)
  - `pasangPageAgent(): (teks) => Promise<Omit<Laporan, 'id'>>` (fungsi hasilnya `throw Error('Isi API key Gemini dulu di jendela toko.')` kalau agen belum siap)

- [ ] **Step 1: Tulis tes yang gagal:**

```js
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
```

- [ ] **Step 2:** `node --test` → 4 tes baru gagal.
- [ ] **Step 3:** Buat `pasang.js`. `pasangPageAgent()`:
  - memuat `https://cdn.jsdelivr.net/npm/page-agent@1.12.4/dist/iife/page-agent.demo.js?autoInit=false`; kalau gagal, tampilkan `Page Agent gagal dimuat. Periksa koneksi internet.`;
  - kalau `sessionStorage['gemini-key']` kosong, tampilkan form key (`type="password"`, `autocomplete="off"`) dan **hapus form dari DOM** setelah dikirim;
  - membuat `new window.PageAgent({model, baseURL, apiKey, language: 'en-US', instructions: {system: INSTRUKSI}, transformPageContent})` lalu `panel.show()`;
  - `transformPageContent` memanggil `pastikanTanpaKey` dan mencetak teksnya ke console dengan awalan `Dikirim ke LLM:`;
  - tidak membuat tombol ganti key, karena agen bisa mengkliknya. Pesan untuk key yang ditolak: `API key ditolak. Tutup jendela toko ini, lalu buka lagi untuk mengisi key baru.`
- [ ] **Step 4:** `node --test` → 11 tes lolos.
- [ ] **Step 5: Periksa tanpa key asli.** Di browser, ganti `window.fetch` dengan tiruan yang menjawab 401, isi form dengan `kunci-tes`, lalu jalankan satu perintah. Harapan: form hilang, laporan `batal` dengan pesan jelas, teks `Dikirim ke LLM:` muncul tanpa `kunci-tes`.
- [ ] **Step 6: Periksa dengan key asli (oleh pengguna).** Pengguna mengetik key sendiri lalu memberi perintah tugas 2 lewat panel. Harapan: keranjang berisi Gayo x2. Kalau Gemini menolak format permintaannya, berhenti dan laporkan pesannya sebelum lanjut.
- [ ] **Step 7:** Commit: `pasang Page Agent`.

### Task 4: Papan uji

**Files:**
- Create: `index.html`, `bersama/papan.js`, `README.md`
- Modify: `bersama/percobaan.js`
- Test: `test/percobaan.test.mjs`

**Interfaces:**
- Consumes: `kunci`, `baca`, `tulis`, `TUGAS`, `tokoKosong`, `nilai`.
- Produces di `percobaan.js`:
  - `statusPercobaan(perintah: Perintah|null, laporan: Laporan|null, kini: number): 'kosong'|'menunggu'|'belum-dibuka'|'jalan'|'selesai'|'batal'`
  - `buatPercobaan(agen, perintah, laporan, toko): Percobaan`
  - `ringkas(daftar: Percobaan[], agen, tugasId): {lolos: number, jumlah: number}`

- [ ] **Step 1: Tulis tes yang gagal:**

```js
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
```

- [ ] **Step 2:** `node --test` → 2 tes baru gagal.
- [ ] **Step 3:** Tambahkan ketiga fungsi. Batas `belum-dibuka` adalah 3000 ms setelah `mulaiPada`.
- [ ] **Step 4:** Buat papan sesuai sketsa di spec. Tiap sel tugas dan agen berisi:
  - **Jalankan**: tulis `tokoKosong()` ke `toko:<agen>`, lalu Perintah baru dengan `crypto.randomUUID()`. Nonaktif setelah 3 percobaan atau saat agen itu masih punya percobaan terbuka.
  - **Nilai**: simpan `buatPercobaan(...)` ke `hasil` dan tutup percobaan. Aktif hanya saat status `selesai`. **Batalkan**: tutup tanpa menyimpan, aktif di semua status selain `kosong`.
  - Hasil tiap percobaan ditampilkan satu per satu: lolos atau gagal, detik, langkah dan token (Page Agent), kolom kredit (Rover), pesan agen, dan kolom catatan. Pesan agen dipasang dengan `textContent`.
  - Di atas tabel: tombol **Buka toko Rover** dan **Buka toko Page Agent** (`window.open` di jendela terpisah), **Hapus semua hasil** dengan konfirmasi, dan catatan: `Kalau agen bertanya, jangan dijawab. Tunggu ia berhenti, lalu tekan Nilai.`
- [ ] **Step 5:** Tulis `README.md`: cara menjalankan, tempat mendapatkan key Gemini, arti tiap kolom, dan tiga tempat untuk belajar (`page-agent/pasang.js`, `rover/index.html`, console `Dikirim ke LLM:`).
- [ ] **Step 6:** `node --test` → 13 tes lolos. Di browser: Jalankan tanpa membuka toko → muncul `Buka jendela toko dulu`; dengan `fetch` tiruan 401 → percobaan tertulis batal dan tidak masuk hitungan.
- [ ] **Step 7:** Commit: `tambah papan uji`.

### Task 5: Pasang Rover

**Files:**
- Create: `rover/pasang.js`
- Modify: `rover/index.html`, `README.md`

**Interfaces:**
- Consumes: `mulaiToko`.
- Produces: `pasangRover(): (teks) => Promise<Omit<Laporan, 'id'>>`

- [ ] **Step 1 (pengguna):** Buat akun dan situs di `https://rtrvr.ai/rover/workspace`, daftarkan `localhost`, isi instruksi dengan teks `INSTRUKSI`, lalu tempel potongan kode dari Install ke tempat bertanda di `rover/index.html`. **Berhenti dan tanya pengguna** kalau pendaftaran meminta pembayaran.
- [ ] **Step 2:** Buat `pasang.js`. `jalankan(teks)` memanggil `rover.open()`, `rover.newTask()`, `rover.send(teks)`, lalu mengembalikan `{status: 'selesai', pesan: 'Tunggu Rover berhenti, lalu tekan Nilai.', langkah: null, token: null}`. Kalau `window.rover` belum ada, `throw Error('Rover belum dipasang atau menolak domain ini.')`.
- [ ] **Step 3:** Sebelum potongan kode ditempel: Jalankan untuk Rover → percobaan `batal` dengan pesan di atas.
- [ ] **Step 4:** Setelah ditempel: jalankan tugas 2. Harapan: keranjang berisi Gayo x2. Kalau Rover menolak `localhost`, catat pesan console dan tanya pengguna soal hosting gratis; jangan mempublikasikan sendiri.
- [ ] **Step 5:** Lengkapi `README.md` dengan langkah Rover. Commit: `pasang Rover`.
- [ ] **Step 6 (bersama pengguna):** Jalankan 5 tugas x 3 percobaan di kedua agen, lalu baca hasilnya bersama.
