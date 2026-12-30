// Memasang Page Agent. Loop agennya berjalan di browser ini; hanya LLM yang dipanggil lewat internet.
import { INSTRUKSI } from '../bersama/tugas.js'

const SKRIP = 'https://cdn.jsdelivr.net/npm/page-agent@1.12.4/dist/iife/page-agent.demo.js?autoInit=false'
const INTEGRITAS = 'sha384-n7nOYgQUo5B2wPwNoJlJ3A43gDT90WZaP927xZi34yuh6C+zOqEPQJ/B7qI1YUDf'
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
const MODEL = 'gemini-3.5-flash-lite' // kuota gratis 3.8 Flash cuma 20 permintaan per hari
const KUNCI_SESI = 'gemini-key'

function pesanGalat({ message, rawResponse }) {
  const data = rawResponse?.rawError
  const asli = (Array.isArray(data) ? data[0] : data)?.error?.message ?? message
  if (rawResponse?.type === 'auth_error' || /valid API key|API key not valid/i.test(asli)) {
    return 'API key ditolak. Tutup jendela toko ini, lalu buka lagi untuk mengisi key baru.'
  }
  if (rawResponse?.type === 'rate_limit') return `Kuota Gemini habis atau permintaan terlalu cepat: ${asli}`
  return asli
}

// Kegagalan milik agen, jadi tetap dinilai: model menjawab dengan format yang salah.
const GAGAL_AGEN = ['no_tool_call', 'invalid_tool_args', 'tool_execution_error', 'invalid_response', 'invalid_schema']

// Gangguan layanan (key, kuota, jaringan) berarti percobaan batal. Kehabisan langkah tetap dinilai.
export function laporanPageAgent({ data, history }) {
  const langkah = history.filter((h) => h.type === 'step')
  const akhir = history.at(-1)
  const batal = akhir?.type === 'error' &&
    !akhir.message.includes('exceeded maximum limit') &&
    !GAGAL_AGEN.includes(akhir.rawResponse?.type)
  return {
    status: batal ? 'batal' : 'selesai',
    pesan: batal ? pesanGalat(akhir) : data,
    langkah: langkah.length,
    token: langkah.reduce((t, h) => t + h.usage.totalTokens, 0),
  }
}

export function pastikanTanpaKey(isi, key) {
  if (isi.includes(key)) throw new Error('Dihentikan: API key ikut terbaca dari halaman.')
  return isi
}

const muatSkrip = () => new Promise((selesai, gagal) => {
  const s = document.createElement('script')
  Object.assign(s, { src: SKRIP, integrity: INTEGRITAS, crossOrigin: 'anonymous', onload: selesai })
  s.onerror = () => gagal(new Error('Page Agent gagal dimuat. Periksa koneksi internet.'))
  document.head.append(s)
})

// Page Agent mengirim nilai semua kolom input ke LLM, jadi form ini harus hilang sebelum agen dibuat.
const mintaKey = () => new Promise((selesai) => {
  const form = document.createElement('form')
  form.className = 'form-key'
  form.innerHTML = `
    <label for="key">API key Gemini</label>
    <input id="key" type="password" autocomplete="off" required>
    <button type="submit">Pakai key ini</button>
    <p>Key hanya disimpan sampai jendela ini ditutup.</p>`
  form.onsubmit = (e) => {
    e.preventDefault()
    const key = form.querySelector('#key').value.trim()
    if (!key) return
    form.remove()
    selesai(key)
  }
  document.body.prepend(form)
})

async function siapkan() {
  await muatSkrip()
  const apiKey = sessionStorage.getItem(KUNCI_SESI) ?? await mintaKey()
  sessionStorage.setItem(KUNCI_SESI, apiKey)
  const agen = new window.PageAgent({
    model: MODEL,
    baseURL: BASE_URL,
    apiKey,
    language: 'en-US', // hanya bahasa panelnya; pilihannya cuma Inggris atau Mandarin
    instructions: { system: INSTRUKSI },
    // Dipanggil tiap langkah, tepat sebelum isi halaman dikirim. Buka console (F12) untuk melihatnya.
    transformPageContent: (isi) => {
      console.log('Dikirim ke LLM:\n' + pastikanTanpaKey(isi, apiKey))
      return isi
    },
  })
  agen.panel.show()
  return agen
}

export function pasangPageAgent() {
  let agen = null
  let galat = 'Isi API key Gemini dulu di jendela toko.'
  siapkan().then((a) => { agen = a }, (err) => {
    galat = err.message
    const p = document.createElement('p')
    p.className = 'galat'
    p.textContent = err.message
    document.body.prepend(p)
  })
  return async (teks) => {
    if (!agen) throw new Error(galat)
    if (agen.status === 'running') throw new Error('Page Agent masih mengerjakan perintah sebelumnya. Hentikan dulu dari panelnya.')
    return laporanPageAgent(await agen.execute(teks))
  }
}
