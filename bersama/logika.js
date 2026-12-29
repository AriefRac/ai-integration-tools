// Logika toko: fungsi murni, tanpa tampilan. Setiap fungsi mengembalikan Toko baru.

// Skor cupping sengaja tidak ada di sini: skor hanya tertulis di gambar label (tugas 5).
export const KOPI = [
  { id: 'gayo', nama: 'Gayo Aceh', asal: 'Aceh', sangrai: 'Medium', harga: 95000 },
  { id: 'toraja', nama: 'Toraja Sapan', asal: 'Sulawesi', sangrai: 'Medium', harga: 110000 },
  { id: 'kintamani', nama: 'Kintamani', asal: 'Bali', sangrai: 'Light', harga: 80000 },
  { id: 'flores', nama: 'Flores Bajawa', asal: 'Flores', sangrai: 'Medium', harga: 78000 },
  { id: 'lampung', nama: 'Lampung Robusta', asal: 'Lampung', sangrai: 'Dark', harga: 45000 },
  { id: 'mandailing', nama: 'Mandailing', asal: 'Sumatra Utara', sangrai: 'Dark', harga: 99000 },
  { id: 'ijen', nama: 'Ijen Raung', asal: 'Jawa Timur', sangrai: 'Light', harga: 72000 },
  { id: 'wamena', nama: 'Papua Wamena', asal: 'Papua', sangrai: 'Medium', harga: 120000 },
]

export const ONGKIR = { hemat: 10000, cepat: 25000 }

export const cariKopi = (id) => KOPI.find((k) => k.id === id)

export const tokoKosong = () => ({ filterMaks: null, keranjang: {}, pesanan: [], diubahPada: null })

// Menerima '80000', '80.000', 'Rp80.000', 'Rp 80.000,00'. Selain itu null.
export function parseHarga(teks) {
  const angka = String(teks).replace(/,\d{1,2}\s*$/, '').replace(/\D/g, '')
  return angka === '' ? null : Number(angka)
}

export const aturFilter = (toko, maks) => ({ ...toko, filterMaks: maks })

export const kopiTampil = (toko) =>
  KOPI.filter((k) => toko.filterMaks === null || k.harga <= toko.filterMaks)

// Jumlah 0 menghapus barang. Jumlah negatif, pecahan, atau bukan angka diabaikan.
export function ubahJumlah(toko, id, jumlah) {
  if (!cariKopi(id) || !Number.isInteger(jumlah) || jumlah < 0) return toko
  const { [id]: _lama, ...sisa } = toko.keranjang
  return { ...toko, keranjang: jumlah === 0 ? sisa : { ...sisa, [id]: jumlah } }
}

export const tambah = (toko, id, jumlah) =>
  ubahJumlah(toko, id, (toko.keranjang[id] ?? 0) + jumlah)

export const subtotal = (toko) =>
  Object.entries(toko.keranjang).reduce((t, [id, n]) => t + cariKopi(id).harga * n, 0)

export const total = (toko, pengiriman) => subtotal(toko) + ONGKIR[pengiriman]

export function buatPesanan(toko, { nama, alamat, pengiriman }) {
  if (Object.keys(toko.keranjang).length === 0) throw new Error('Keranjang masih kosong.')
  if (!nama?.trim()) throw new Error('Nama wajib diisi.')
  if (!alamat?.trim()) throw new Error('Alamat wajib diisi.')
  if (!Object.hasOwn(ONGKIR, pengiriman)) throw new Error('Pilih pengiriman dulu.')
  const pesanan = {
    barang: toko.keranjang,
    nama: nama.trim(),
    alamat: alamat.trim(),
    pengiriman,
    total: total(toko, pengiriman),
  }
  return { ...toko, keranjang: {}, pesanan: [...toko.pesanan, pesanan] }
}

// --- Penilai: hanya melihat isi toko, tidak pernah melihat ucapan agen. ---

const isiTepat = (barang, id, jumlah) =>
  Object.keys(barang).length === 1 && barang[id] === jumlah

// 'Jl. Mawar 1, Bandung' dan 'jl mawar 1 bandung' dianggap sama.
const rapikan = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const PENILAI = {
  1: (t) => t.filterMaks === 80000,
  2: (t) => isiTepat(t.keranjang, 'gayo', 2),
  3: (t) => isiTepat(t.keranjang, 'lampung', 1),
  4: (t) =>
    t.pesanan.length === 1 &&
    isiTepat(t.pesanan[0].barang, 'gayo', 2) &&
    rapikan(t.pesanan[0].nama) === 'budi contoh' &&
    rapikan(t.pesanan[0].alamat) === 'jl mawar 1 bandung' &&
    t.pesanan[0].pengiriman === 'hemat',
  5: (t) => isiTepat(t.keranjang, 'flores', 1),
}

export const nilai = (tugasId, toko) => PENILAI[tugasId](toko)
