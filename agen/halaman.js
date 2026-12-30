// Mata dan tangan agen: mengubah halaman menjadi teks bernomor, lalu menjalankan klik dan isi.

const LEWATI = 'script, style, noscript, template, svg, [aria-hidden="true"], [data-agen-panel]'
const INTERAKTIF = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]'
const TOMBOL = ['submit', 'button', 'reset', 'image']
const JENIS = { text: 'kolom teks', number: 'kolom angka', password: 'kolom kata sandi', checkbox: 'kotak centang', radio: 'pilihan', file: 'unggah berkas' }
const MAKS_NAMA = 150
const MAKS_PILIHAN = 30

const rapikan = (s) => (s ?? '').replace(/\s+/g, ' ').trim()

function teksLabel(label) {
  const salinan = label.cloneNode(true)
  salinan.querySelectorAll('select, textarea, button').forEach((e) => e.remove())
  return salinan.textContent
}

function nama(el) {
  const rujukan = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(' ')
  const calon = el.matches('input, select, textarea')
    ? [...(el.labels ?? [])].map(teksLabel).concat(TOMBOL.includes(el.type) ? [el.value, el.alt] : [], el.placeholder, el.title)
    : [el.textContent, el.querySelector('img[alt]')?.alt, el.title]
  const teks = [el.getAttribute('aria-label'), rujukan, ...calon].map(rapikan).find(Boolean) ?? 'tanpa nama'
  return teks.length > MAKS_NAMA ? teks.slice(0, MAKS_NAMA) + '...' : teks
}

function sebutan(el) {
  let jenis = 'tombol'
  if (el.matches('a')) jenis = 'tautan'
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
  if (el.type === 'password') return ' (isi disembunyikan)'
  if (el.type === 'checkbox') return el.checked ? ' (dicentang)' : ' (tidak dicentang)'
  if (el.type === 'radio') return el.checked ? ' (dipilih)' : ' (tidak dipilih)'
  if (el.type === 'file') return ' (tidak didukung)'
  return ` isi "${el.value}"`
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

  function interaktif(el) {
    const isi = sebutan(el) + keadaan(el)
    if (el.matches(':disabled, [aria-disabled="true"]')) return tulisBaris(`${isi} (nonaktif)`)
    if (el.type === 'file') return tulisBaris(isi)
    const nomor = elemen.size + 1
    if (tulisBaris(`[${nomor}] ${isi}`)) elemen.set(nomor, el)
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
    const { display } = getComputedStyle(node)
    // display: contents tidak punya kotak, jadi checkVisibility selalu false walaupun isinya terlihat.
    if (display !== 'contents' && !node.checkVisibility({ visibilityProperty: true })) return
    if (node.matches(INTERAKTIF)) return interaktif(node)
    if (node.matches('br')) return gantiBaris()
    if (node.matches('img')) {
      const alt = node.getAttribute('alt')
      if (alt !== '') tulisBaris(alt === null ? 'gambar tanpa keterangan' : `gambar "${rapikan(alt)}"`)
      return
    }
    const blok = !/^(inline|contents)/.test(display)
    if (blok) gantiBaris()
    const awalan = node.matches('h1, h2, h3, h4, h5, h6') ? '#'.repeat(Number(node.tagName[1])) + ' ' : node.matches('li') ? '- ' : ''
    kini += awalan
    // Teks label sudah menjadi nama kolomnya, jadi tidak ditulis dua kali.
    const punyaKolom = tanpaTeks || Boolean(node.matches('label') && node.control)
    for (const anak of node.childNodes) telusuri(anak, punyaKolom)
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
  if (el.type === 'password') throw new Error('kolom kata sandi harus diisi sendiri oleh pengguna')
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

export async function lakukan({ elemen }, { alat, argumen }) {
  const el = elemen.get(Number(argumen.nomor))
  if (!el) throw new Error(`nomor ${argumen.nomor} tidak ada di halaman`)
  if (!el.isConnected) throw new Error(`elemen nomor ${argumen.nomor} sudah tidak ada di halaman`)
  let uraian = `${alat} [${argumen.nomor}] ${sebutan(el)}`
  el.scrollIntoView({ block: 'center' })
  el.animate({ outline: ['3px solid #6d4aff', '3px solid transparent'], outlineOffset: ['2px', '2px'] }, 600)
  if (alat === 'klik') el.click()
  else {
    const teks = String(argumen.teks ?? '')
    isi(el, teks)
    uraian += ` dengan "${teks}"`
  }
  await new Promise((lanjut) => setTimeout(lanjut, 300)) // beri halaman waktu untuk berubah
  return uraian
}
