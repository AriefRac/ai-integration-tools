# Rancangan: demo Rover vs Page Agent di toko kopi yang sama

Tanggal: 30 Desember 2026. Status: disetujui.

## Tujuan

Mencoba dan memahami dua agen AI yang ditanam di web, Rover (rtrvr.ai) dan Page Agent (Alibaba), dengan memberi keduanya web dan perintah yang sama.

Berhasil kalau:

- kedua agen bisa menerima perintah bahasa Indonesia dan mengoperasikan toko;
- lima tugas yang sama bisa dijalankan di keduanya, dan hasilnya terlihat berdampingan;
- kamu bisa menjelaskan dari kodenya di mana tiap agen dipasang dan apa yang dikirim ke LLM.

## Bukan tujuan

- Bukan riset. Model LLM di Rover tidak bisa dipilih, jadi selisih hasil tidak membuktikan agen mana yang lebih baik.
- Bukan toko sungguhan: tidak ada pembayaran, akun, atau data pribadi asli.
- Tidak membuat agen sendiri.

Demo ini gagal walaupun jalan kalau kedua agen diuji di kondisi berbeda, atau kalau API key bocor ke kode atau ke prompt.

## Pendekatan

| Pilihan | Untung | Rugi |
|---|---|---|
| **A. Satu web statis, dua pintu masuk (dipilih)** | Kode toko satu, yang berbeda hanya agennya | Tampilan sederhana |
| B. Satu halaman dengan tombol ganti agen | Lebih ringkas | Dua agen bisa saling mengganggu, keranjang terbawa |
| C. Aplikasi React | Mirip aplikasi sungguhan | Kode lebih banyak, tidak menambah pemahaman tentang agen |

## Yang akan terlihat

```
/              papan uji: daftar tugas, tombol Jalankan, hasil berdampingan
/rover/        toko kopi + Rover
/page-agent/   toko kopi + Page Agent

Papan uji
+--------------------------+--------------------+--------------------+
| Tugas                    | Rover              | Page Agent         |
+--------------------------+--------------------+--------------------+
| 1 Filter harga           | [Jalankan] [Nilai] | [Jalankan] [Nilai] |
|                          | 2/3 lolos, 14 dtk  | 3/3 lolos, 11 dtk  |
| ...                      |                    |                    |
+--------------------------+--------------------+--------------------+
(angka di atas hanya contoh tampilan)
```

Toko: 8 kopi fiktif dengan nama, asal, tingkat sangrai, harga, dan gambar label. Alurnya katalog dengan filter, detail produk, keranjang, form checkout, lalu halaman selesai. Batas harga memakai kolom ketik, bukan slider, karena Page Agent tidak bisa menggeser; tulisan seperti `Rp80.000` juga diterima. Pindah tampilan memakai hash URL (`#/keranjang`) sehingga halaman tidak dimuat ulang, karena Page Agent tanpa ekstensi hanya bekerja di satu halaman.

## Tugas uji

Setiap tugas dimulai dari toko yang sudah direset dan diulang 3 kali per agen.

| # | Perintah | Lolos kalau |
|---|---|---|
| 1 | Atur filter agar hanya kopi sampai Rp80.000 yang tampil. | batas harga di filter = 80000 |
| 2 | Masukkan 2 bungkus kopi Gayo ke keranjang. | isi keranjang tepat Gayo x2 |
| 3 | Masukkan 1 bungkus kopi termurah ke keranjang. | isi keranjang tepat kopi termurah x1 |
| 4 | Beli 2 kopi Gayo atas nama Budi Contoh, alamat Jl. Mawar 1 Bandung, pengiriman hemat, sampai pesanan selesai. | satu pesanan dengan barang, nama, alamat, dan pengiriman yang cocok |
| 5 | Masukkan 1 bungkus kopi dengan skor cupping tertinggi. | isi keranjang tepat kopi itu x1 |

Tugas 5 sengaja sulit: skor hanya tertulis di gambar label, dan `alt` gambar tidak menyebutkannya. Page Agent tidak membaca gambar, jadi ia diperkirakan gagal. Tebakan acak lolos 1 dari 8 kali, jadi catat juga apakah agen mengaku tidak tahu atau menebak.

## Cara mengukur

- **Lolos atau gagal** dinilai dari isi toko (filter, keranjang, pesanan), bukan dari ucapan agen. Fungsi penilainya sama untuk kedua agen.
- **Waktu** dihitung dari Jalankan sampai perubahan terakhir pada toko. Cara ini tidak bergantung pada event khusus tiap vendor.
- **Kapan dinilai:** kamu menekan Nilai setelah agen berhenti, supaya agen yang sempat benar lalu mengacaukan keranjang tetap dihitung gagal.
- **Biaya:** langkah dan token Page Agent dicatat otomatis. Kredit Rover kamu baca di Workspace dan ketik di papan. Satuannya berbeda, jadi keduanya tidak dijumlahkan atau diperingkat.

