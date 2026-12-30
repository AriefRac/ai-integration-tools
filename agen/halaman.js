// Mata dan tangan agen: mengubah halaman menjadi teks bernomor, lalu menjalankan klik dan isi.

const LEWATI = 'script, style, noscript, template, svg, [aria-hidden="true"], [data-agen-panel]'
const INTERAKTIF = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]'
const TOMBOL = ['submit', 'button', 'reset', 'image']
const JENIS = { text: 'kolom teks', number: 'kolom angka', password: 'kolom kata sandi', checkbox: 'kotak centang', radio: 'pilihan', file: 'unggah berkas' }
const MAKS_NAMA = 150
const MAKS_ISI = 500
const MAKS_PILIHAN = 30

const rapikan = (s) => (s ?? '').replace(/\s+/g, ' ').trim()
const potong = (s, maks) => (s.length > maks ? s.slice(0, maks) + '...' : s)
const nonaktif = (el) => el.matches(':disabled, [aria-disabled="true"]')
// display: contents tidak punya kotak, jadi checkVisibility selalu false walaupun isinya terlihat.
const tampak = (el) => getComputedStyle(el).display === 'contents' || el.checkVisibility({ visibilityProperty: true })

// Kotak centang bergaya sendiri biasanya disembunyikan, dan yang terlihat serta diklik adalah labelnya.
const inti = (el) => (el.matches('label') ? el.control : el)

// Tombol "Tampilkan kata sandi" mengubah type menjadi text, jadi kolom yang pernah berupa kata sandi diingat.
const pernahSandi = new WeakSet()
function rahasia(el) {
  if (el.type === 'password' || /\b(current|new)-password\b/.test(el.autocomplete)) pernahSandi.add(el)
  return pernahSandi.has(el)
}

// Teks seperti yang terlihat: bagian tersembunyi dilewati, gambar diwakili keterangannya, blok dipisah spasi.
function kumpulkan(el) {
  let teks = ''
  for (const anak of el.childNodes) {
    if (anak.nodeType === Node.TEXT_NODE) teks += anak.data
    if (anak.nodeType !== Node.ELEMENT_NODE || !tampak(anak)) continue
    if (anak.matches('img, svg')) teks += ` ${anak.getAttribute('aria-label') ?? anak.getAttribute('alt') ?? anak.querySelector('title')?.textContent ?? ''} `
    else if (anak.matches('br')) teks += ' '
    else if (!anak.matches(LEWATI + ', input, select, textarea, button')) {
      teks += getComputedStyle(anak).display === 'inline' ? kumpulkan(anak) : ` ${kumpulkan(anak)} `
    }
  }
  return teks
}
// Label yang disembunyikan tetap sah sebagai nama, jadi teksnya dibaca apa adanya.
const teksDari = (el) => rapikan(tampak(el) ? kumpulkan(el) : el.textContent)

function nama(el) {
  const rujukan = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean)
  const calon = el.matches('input, select, textarea')
    ? [...(el.labels ?? [])].map(teksDari).concat(TOMBOL.includes(el.type) ? [el.value, el.alt] : [], el.placeholder, el.title)
    : [teksDari(el), el.title]
  const teks = [el.getAttribute('aria-label'), rujukan.map(teksDari).join(' '), ...calon].map(rapikan).find(Boolean) ?? 'tanpa nama'
  return potong(teks, MAKS_NAMA)
}

function sebutan(asal) {
  const el = inti(asal)
  let jenis = 'tombol'
  if (rahasia(el)) jenis = JENIS.password
  else if (el.matches('a')) jenis = 'tautan'
  else if (el.matches('select')) jenis = 'daftar pilihan'
  else if (el.matches('textarea')) jenis = 'kolom teks panjang'
  else if (el.matches('input') && !TOMBOL.includes(el.type)) jenis = JENIS[el.type] ?? `kolom ${el.type}`
  return `${jenis} "${nama(el)}"`
}

function keadaan(el) {
  if (el.matches('select')) {
    const pilihan = [...el.options].map((o) => `"${rapikan(o.text)}"`)
    const sisa = pilihan.length - MAKS_PILIHAN
    return ` isi "${rapikan(el.selectedOptions[0]?.text)}", pilihan: ${pilihan.slice(0, MAKS_PILIHAN).join(', ')}${sisa > 0 ? `, dan ${sisa} lainnya` : ''}`
  }
  if (!el.matches('input, textarea') || TOMBOL.includes(el.type)) return ''
  if (rahasia(el)) return ' (isi disembunyikan)'
  if (el.type === 'checkbox') return el.checked ? ' (dicentang)' : ' (tidak dicentang)'
  if (el.type === 'radio') return el.checked ? ' (dipilih)' : ' (tidak dipilih)'
  if (el.type === 'file') return ' (tidak didukung)'
  return ` isi "${potong(rapikan(el.value), MAKS_ISI)}"`
}

