// Panel chat. Hidup di Shadow DOM supaya gaya halaman dan gaya panel tidak saling mengganggu.

const ISI = `
<style>
  :host { all: initial; position: fixed; right: 20px; bottom: 20px; z-index: 2147483647; font: 15px/1.5 system-ui, sans-serif; color: #1d2430; }
  * { box-sizing: border-box; font: inherit; color: inherit; }
  [hidden] { display: none !important; }
  button { cursor: pointer; border: 0; border-radius: 8px; padding: 9px 16px; background: #2b4c9b; color: #fff; font-weight: 600; }
  button:hover { background: #213c7d; }
  :focus-visible { outline: 3px solid #f0a92e; outline-offset: 2px; }
  #buka { border-radius: 24px; padding: 12px 22px; box-shadow: 0 4px 16px rgb(20 30 50 / .28); }
  #jendela { width: 360px; height: min(520px, calc(100vh - 40px)); display: flex; flex-direction: column; background: #fff; border: 1px solid #cfd6e2; border-radius: 12px; box-shadow: 0 10px 36px rgb(20 30 50 / .24); overflow: hidden; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 8px 16px; border-bottom: 1px solid #e1e6ee; }
  h2 { margin: 0; font-weight: 700; }
  #tutup { background: none; color: #4b5668; padding: 6px 10px; font-weight: 400; }
  #tutup:hover { background: #eef1f6; }
  #log { flex: 1; overflow-y: auto; margin: 0; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  #log p { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
  .pengguna { align-self: flex-end; max-width: 85%; padding: 8px 12px; border-radius: 10px; background: #e4eaf8; }
  .langkah { font-size: 13px; color: #56617a; padding-left: 12px; border-left: 2px solid #cfd6e2; }
  .galat { color: #a3271c; }
  form { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e1e6ee; }
  #form-key { flex-direction: column; }
  #form-key p { margin: 0; font-size: 13px; color: #56617a; }
  input { flex: 1; min-width: 0; padding: 9px 12px; border: 1px solid #8a95a8; border-radius: 8px; background: #fff; }
  input:disabled { background: #f1f3f7; }
  @media (max-width: 480px) {
    :host { right: 12px; bottom: 12px; }
    #jendela { width: calc(100vw - 24px); height: 60vh; }
  }
</style>
<button type="button" id="buka" aria-expanded="false">Chat</button>
<section id="jendela" role="dialog" aria-label="Asisten" hidden>
  <header><h2>Asisten</h2><button type="button" id="tutup" aria-label="Tutup panel">Tutup</button></header>
  <div id="log" role="log" aria-live="polite" tabindex="0"></div>
  <form id="form">
    <input id="perintah" type="text" autocomplete="off" aria-label="Perintah" placeholder="Tulis perintah">
    <button type="submit" id="kirim">Kirim</button>
  </form>
</section>`

const ISI_KEY = `
<label for="key">API key LLM</label>
<input id="key" type="password" autocomplete="off" required>
<button type="submit">Pakai key ini</button>
<p>Key hanya disimpan sampai tab ini ditutup.</p>`

export function buatPanel({ padaKirim, padaBerhenti }) {
  const inang = document.createElement('div')
  inang.setAttribute('data-agen-panel', '') // penanda supaya pembaca halaman melewati panel ini
  const akar = inang.attachShadow({ mode: 'open' })
  akar.innerHTML = ISI
  document.body.append(inang)

  const $ = (id) => akar.getElementById(id)
  let bekerja = false

  function buka() {
    $('jendela').hidden = false
    $('buka').hidden = true
  }
  function tutup() {
    $('jendela').hidden = true
    $('buka').hidden = false
    $('buka').focus()
  }
  // Teks bisa berasal dari LLM atau halaman, jadi selalu dipasang sebagai teks, bukan HTML.
  function tulis(jenis, teks) {
    const p = document.createElement('p')
    p.className = jenis
    p.textContent = teks
    $('log').append(p)
    $('log').scrollTop = $('log').scrollHeight
  }
  function sibuk(ya) {
    bekerja = ya
    $('perintah').disabled = ya
    $('kirim').textContent = ya ? 'Berhenti' : 'Kirim'
  }
  const mintaKey = () => new Promise((selesai) => {
    const form = document.createElement('form')
    form.id = 'form-key'
    form.innerHTML = ISI_KEY
    form.onsubmit = (e) => {
      e.preventDefault()
      const key = $('key').value.trim()
      if (!key) return
      form.remove()
      $('form').hidden = false
      selesai(key)
    }
    $('form').hidden = true
    $('jendela').append(form)
    buka()
  })

  $('buka').onclick = () => { buka(); (akar.getElementById('key') ?? $('perintah')).focus() }
  $('tutup').onclick = tutup
  $('jendela').onkeydown = (e) => { if (e.key === 'Escape') tutup() }
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (bekerja) return padaBerhenti()
    const teks = $('perintah').value.trim()
    if (!teks) return
    $('perintah').value = ''
    padaKirim(teks)
  }
  return { inang, buka, tulis, sibuk, mintaKey }
}