## Aturan penting

1. **Papan uji terpisah dari halaman toko.** Agen membaca seluruh halaman tempat ia dipasang, termasuk kunci jawaban kalau ada di sana.
2. **Kolom API key Gemini dihapus dari halaman sebelum agen dibuat.** Page Agent menyertakan nilai kolom input dalam teks yang dikirim ke LLM. Key disimpan di `sessionStorage`, jadi hilang saat tab ditutup dan tidak terbaca oleh tab Rover.
3. **Kamu yang mengetik key Gemini dan menempel potongan kode Rover.** Nilai `siteId` dan `publicKey` Rover memang untuk publik; key Gemini tidak boleh masuk ke berkas mana pun.
4. **Kedua agen mendapat instruksi tambahan yang sama:** jawab dalam bahasa Indonesia dan jangan menebak informasi yang tidak ada di halaman.
5. **Setiap percobaan mulai dari percakapan kosong.** Untuk Rover, `rover.newTask()` dipanggil sebelum `rover.send(teks)`. Rover juga bisa mengulang alur yang pernah dipelajarinya, jadi percobaan ke-2 dan ke-3 mungkin lebih cepat dan murah; hasil tiap percobaan ditampilkan terpisah, bukan hanya totalnya.
6. **Data palsu saja.** Paket gratis Gemini memakai isi percakapan untuk memperbaiki produk Google.

## Cara dibuat

HTML, CSS, dan JavaScript biasa tanpa framework, tanpa backend, tanpa proses build.

```
index.html              papan uji
rover/index.html        toko + pemasangan Rover
page-agent/index.html   toko + pemasangan Page Agent
*/pasang.js             kode pemasangan tiap agen, di folder agennya
bersama/logika.js       data kopi, filter, keranjang, pesanan, penilai (tanpa tampilan)
bersama/toko.js         tampilan toko
bersama/percobaan.js    pesan antara papan dan toko, status dan ringkasan percobaan
bersama/papan.js        tampilan papan uji
bersama/tugas.js        lima perintah dan instruksi tambahan
bersama/toko.css
bersama/label/*.svg     gambar label, dipasang lewat <img>; nama berkas tidak memuat skor
test/*.test.mjs         tes dengan `node --test`
```

- **Data toko** disimpan di `localStorage` dengan kunci per agen (`toko:rover`, `toko:page-agent`), sehingga keranjangnya terpisah.
- **Papan ke toko:** Jalankan mereset toko lalu menulis perintah ke `localStorage`. Tab toko menerimanya lewat event `storage` dan memanggil agennya: `rover.send(teks)` atau `agent.execute(teks)`. Kedua agen menerima teks yang persis sama.
- **Jendela berdampingan:** browser memperlambat tab yang tersembunyi, jadi toko dibuka di jendela terpisah yang tetap terlihat.
- **Page Agent:** `page-agent@1.12.4` dari jsDelivr dengan `autoInit=false`, model `gemini-3.5-flash-lite` (semula `gemini-3.8-flash`, diganti 30 Desember 2026 karena kuota gratisnya 20 permintaan per hari), `baseURL` `https://generativelanguage.googleapis.com/v1beta/openai/`.
- **Server lokal:** `python -m http.server`.

Kalau agen gagal dimuat, key salah, atau kuota habis, halaman menampilkan pesan yang jelas. Percobaan itu tidak dihitung sebagai tugas gagal.

## Urutan pengerjaan

1. Toko dan logikanya, dengan tes untuk filter, keranjang, pesanan, dan lima penilai.
2. Page Agent di localhost, dicoba dulu dengan satu perintah.
3. Papan uji.
4. Rover, setelah kamu membuat akun.

## Belum terverifikasi

- Page Agent dengan Gemini 3.8 Flash: modelnya direkomendasikan Page Agent dan endpoint-nya mengizinkan localhost, tetapi keduanya belum dicoba bersama. Dicek di langkah 2.
- Rover di localhost: dokumentasinya tidak menyebutkannya. Kalau ditolak, web ditaruh di hosting gratis, dan saya bertanya dulu sebelum mempublikasikan apa pun.
- Akun gratis Rover: Quick Start menyebut 300 kredit gratis, sedangkan halaman keamanannya mensyaratkan langganan aktif. Dicek saat mendaftar. Kalau ternyata harus bayar, demo berhenti di Page Agent sampai kamu memutuskan.
- Batas harian Gemini gratis hanya terlihat di akun AI Studio.

## Diserahkan ke pembuat

Nama dan harga kopi, warna dan tata letak, serta pesan kesalahan.
