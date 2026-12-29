// Memasang Rover. Skripnya sendiri dimuat oleh potongan kode dari Workspace di index.html;
// di sini kita hanya meneruskan perintah dari papan uji.
export function pasangRover() {
  return async (teks) => {
    const { rover } = globalThis
    // Potongan kode Rover bisa membuat antrean `rover` lebih dulu. Metodenya baru ada setelah skrip aslinya jalan.
    if (typeof rover?.newTask !== 'function') throw new Error('Rover belum dipasang atau menolak domain ini.')
    rover.open()
    rover.newTask() // percakapan kosong, supaya percobaan sebelumnya tidak terbawa
    rover.send(teks)
    // Nama event "tugas selesai" tidak ada di dokumentasi Rover, jadi pengguna yang melihat kapan ia berhenti.
    return { status: 'selesai', pesan: '', langkah: null, token: null }
  }
}
