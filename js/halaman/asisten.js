// Pelayanan Apotek → Asisten Apoteker AI (khusus tim, wajib login). Memanggil Edge Function "tanya-tim".
import { rute, sb } from '../inti.js?v=1.38.0';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js?v=1.38.0';
import { esc, toast, judulHalaman } from '../ui.js?v=1.38.0';

const CONTOH = ['Interaksi simvastatin dengan klaritromisin?', 'Dosis parasetamol sirup untuk anak 15 kg?', 'Padanan generik untuk merek yang zat aktifnya amlodipin, mana yang stoknya ada?',
  'ED terdekat stok amoksisilin 500?', 'Cara retur penjualan di aplikasi?', 'Cara menerima mutasi dari outlet lain?'];
const riwayat = [];   // bertahan selama aplikasi terbuka

// Teks jawaban -> HTML sederhana: **tebal**, baris "- " jadi daftar
function format(t) {
  const baris = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n');
  let h = '', daftar = false;
  for (const b of baris) {
    const m = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(b);
    if (m) { if (!daftar) { h += '<ul style="margin:4px 0 4px 18px;padding:0">'; daftar = true; } h += `<li>${m[1]}</li>`; continue; }
    if (daftar) { h += '</ul>'; daftar = false; }
    h += b.trim() ? `<p style="margin:4px 0">${b}</p>` : '';
  }
  return h + (daftar ? '</ul>' : '');
}

rute('pelayanan/ai', async el => {
  el.innerHTML = judulHalaman('Asisten Apoteker AI', 'Pelayanan Apotek / Asisten Apoteker AI') +
    `<div class="kartu" style="display:flex;flex-direction:column;height:calc(100vh - 190px);min-height:420px;padding:0;overflow:hidden">
      <p class="pesan" style="margin:0;border-radius:0">Bantuan informasi obat, stok apotek, dan cara memakai aplikasi. <b>Keputusan klinis tetap di Apoteker</b>; untuk kasus berisiko cek ulang ke referensi resmi. Jangan menulis data pribadi pasien. <span data-sisa></span></p>
      <div data-isi style="flex:1;overflow-y:auto;overflow-x:hidden;padding:14px;display:flex;flex-direction:column;gap:10px"></div>
      <form data-f style="display:flex;gap:8px;padding:10px;border-top:1px solid var(--garis,#e5e7eb)" onsubmit="return false">
        <textarea class="input" name="q" rows="2" maxlength="1500" placeholder="Tulis pertanyaan… (Enter kirim, Shift+Enter baris baru)" style="flex:1;resize:none"></textarea>
        <button class="tombol" data-kirim>Kirim</button></form></div>`;
  const isi = el.querySelector('[data-isi]'), f = el.querySelector('[data-f]'), tombol = el.querySelector('[data-kirim]');
  const gelembung = (html, saya) => { const d = document.createElement('div'); d.style.cssText = `max-width:85%;padding:10px 12px;border-radius:12px;line-height:1.5;${saya ? 'align-self:flex-end;background:var(--teal,#16ada6);color:#fff;white-space:pre-line' : 'align-self:flex-start;background:var(--latar-2,#f1f5f9)'}`; d.innerHTML = html; isi.append(d); d.scrollIntoView({ block: 'end' }); return d; };
  const awal = () => {
    isi.innerHTML = '';
    if (!riwayat.length) {
      gelembung('Halo! Saya bisa bantu soal obat, stok apotek, dan cara memakai aplikasi. Contoh pertanyaan:', false);
      const c = document.createElement('div'); c.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
      c.innerHTML = CONTOH.map((x, i) => `<button class="tombol kedua kecil" data-contoh="${i}" style="white-space:normal;text-align:left;height:auto;max-width:100%">${esc(x)}</button>`).join(''); isi.append(c);
    } else for (const r of riwayat) gelembung(r.peran === 'user' ? esc(r.teks) : format(r.teks), r.peran === 'user');
  };
  awal();
  sb.rpc('ai_tim_status').then(({ data }) => { const s = el.querySelector('[data-sisa]'); if (data && s) s.textContent = data.aktif ? `Sisa pertanyaan Anda hari ini: ${data.sisa_hari_ini}.` : 'Asisten sedang dimatikan.'; });

  async function kirim(q) {
    q = q.trim(); if (q.length < 2) return;
    f.q.value = ''; tombol.disabled = true; f.q.disabled = true;
    gelembung(esc(q), true);
    const tunggu = gelembung('<i>Sedang mencari jawaban…</i>', false);
    try {
      const { data: s } = await sb.auth.getSession();
      const r = await fetch(`${SUPABASE_URL}/functions/v1/tanya-tim`, { method: 'POST',
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + (s?.session?.access_token || ''), 'Content-Type': 'application/json' },
        body: JSON.stringify({ pesan: q, riwayat: riwayat.slice(-8) }) });
      const j = await r.json().catch(() => ({}));
      tunggu.remove();
      const jawab = j.jawaban || j.galat || 'Asisten sedang bermasalah. Coba lagi nanti.';
      gelembung(format(jawab), false);
      if (j.jawaban && !j.berhenti) riwayat.push({ peran: 'user', teks: q }, { peran: 'assistant', teks: jawab });
    } catch { tunggu.remove(); toast('Gagal terhubung. Periksa internet.', 'galat'); }
    tombol.disabled = false; f.q.disabled = false; f.q.focus();
  }
  tombol.onclick = () => kirim(f.q.value);
  f.q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); kirim(f.q.value); } });
  isi.addEventListener('click', e => { const b = e.target.closest('[data-contoh]'); if (b) kirim(CONTOH[b.dataset.contoh]); });
  return 'Asisten Apoteker AI';
});
