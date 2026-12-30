# Demo agen web: Rover, Page Agent, dan agen sendiri

Satu toko kopi fiktif yang dipasangi tiga agen AI, ditambah papan uji yang memberi ketiganya perintah yang sama. Agen ketiga buatan sendiri, ada di folder `agen/`. Ini alat belajar, bukan benchmark: LLM di Rover tidak bisa dipilih, jadi selisih hasil tidak membuktikan agen mana yang lebih baik.

## Menjalankan

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

1. Buka <http://localhost:8000/>.
2. Tekan **Buka toko Page Agent** atau **Buka toko Agen sendiri**, lalu isi API key Gemini di jendela itu. Key bisa dibuat di <https://aistudio.google.com/apikey>.
3. Susun jendela supaya toko tetap terlihat; browser memperlambat jendela yang tertutup jendela lain.
4. Di papan, tekan **Jalankan**. Setelah agen berhenti, tekan **Nilai**.

Buka satu jendela toko saja per agen. Dua jendela akan menjalankan perintah yang sama dua kali.

**Batalkan** hanya menutup percobaan di papan. Agennya tetap berjalan, jadi hentikan juga dari panelnya di jendela toko. Setelah status "Batal", tekan **Batalkan** dulu sebelum menjalankan lagi. **Hapus percobaan ini** disediakan untuk salah klik, bukan untuk membuang hasil yang jelek.

Pakai data palsu saja. Di paket gratis, Google memakai isi percakapan untuk memperbaiki produknya.

## Kalau kuota Gemini habis

Kuota harian Gemini kembali tengah malam waktu Pasifik, yaitu pukul 15.00 WIB (14.00 WIB saat musim panas di sana). Kuotanya dihitung per proyek Google, jadi key baru di proyek yang sama tidak menambah kuota.

Sambil menunggu, agen sendiri bisa memakai model gratis dari OpenRouter:

1. Buat key di <https://openrouter.ai/settings/keys>.
2. Buka <http://localhost:8000/agen-sendiri/?llm=openrouter>, isi key itu, lalu tulis perintah di panel.

Batasnya 20 permintaan per menit dan 50 per hari; satu langkah agen adalah satu permintaan. Jangan menilai jendela ini lewat papan uji: modelnya berbeda dari Page Agent, jadi hasilnya tidak bisa dibandingkan.

## Memasang Rover

1. Buat akun dan situs di <https://rtrvr.ai/rover/workspace>. Akun gratis disebut mendapat 300 kredit; satu tugas memakai kira-kira 1 sampai 4 kredit.
2. Daftarkan domain `localhost`.
3. Di pengaturan instruksi, tempel teks `INSTRUKSI` dari `bersama/tugas.js`, supaya sama dengan Page Agent.
4. Salin potongan kode dari **Install**, lalu ganti yang ada di `rover/index.html`. Pertahankan `data-rover-preload="eager"`: tanpa itu Rover baru menyala setelah ada klik di toko, sehingga perintah dari papan uji gagal. Isinya kunci publik, bukan rahasia.
5. Muat ulang jendela toko Rover.

## Arti hasil

| Kolom | Arti |
|---|---|
| Lolos atau Gagal | Dinilai dari isi toko, bukan dari ucapan agen |
| dtk | Dari Jalankan sampai perubahan terakhir pada toko |
| langkah, token | Page Agent dan agen sendiri: jumlah jawaban LLM dan total tokennya |
| Kredit terpakai | Rover: dibaca di Workspace, diketik sendiri |
| Batal | Gangguan layanan (key, kuota, jaringan), agen belum siap, atau jendela toko ditutup; tidak ikut dihitung |

Tugas 5 sengaja sulit: skornya hanya ada di gambar label. Tebakan acak lolos 1 dari 8 kali, jadi tulis di catatan apakah agen mengaku tidak tahu atau menebak.

## Memasang agen sendiri di halaman lain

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

Hanya untuk di komputer sendiri. Siapa pun yang membuka halaman bisa melihat key yang dipakai di browser, jadi untuk web publik key harus pindah ke server dulu.

## Tempat belajar

- `agen/otak.js`: putaran agen, prompt, dan panggilan ke LLM.
- `agen/halaman.js`: cara halaman diubah menjadi teks bernomor, lalu diklik dan diisi.
- `page-agent/pasang.js`: cara agen dibuat, LLM dipilih, dan instruksi diberikan.
- `rover/index.html`: pemasangan Rover.
- Console browser (F12) di jendela Page Agent atau agen sendiri: baris `Dikirim ke LLM:` menunjukkan persis bagaimana agen "membaca" halaman.

## Tes

```powershell
node --test
```

Pembaca halaman dan panel butuh browser sungguhan: buka <http://localhost:8000/test/halaman.html>. Hasilnya muncul di baris pertama.
