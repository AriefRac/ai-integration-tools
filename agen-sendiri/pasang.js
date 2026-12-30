// Memasang agen buatan sendiri. Semua yang khusus demo ini ada di sini, bukan di folder agen/.
import { mulaiAgen } from '../agen/agen.js'
import { INSTRUKSI } from '../bersama/tugas.js'

const URL_LLM = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
const MODEL = 'gemini-3.5-flash-lite' // sama dengan Page Agent, supaya bisa dibandingkan
const KUNCI_SESI = 'gemini-key'

async function ambilKey(mintaKey) {
  const key = sessionStorage.getItem(KUNCI_SESI) ?? await mintaKey()
  sessionStorage.setItem(KUNCI_SESI, key)
  return key
}

export function pasangAgenSendiri() {
  return mulaiAgen({ url: URL_LLM, model: MODEL, instruksi: INSTRUKSI, ambilKey }).jalankan
}
