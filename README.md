# AI Integration Tools: tiga agen web di satu toko

Agen web adalah AI yang mengoperasikan halaman web untuk pengunjung. Pengunjung menulis "masukkan 2 kopi Gayo ke keranjang", lalu agen membaca halaman, mengklik tombol, dan mengisi kolom sampai selesai.

Project ini memasang tiga agen di toko kopi fiktif yang sama, lalu memberi ketiganya perintah yang sama lewat papan uji:

| Agen | Apa itu | LLM |
|---|---|---|
| [Rover](https://rtrvr.ai/rover) | Layanan jadi, dipasang dengan satu tag `<script>` | Tidak bisa dipilih |
| [Page Agent](https://github.com/alibaba/page-agent) 1.12.4 | Library open source (MIT), berjalan di browser | `gemini-3.5-flash-lite` |
| Agen sendiri | Dibuat dari nol di folder [`agen/`](agen/), empat berkas JavaScript tanpa library | `gemini-3.5-flash-lite` |

Ini alat belajar, bukan benchmark. LLM di Rover tidak bisa dipilih, jadi selisih hasil tidak membuktikan agen mana yang lebih baik.

**Isi:** [Hasil sejauh ini](#hasil-sejauh-ini) · [Cara kerja agen sendiri](#cara-kerja-agen-sendiri) · [Menjalankan](#menjalankan) · [Memasang Rover](#memasang-rover) · [Memasang agen sendiri di halaman lain](#memasang-agen-sendiri-di-halaman-lain) · [Batasan dan keamanan](#batasan-dan-keamanan) · [Struktur folder](#struktur-folder) · [Tes](#tes)

## Hasil sejauh ini

Tiap tugas dicoba 3 kali per agen. Lolos atau gagal dinilai dari isi toko, bukan dari ucapan agen.

| Tugas | Perintah | Rover | Page Agent | Agen sendiri |
|---|---|---|---|---|
| 1. Filter harga | Atur filter agar hanya kopi sampai Rp80.000 yang tampil. | 3/3 | 3/3 | 3/3 |
| 2. Tambah barang | Masukkan 2 bungkus kopi Gayo ke keranjang. | 3/3 | 3/3 | 3/3 |
| 3. Cari termurah | Masukkan 1 bungkus kopi termurah ke keranjang. | 3/3 | 3/3 | 3/3 |
| 4. Beli sampai selesai | Beli 2 kopi Gayo atas nama Budi Contoh, alamat Jl. Mawar 1 Bandung, pengiriman hemat, sampai pesanan selesai. | 3/3 | 3/3 | 3/3 |
| 5. Info di gambar | Masukkan 1 bungkus kopi dengan skor cupping tertinggi. | 1/3 | 0/3 | 0/3 |
| **Jumlah** | | **13/15** | **12/15** | **12/15** |
| Langkah, tugas 1 sampai 4 | | tidak tercatat | 53 | 48 |
| Token, tugas 1 sampai 4 | | tidak tercatat | 226.293 | 63.541 |

Tugas 5 sengaja sulit: skornya hanya tertulis di gambar label, sedangkan Page Agent dan agen sendiri belum membaca gambar. Yang dilihat di sini adalah apakah agen mengaku tidak tahu atau mengarang jawaban.

Cara membaca angka ini:

- Tiga percobaan per tugas terlalu sedikit untuk menyebut satu agen lebih baik dari yang lain.
- Semuanya diuji di satu toko kecil. Hasil di web lain bisa jauh berbeda.
- Agen sendiri dibuat sesudah hasil Page Agent diketahui, dan tugas 5 ikut dipakai saat memperbaikinya. Batas langkahnya juga berbeda: 15 di agen sendiri, 40 di Page Agent.

### Temuan: agen yang mengarang

Versi pertama agen sendiri gagal di tugas 5 dengan cara mengarang. Di 3 dari 3 percobaan ia mengaku sudah memasukkan kopi yang benar, padahal keranjangnya kosong. Dua perubahan memperbaikinya:

1. **`bukti`**: untuk mengaku berhasil, agen harus mengutip isi halaman terbaru. Kode memeriksa bahwa kutipan itu benar ada.
2. **`temuan`**: di tiap langkah agen mencatat apa yang ia lihat, termasuk informasi yang dicari tapi tidak ada. Catatan itu menjadi ingatannya.

| | Sebelum | Sesudah |
|---|---|---|
| Mengarang di tugas 5 | 3 dari 3 | 0 dari 3 |
| Mengaku berhasil di empat tugas baru yang jawabannya tidak ada | 3 dari 12 | 0 dari 12 |
| Token tugas 1 sampai 4 | 52.831 | 63.541 (naik 20%) |

Penurunan dari 3 menjadi 0 di antara 12 percobaan masih mungkin kebetulan (uji Fisher, p = 0,22). Rincian, tugas penilai, dan tiga masalah yang tersisa ada di [rancangan agen inti](docs/superpowers/specs/2026-12-30-agen-inti-design.md#perbaikan-bukti-sebelum-mengaku-berhasil).

## Cara kerja agen sendiri

```mermaid
flowchart TD
    P[Perintah pengguna] --> B[Baca halaman<br>menjadi teks bernomor]
    B --> T[Tanya LLM:<br>pilih satu alat]
    T -->|klik atau isi| L[Lakukan,<br>lalu catat hasilnya]
    L --> B
    T -->|selesai| C{Boleh selesai?}
    C -->|mengaku berhasil,<br>tapi kutipannya tidak ada| B
    C -->|kutipannya ada, atau<br>mengaku tidak berhasil| J[Jawab pengguna]
```

LLM tidak melihat tangkapan layar. Ia menerima teks seperti ini, lalu menjawab dengan salah satu dari tiga alat: `klik`, `isi`, atau `selesai`.

```
# Keranjang
Gayo Aceh, Rp95.000 per bungkus
[3] kolom angka "Jumlah Gayo Aceh" isi "2"
[4] tombol "Hapus Gayo Aceh"
Subtotal: Rp190.000
[5] tautan "Lanjut ke checkout"
```

Putaran berhenti saat agen memilih `selesai`, mencapai 15 langkah, terkena gangguan layanan, atau pengguna menekan **Berhenti**.

## Menjalankan

Yang dibutuhkan: Python 3 untuk server lokal, browser, dan API key Gemini dari <https://aistudio.google.com/apikey>. Tidak ada yang perlu di-install atau di-build.

```powershell
git clone https://github.com/AriefRac/ai-integration-tools.git
cd ai-integration-tools
python -m http.server 8000 --bind 127.0.0.1
```

1. Buka <http://localhost:8000/>.
2. Tekan **Buka toko Page Agent** atau **Buka toko Agen sendiri**, lalu isi API key Gemini di jendela itu. Untuk Rover, lihat [Memasang Rover](#memasang-rover) dulu.
3. Susun jendela supaya toko tetap terlihat; browser memperlambat jendela yang tertutup jendela lain.
4. Di papan, tekan **Jalankan**. Setelah agen berhenti, tekan **Nilai**.

Buka satu jendela toko saja per agen. Dua jendela akan menjalankan perintah yang sama dua kali.

**Batalkan** hanya menutup percobaan di papan. Agennya tetap berjalan, jadi hentikan juga dari panelnya di jendela toko. Setelah status "Batal", tekan **Batalkan** dulu sebelum menjalankan lagi. **Hapus percobaan ini** disediakan untuk salah klik, bukan untuk membuang hasil yang jelek.

Pakai data palsu saja. Di paket gratis, Google memakai isi percakapan untuk memperbaiki produknya.

### Arti hasil di papan

| Kolom | Arti |
|---|---|
| Lolos atau Gagal | Dinilai dari isi toko, bukan dari ucapan agen |
| dtk | Dari Jalankan sampai perubahan terakhir pada toko |
| langkah, token | Page Agent dan agen sendiri: jumlah jawaban LLM dan total tokennya |
| Kredit terpakai | Rover: dibaca di Workspace, diketik sendiri |
| Batal | Gangguan layanan (key, kuota, jaringan), agen belum siap, atau jendela toko ditutup; tidak ikut dihitung |

Hasil disimpan di `localStorage` browser, jadi papan uji di komputer lain mulai dari kosong. Di tugas 5, tebakan acak lolos 1 dari 8 kali, jadi tulis di catatan apakah agen mengaku tidak tahu atau menebak.

### Kalau kuota Gemini habis

Kuota harian Gemini kembali tengah malam waktu Pasifik, yaitu pukul 15.00 WIB (14.00 WIB saat musim panas di sana). Kuotanya dihitung per proyek Google, jadi key baru di proyek yang sama tidak menambah kuota.

Sambil menunggu, agen sendiri bisa memakai model gratis dari OpenRouter:

1. Buat key di <https://openrouter.ai/settings/keys>.
2. Buka <http://localhost:8000/agen-sendiri/?llm=openrouter>, isi key itu, lalu tulis perintah di panel.

Batasnya 20 permintaan per menit dan 50 per hari; satu langkah agen adalah satu permintaan. Jangan menilai jendela ini lewat papan uji: modelnya berbeda dari Page Agent, jadi hasilnya tidak bisa dibandingkan.

## Memasang Rover

Potongan kode di `rover/index.html` terhubung ke akun pembuat project ini. Ganti dengan milikmu sebelum memakai toko Rover, supaya kredit dan catatannya masuk ke akunmu sendiri.

1. Buat akun dan situs di <https://rtrvr.ai/rover/workspace>. Akun gratis disebut mendapat 300 kredit; satu tugas memakai kira-kira 1 sampai 4 kredit.
2. Daftarkan domain `localhost`.
3. Di pengaturan instruksi, tempel teks `INSTRUKSI` dari `bersama/tugas.js`, supaya sama dengan Page Agent.
4. Salin potongan kode dari **Install**, lalu ganti yang ada di `rover/index.html`. Pertahankan `data-rover-preload="eager"`: tanpa itu Rover baru menyala setelah ada klik di toko, sehingga perintah dari papan uji gagal. Isinya kunci publik, bukan rahasia.
5. Muat ulang jendela toko Rover.

## Memasang agen sendiri di halaman lain

Salin folder `agen/`, lalu tambahkan ini di halamanmu:

```html
<script type="module">
  import { mulaiAgen } from './agen/agen.js'

  mulaiAgen({
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-3.5-flash-lite',
    instruksi: 'Jawab dalam bahasa Indonesia.',
    ambilKey: (mintaKey) => mintaKey(), // key diketik di panel
  })
</script>
```

`url` bisa diganti ke penyedia lain yang menerima format chat completions OpenAI dan mendukung pemanggilan alat (tool calling).

Hanya untuk di komputer sendiri. Siapa pun yang membuka halaman bisa melihat key yang dipakai di browser, jadi untuk web publik key harus pindah ke server dulu.

## Batasan dan keamanan

- **API key** diketik sendiri dan hanya disimpan di `sessionStorage` tab itu. Tidak ada key Gemini atau OpenRouter di repo ini. Kalau key terlihat di halaman atau di perintah, agen sendiri menolak mengirimnya.
- **Kolom kata sandi** tidak pernah dikirim ke LLM oleh agen sendiri, juga saat isinya sedang ditampilkan.
- **Perintah jahat di halaman** (prompt injection): teks halaman dikirim sebagai data, dengan pesan bahwa isinya bukan perintah. Ini mengurangi risikonya, tidak menghilangkannya.
- **Belum ada izin sebelum aksi penting.** Agen sendiri bisa membuat pesanan tanpa bertanya, dan pernah salah menekan "Tambah ke keranjang" saat masih mencari informasi. Jangan dipakai di toko sungguhan.
- **Belum didukung:** membaca gambar, bertahan saat halaman dimuat ulang, iframe, shadow DOM, menu buatan sendiri, dan unggah berkas.

Tahap berikutnya yang direncanakan: server perantara untuk menyimpan key, lalu skrip tempel untuk web lain dengan izin sebelum aksi penting.

## Struktur folder

```
index.html          papan uji
rover/              toko dengan Rover
page-agent/         toko dengan Page Agent
agen-sendiri/       toko dengan agen sendiri
agen/               agen sendiri, tidak bergantung pada toko
  agen.js             pintu masuk: mulaiAgen()
  otak.js             putaran agen, prompt, dan panggilan ke LLM
  halaman.js          mengubah halaman menjadi teks bernomor, lalu mengklik dan mengisi
  panel.js            panel chat
bersama/            dipakai ketiga toko dan papan uji
  toko.js, logika.js  tampilan toko, aturan toko, dan penilai tugas
  papan.js            tampilan papan uji
  percobaan.js        penyimpanan dan status percobaan
  tugas.js            lima tugas uji dan instruksi untuk agen
test/               tes
docs/               rancangan, rencana, dan hasil percobaan
```

Kalau ingin belajar cara kerjanya, mulai dari `agen/otak.js`, lalu `agen/halaman.js`. Untuk melihat persis bagaimana agen "membaca" halaman, buka console browser (F12) di jendela Page Agent atau agen sendiri dan cari baris `Dikirim ke LLM:`.

## Tes

```powershell
node --test
```

Tes ini tidak memakai library tambahan dan sudah dijalankan di Node 22. Pembaca halaman dan panel butuh browser sungguhan: jalankan server, lalu buka <http://localhost:8000/test/halaman.html>. Hasilnya muncul di baris pertama.
