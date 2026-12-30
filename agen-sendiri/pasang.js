// Memasang agen buatan sendiri. Semua yang khusus demo ini ada di sini, bukan di folder agen/.
import { mulaiAgen } from '../agen/agen.js'
import { INSTRUKSI } from '../bersama/tugas.js'

// Papan uji selalu memakai gemini, yang modelnya sama dengan Page Agent, supaya bisa dibandingkan.
// Yang lain dipilih lewat alamat, misalnya /agen-sendiri/?llm=openrouter, untuk saat kuota Gemini habis.
const LLM = {
  gemini: {
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-3.5-flash-lite',
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'z-ai/glm-5.3:free', // daftar model gratis: https://openrouter.ai/collections/free-models
  },
}

export function pilihLlm(search) {
  const nama = new URLSearchParams(search).get('llm') ?? 'gemini'
  if (!Object.hasOwn(LLM, nama)) throw new Error(`LLM "${nama}" tidak dikenal. Pilihannya: ${Object.keys(LLM).join(', ')}.`)
  // Key disimpan per penyedia, supaya key Gemini tidak terkirim ke OpenRouter atau sebaliknya.
  return { ...LLM[nama], kunciSesi: `${nama}-key` }
}

export function pasangAgenSendiri() {
  const { url, model, kunciSesi } = pilihLlm(location.search)
  const ambilKey = async (mintaKey) => {
    const key = sessionStorage.getItem(kunciSesi) ?? await mintaKey()
    sessionStorage.setItem(kunciSesi, key)
    return key
  }
  return mulaiAgen({ url, model, instruksi: INSTRUKSI, ambilKey }).jalankan
}
