// Penyimpanan bersama antara papan uji dan jendela toko.

export const kunci = (jenis, agen) => `${jenis}:${agen}`

export function baca(kunci, cadangan) {
  try {
    return JSON.parse(localStorage.getItem(kunci)) ?? cadangan
  } catch {
    return cadangan
  }
}

export const tulis = (kunci, nilai) => localStorage.setItem(kunci, JSON.stringify(nilai))
