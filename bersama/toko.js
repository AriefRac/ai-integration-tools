// Tampilan toko. Dipakai sama persis oleh /rover/, /page-agent/, dan /agen-sendiri/.
import {
  KOPI, ONGKIR, cariKopi, tokoKosong, parseHarga, aturFilter, kopiTampil,
  tambah, ubahJumlah, subtotal, buatPesanan,
} from './logika.js'
import { kunci, baca, tulis, masihBerlaku, laporanTerputus } from './percobaan.js'

const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID')

// el('button', { onclick: fn, class: 'x' }, 'teks'): teks selalu dipasang sebagai teks, bukan HTML.
function el(tag, atribut = {}, ...anak) {
  const e = document.createElement(tag)
  for (const [nama, nilai] of Object.entries(atribut)) {
    if (typeof nilai === 'function') e[nama] = nilai
    else e.setAttribute(nama, nilai)
  }
  e.append(...anak)
  return e
}

const label = (kopi) =>
  el('img', { src: `../bersama/label/${kopi.id}.svg`, alt: `Label kemasan ${kopi.nama}`, width: 240, height: 160 })

export function mulaiToko(agen, jalankan) {
  const KUNCI_TOKO = kunci('toko', agen)
  const KUNCI_PERINTAH = kunci('perintah', agen)
  const KUNCI_LAPORAN = kunci('laporan', agen)
  let toko = baca(KUNCI_TOKO, tokoKosong())

  const navKeranjang = el('a', { href: '#/keranjang' })
  const pengumuman = el('p', { role: 'status', class: 'pengumuman' })
  const utama = el('main')
  document.getElementById('toko').append(
    el('header', {},
      el('h1', {}, 'Toko Kopi Contoh'),
      el('nav', { 'aria-label': 'Menu utama' }, el('a', { href: '#/' }, 'Katalog'), navKeranjang)),
    pengumuman,
    utama)

  function gambarKepala() {
    const jumlah = Object.values(toko.keranjang).reduce((a, b) => a + b, 0)
    navKeranjang.textContent = `Keranjang (${jumlah})`
  }

  function simpan(baru, teks = '') {
    if (baru !== toko) {
      toko = { ...baru, diubahPada: Date.now() }
      tulis(KUNCI_TOKO, toko)
    }
    pengumuman.textContent = teks
    gambarKepala()
  }

  const tambahKe = (kopi, jumlah) => {
    const baru = tambah(toko, kopi.id, jumlah)
    simpan(baru, baru === toko
      ? 'Jumlah harus bilangan bulat, minimal 1.'
      : `${jumlah} ${kopi.nama} ditambahkan. Di keranjang sekarang: ${baru.keranjang[kopi.id]}.`)
  }

  function halamanKatalog() {
    const daftar = el('ul', { class: 'katalog' })
    const ringkasan = el('p')
    const gambarDaftar = () => {
      const kopi = kopiTampil(toko)
      ringkasan.textContent = `${kopi.length} dari ${KOPI.length} kopi tampil.`
      daftar.replaceChildren(...kopi.map((k) =>
        el('li', {},
          label(k),
          el('h3', {}, el('a', { href: `#/kopi/${k.id}` }, k.nama)),
          el('p', {}, `${k.asal}, sangrai ${k.sangrai}`),
          el('p', { class: 'harga' }, rupiah(k.harga)),
          el('button', { type: 'button', onclick: () => tambahKe(k, 1) }, `Tambah ${k.nama} ke keranjang`))))
    }
    // Agen hanya memicu event `input`, bukan `change`. Hanya daftar yang digambar ulang,
    // supaya kolom yang sedang diketik tidak diganti.
    const kolom = el('input', {
      id: 'filter-maks', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'contoh: 100000',
      oninput: (e) => { simpan(aturFilter(toko, parseHarga(e.target.value))); gambarDaftar() },
    })
    kolom.value = toko.filterMaks ?? ''
    gambarDaftar()
    return [
      el('h2', {}, 'Katalog'),
      el('div', { class: 'filter' }, el('label', { for: 'filter-maks' }, 'Harga maksimum (Rp)'), kolom),
      ringkasan, daftar]
  }

  function halamanKopi(id) {
    const k = cariKopi(id)
    if (!k) return [el('h2', {}, 'Kopi tidak ditemukan'), el('a', { href: '#/' }, 'Kembali ke katalog')]
    const jumlah = el('input', { id: 'jumlah', type: 'number', min: 1, step: 1, value: 1 })
    return [
      el('h2', {}, k.nama),
      el('div', { class: 'detail' }, label(k),
        el('div', {},
          el('p', {}, `Asal ${k.asal}, sangrai ${k.sangrai}, kemasan 250 gram.`),
          el('p', { class: 'harga' }, rupiah(k.harga)),
          el('label', { for: 'jumlah' }, 'Jumlah'), jumlah,
          el('button', {
            type: 'button',
            onclick: () => tambahKe(k, Number(jumlah.value) >= 1 ? Number(jumlah.value) : NaN),
          }, 'Tambah ke keranjang')))]
  }

  function halamanKeranjang() {
    const isi = Object.entries(toko.keranjang)
    if (isi.length === 0) return [el('h2', {}, 'Keranjang'), el('p', {}, 'Keranjang masih kosong.'), el('a', { href: '#/' }, 'Lihat katalog')]
    const jumlahUang = el('strong', {}, rupiah(subtotal(toko)))
    const baris = isi.map(([id, n]) => {
      const k = cariKopi(id)
      const kolom = el('input', {
        id: `jumlah-${id}`, type: 'number', min: 1, step: 1, value: n,
        oninput: (e) => {
          const baru = Number(e.target.value)
          if (baru < 1) return
          simpan(ubahJumlah(toko, id, baru))
          jumlahUang.textContent = rupiah(subtotal(toko))
        },
      })
      return el('li', {},
        el('span', {}, `${k.nama}, ${rupiah(k.harga)} per bungkus`),
        el('label', { for: `jumlah-${id}` }, `Jumlah ${k.nama}`), kolom,
        el('button', { type: 'button', onclick: () => { simpan(ubahJumlah(toko, id, 0), `${k.nama} dihapus.`); gambar() } }, `Hapus ${k.nama}`))
    })
    return [
      el('h2', {}, 'Keranjang'), el('ul', { class: 'keranjang' }, ...baris),
      el('p', {}, 'Subtotal: ', jumlahUang),
      el('a', { href: '#/checkout', class: 'tombol' }, 'Lanjut ke checkout')]
  }

  function halamanCheckout() {
    const galat = el('p', { role: 'alert', class: 'galat' })
    const nama = el('input', { id: 'nama', type: 'text', autocomplete: 'off' })
    const alamat = el('input', { id: 'alamat', type: 'text', autocomplete: 'off' })
    const pengiriman = el('select', { id: 'pengiriman' },
      el('option', { value: '' }, 'Pilih pengiriman'),
      el('option', { value: 'hemat' }, `Hemat (${rupiah(ONGKIR.hemat)})`),
      el('option', { value: 'cepat' }, `Cepat (${rupiah(ONGKIR.cepat)})`))
    const kirim = (e) => {
      e.preventDefault()
      try {
        simpan(buatPesanan(toko, { nama: nama.value, alamat: alamat.value, pengiriman: pengiriman.value }))
        location.hash = '#/selesai'
      } catch (err) {
        galat.textContent = err.message
      }
    }
    return [
      el('h2', {}, 'Checkout'),
      el('p', {}, `Subtotal: ${rupiah(subtotal(toko))}. Ini toko contoh, tidak ada pembayaran.`),
      el('form', { onsubmit: kirim },
        el('label', { for: 'nama' }, 'Nama penerima'), nama,
        el('label', { for: 'alamat' }, 'Alamat pengiriman'), alamat,
        el('label', { for: 'pengiriman' }, 'Pengiriman'), pengiriman,
        galat,
        el('button', { type: 'submit' }, 'Buat pesanan'))]
  }

  function halamanSelesai() {
    const p = toko.pesanan.at(-1)
    if (!p) return [el('h2', {}, 'Belum ada pesanan'), el('a', { href: '#/' }, 'Lihat katalog')]
    return [
      el('h2', {}, 'Pesanan selesai'),
      el('ul', {}, ...Object.entries(p.barang).map(([id, n]) => el('li', {}, `${n} x ${cariKopi(id).nama}`))),
      el('p', {}, `Dikirim ke ${p.nama}, ${p.alamat} (${p.pengiriman}).`),
      el('p', {}, `Total: ${rupiah(p.total)}`)]
  }

  function gambar() {
    const [, halaman, id] = location.hash.split('/')
    const isi = {
      kopi: () => halamanKopi(id),
      keranjang: halamanKeranjang,
      checkout: halamanCheckout,
      selesai: halamanSelesai,
    }[halaman] ?? halamanKatalog
    pengumuman.textContent = ''
    gambarKepala()
    utama.replaceChildren(...isi())
  }

  // Tunggu halaman selesai pindah sebelum agen mulai membaca. Kalau tidak, agen bisa
  // memegang tombol lama yang sudah diganti.
  async function keKatalog() {
    if (['', '#/'].includes(location.hash)) return gambar()
    await new Promise((selesai) => {
      addEventListener('hashchange', selesai, { once: true })
      location.hash = '#/'
    })
  }

  async function terima(perintah) {
    const lapor = (laporan) => {
      if (masihBerlaku(baca(KUNCI_PERINTAH, null), perintah.id)) tulis(KUNCI_LAPORAN, { id: perintah.id, ...laporan })
    }
    const kosong = { pesan: '', langkah: null, token: null }
    lapor({ ...kosong, status: 'jalan' })
    try {
      await keKatalog()
      lapor(await jalankan(perintah.teks))
    } catch (err) {
      lapor({ ...kosong, status: 'batal', pesan: err.message })
    }
  }

  const laporTerputus = () => {
    const laporan = laporanTerputus(baca(KUNCI_PERINTAH, null), baca(KUNCI_LAPORAN, null))
    if (laporan) tulis(KUNCI_LAPORAN, laporan)
  }

  addEventListener('hashchange', gambar)
  addEventListener('pagehide', laporTerputus)
  // Event `storage` hanya datang dari jendela lain (papan uji), jadi memuat ulang
  // halaman ini tidak akan mengulang perintah lama.
  addEventListener('storage', (e) => {
    if (e.key === KUNCI_TOKO) { toko = baca(KUNCI_TOKO, tokoKosong()); gambar() }
    if (e.key === KUNCI_PERINTAH && e.newValue) terima(JSON.parse(e.newValue))
  })
  laporTerputus() // untuk jendela yang mati mendadak tanpa sempat memicu pagehide
  gambar()
}