export function bacaHalaman(akar = document.body, maks = 20000) {
  const elemen = new Map()
  const baris = []
  let panjang = 0
  let terpotong = false
  let kini = ''
  const hanyaAwalan = () => /^(#+ |- )*$/.test(kini)

  // Mengembalikan false kalau barisnya tidak muat lagi.
  function tulis(teks) {
    if (panjang + teks.length + 1 > maks) terpotong = true
    if (terpotong) return false
    baris.push(teks)
    panjang += teks.length + 1
    return true
  }
  function gantiBaris() {
    if (hanyaAwalan()) return
    tulis(rapikan(kini))
    kini = ''
  }
  function tulisBaris(teks) {
    gantiBaris()
    const muat = tulis(kini + teks)
    kini = ''
    return muat
  }

  function tulisElemen(el) {
    const kolom = inti(el)
    const isi = sebutan(el) + keadaan(kolom) + (kolom.required ? ' (wajib)' : '')
    if (nonaktif(kolom)) return tulisBaris(`${isi} (nonaktif)`)
    if (kolom.type === 'file') return tulisBaris(isi)
    const nomor = elemen.size + 1
    if (tulisBaris(`[${nomor}] ${isi}`)) elemen.set(nomor, el)
  }
  function interaktif(el) {
    tulisElemen(el)
    // Namanya bisa terpotong atau diganti aria-label, padahal di dalamnya ada harga atau keterangan lain.
    const teks = el.matches('input, select, textarea') ? '' : teksDari(el)
    if (!nama(el).includes(teks)) tulisBaris(teks)
  }

  function telusuri(node, tanpaTeks) {
    if (terpotong) return
    if (node.nodeType === Node.TEXT_NODE) {
      if (tanpaTeks) return
      const teks = node.data.replace(/\s+/g, ' ')
      kini += /(^|\s)$/.test(kini) ? teks.trimStart() : teks // spasi antarelemen bukan baris baru
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(LEWATI)) return
    if (!tampak(node)) return
    if (node.matches(INTERAKTIF)) return interaktif(node)
    if (node.matches('br')) return gantiBaris()
    if (node.matches('img')) {
      const alt = node.getAttribute('alt')
      if (alt !== '') tulisBaris(alt === null ? 'gambar tanpa keterangan' : `gambar "${rapikan(alt)}"`)
      return
    }
    const blok = !/^(inline|contents)/.test(getComputedStyle(node).display)
    if (blok) gantiBaris()
    const awalan = node.matches('h1, h2, h3, h4, h5, h6') ? '#'.repeat(Number(node.tagName[1])) + ' ' : node.matches('li') ? '- ' : ''
    kini += awalan
    const kolom = node.matches('label') ? node.control : null
    const lewatLabel = kolom && !tampak(kolom) && ['checkbox', 'radio', 'file'].includes(kolom.type)
    if (lewatLabel) tulisElemen(node)
    // Teks label yang sudah menjadi nama kolomnya tidak ditulis dua kali.
    const sudahDitulis = tanpaTeks || Boolean(kolom && (lewatLabel || tampak(kolom)) && nama(kolom).includes(teksDari(node)))
    for (const anak of node.childNodes) telusuri(anak, sudahDitulis)
    if (blok) gantiBaris()
    if (awalan && hanyaAwalan()) kini = ''
  }

  telusuri(akar, false)
  gantiBaris()
  if (terpotong) baris.push('(halaman terpotong, sisanya tidak ditampilkan)')
  return { teks: baris.join('\n'), elemen }
}

function pilih(el, teks) {
  const cari = rapikan(teks).toLowerCase()
  const pilihan = [...el.options].filter((o) => !o.disabled)
  const mirip = cari ? pilihan.filter((o) => rapikan(o.text).toLowerCase().includes(cari)) : []
  const cocok = pilihan.find((o) => [o.text, o.value].some((t) => rapikan(t).toLowerCase() === cari)) ?? (mirip.length === 1 ? mirip[0] : null)
  if (!cocok) throw new Error(`pilihan "${teks}" tidak ada`)
  el.selectedIndex = cocok.index
}

function isi(el, teks) {
  if (rahasia(el)) throw new Error('kolom kata sandi harus diisi sendiri oleh pengguna')
  if (el.matches('select')) pilih(el, teks)
  else if (!el.matches('input, textarea') || [...TOMBOL, 'checkbox', 'radio'].includes(el.type)) throw new Error('bukan kolom isian, pakai klik')
  else if (el.readOnly) throw new Error('kolom ini hanya bisa dibaca')
  else {
    // React dan sejenisnya mengganti setter di elemennya. Setter asli membuat perubahan tetap terdeteksi.
    const setNilai = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set
    const lama = el.value
    setNilai.call(el, teks)
    if (el.value !== teks) {
      setNilai.call(el, lama)
      throw new Error(`"${teks}" ditolak kolom`)
    }
  }
  for (const event of ['input', 'change']) el.dispatchEvent(new Event(event, { bubbles: true }))
}

function klik(el) {
  const kolom = inti(el)
  const isian = kolom.matches('select') || (kolom.matches('input, textarea') && ![...TOMBOL, 'checkbox', 'radio'].includes(kolom.type) && !kolom.readOnly)
  if (isian) throw new Error('ini kolom isian, pakai isi')
  el.click()
}

export async function lakukan({ elemen }, { alat, argumen: { nomor, teks } }) {
  const el = elemen.get(nomor)
  if (!el) throw new Error(`nomor ${nomor} tidak ada di halaman`)
  if (!el.isConnected) throw new Error(`elemen nomor ${nomor} sudah tidak ada di halaman`)
  const sebut = sebutan(el)
  // Halaman bisa berubah selama LLM menjawab. Tanpa pemeriksaan ini, klik pada tombol mati dianggap berhasil.
  if (nonaktif(inti(el))) throw new Error(`${sebut} sekarang nonaktif`)
  if (!tampak(el)) throw new Error(`${sebut} sekarang tidak terlihat`)
  el.scrollIntoView({ block: 'center' })
  el.animate({ outline: ['3px solid #6d4aff', '3px solid transparent'], outlineOffset: ['2px', '2px'] }, 600)
  try {
    if (alat === 'klik') klik(el)
    else isi(inti(el), teks)
  } catch (err) {
    throw new Error(`${sebut}: ${err.message}`)
  }
  await new Promise((lanjut) => setTimeout(lanjut, 300)) // beri halaman waktu untuk berubah
  return `${alat} [${nomor}] ${sebut}${alat === 'isi' ? ` dengan "${teks}"` : ''}`
}
