// Filter & urut per kolom (gaya Excel / Apotek Digital) untuk tabel halamanCrud (cfg.saringKolom = true).
// Kolom bisa memberi k.saring = { jenis: 'teks'|'pilih'|'angka'|'stok'|'ed', f: 'kolom_db', urut, opsi, cepat: [[label, nilai]], kosongF, view: true } atau false.
import { ambilRef } from './inti.js?v=1.43.0';
import { esc } from './ui.js?v=1.43.0';

const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const tambahHari = (t, n) => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const bersih = v => String(v).replace(/[,()%*]/g, ' ').trim();
const ada = v => v !== undefined && v !== null && v !== '';

export function infoSaring(k) {
  if (k.saring === false) return null;
  const b = k.saring || {};
  const jenis = b.jenis || (['pilih', 'ref'].includes(k.tipe) ? 'pilih' : ['angka', 'uang', 'persen'].includes(k.tipe) ? 'angka' : ['bool', 'jam'].includes(k.tipe) ? null : k.tipe === 'tanggal' ? 'ed' : 'teks');
  const f = b.f || k.f;
  if (!jenis || (f.startsWith('_') && !b.f)) return null;
  return { ...b, jenis, f, urut: b.urut || f };
}

export function saringAktif(s) {
  if (!s) return false;
  return !!(s.teks || s.nilai?.length || s.kosong || ada(s.min) || ada(s.max) || s.status?.length || s.ed || s.dari || s.sampai);
}

export function terapkanSaring(q, kolom, kol, adaView = true) {
  for (const [i, s] of Object.entries(kol)) {
    const inf = infoSaring(kolom[i]); if (!inf || !saringAktif(s) || (inf.view && !adaView)) continue;
    const f = inf.f;
    if (inf.jenis === 'teks' && bersih(s.teks || '')) q = q.ilike(f, `%${bersih(s.teks)}%`);
    if (inf.jenis === 'pilih') {
      const v = (s.nilai || []).map(x => bersih(x)).filter(Boolean);
      if (s.kosong && v.length) q = q.or(`${f}.is.null,${f}.in.(${v.join(',')})`);
      else if (s.kosong) q = q.is(f, null);
      else if (v.length) q = q.in(f, v);
    }
    if (['angka', 'stok'].includes(inf.jenis)) {
      if (ada(s.min)) q = q.gte(f, Number(s.min));
      if (ada(s.max)) q = q.lte(f, Number(s.max));
      if (s.kosong && inf.kosongF) q = q.is(inf.kosongF, null);
      if (s.status?.length) q = q.in('status_stok', s.status);
    }
    if (inf.jenis === 'ed') {
      if (s.ed === 'lewat') q = q.lt(f, hariIni());
      if (s.ed === '90') q = q.gte(f, hariIni()).lte(f, tambahHari(hariIni(), 90));
      if (s.dari) q = q.gte(f, s.dari);
      if (s.sampai) q = q.lte(f, s.sampai);
    }
  }
  return q;
}

const STATUS_STOK = [['habis', 'Habis (0 / minus)'], ['tipis', 'Tipis (≤ stok minimum)'], ['ada', 'Ada / aman']];

async function opsiPilih(k, inf) {
  if (inf.opsi) return inf.opsi;
  if (k.tipe === 'pilih') return k.opsi;
  if (k.tipe === 'ref') return (await ambilRef(k.ref, `id,${k.refLabel || 'nama'}`, k.refLabel || 'nama')).map(o => [o.id, o[k.refLabel || 'nama']]);
  return [];
}

// Pasang tombol corong di judul kolom + popup. ubah() dipanggil setelah filter/urut berubah.
export function pasangSaring(el, kolom, st, ubah) {
  let popup = null;
  window.addEventListener('hashchange', () => tutup(), { once: true });
  const tutup = () => { popup?.remove(); popup = null; document.removeEventListener('mousedown', luar, true); };
  const luar = e => { if (popup && !popup.contains(e.target) && !e.target.closest('[data-saring]')) tutup(); };

  const tandai = () => {
    el.querySelectorAll('[data-saring]').forEach(b => {
      const i = b.dataset.saring, u = st.urut?.i === i;
      b.classList.toggle('aktif', saringAktif(st.kol[i]) || u);
      b.querySelector('.corong').textContent = u ? (st.urut.naik ? '▲' : '▼') : '▾';
    });
    const n = Object.entries(st.kol).filter(([, s]) => saringAktif(s)).length;
    const bar = el.querySelector('[data-bar-saring]');
    if (!bar) return;
    const nama = Object.entries(st.kol).filter(([, s]) => saringAktif(s)).map(([i]) => kolom[i].label);
    bar.classList.toggle('sembunyi', !n && !st.urut);
    bar.innerHTML = `<span>🔎 ${n ? `Filter aktif: <b>${nama.map(esc).join(', ')}</b>` : ''}${st.urut ? `${n ? ' · ' : ''}Urut: <b>${esc(kolom[st.urut.i].label)} ${st.urut.naik ? '▲' : '▼'}</b>` : ''}</span><button type="button" class="tombol kecil kedua" data-hapus-saring>Hapus semua filter</button>`;
  };

  el.addEventListener('click', async e => {
    if (e.target.closest('[data-hapus-saring]')) { st.kol = {}; st.urut = null; tutup(); tandai(); ubah(); return; }
    const b = e.target.closest('[data-saring]'); if (!b) return;
    e.preventDefault();
    const i = b.dataset.saring, k = kolom[i], inf = infoSaring(k);
    if (popup?.dataset.i === i) return tutup();
    tutup();
    if (inf.view && st.tanpaView) return;
    const s = st.kol[i] || {};
    const angkaHtml = (lbl = '') => `<div class="ps-dua"><label>Min${lbl}<input class="input" type="number" step="any" data-min value="${s.min ?? ''}"></label><label>Maks${lbl}<input class="input" type="number" step="any" data-max value="${s.max ?? ''}"></label></div>`;
    let isi = '';
    if (inf.jenis === 'teks') isi = `<label>Berisi teks<input class="input" data-teks value="${esc(s.teks || '')}" placeholder="ketik sebagian…"></label>`;
    if (inf.jenis === 'pilih') {
      const op = await opsiPilih(k, inf);
      isi = `${op.length > 8 ? '<input class="input" data-cari-opsi placeholder="Cari pilihan…">' : ''}
        <div class="ps-cepat"><a href="#" data-semua>Pilih semua</a> · <a href="#" data-kosongkan>Kosongkan</a></div>
        <div class="ps-daftar">${op.map(([v, l]) => `<label class="cek"><input type="checkbox" value="${esc(String(v))}" ${(s.nilai || []).map(String).includes(String(v)) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}
        ${k.tipe === 'ref' ? `<label class="cek"><input type="checkbox" data-kosong ${s.kosong ? 'checked' : ''}> <i>(Kosong)</i></label>` : ''}</div>`;
    }
    if (inf.jenis === 'angka') isi = `${inf.cepat ? `<div class="ps-chip">${inf.cepat.map(([l], j) => `<button type="button" class="chip" data-cepat="${j}">${esc(l)}</button>`).join('')}</div>` : ''}${angkaHtml()}
      ${inf.kosongF ? `<label class="cek"><input type="checkbox" data-kosong ${s.kosong ? 'checked' : ''}> ${esc(inf.labelKosong || '(Kosong)')}</label>` : ''}`;
    if (inf.jenis === 'stok') isi = `<div class="ps-daftar">${STATUS_STOK.map(([v, l]) => `<label class="cek"><input type="checkbox" data-status value="${v}" ${(s.status || []).includes(v) ? 'checked' : ''}> ${l}</label>`).join('')}</div>${angkaHtml()}`;
    if (inf.jenis === 'ed') isi = `${inf.tanpaEd ? '' : `<div class="ps-daftar">${[['', 'Semua'], ['lewat', 'Sudah kedaluwarsa'], ['90', 'Kedaluwarsa ≤ 90 hari']].map(([v, l]) => `<label class="cek"><input type="radio" name="ps-ed" value="${v}" ${(s.ed || '') === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>`}
      <div class="ps-dua"><label>Dari<input class="input" type="date" data-dari value="${s.dari || ''}"></label><label>Sampai<input class="input" type="date" data-sampai value="${s.sampai || ''}"></label></div>`;
    const teksUrut = ['teks', 'pilih'].includes(inf.jenis) ? ['A → Z', 'Z → A'] : inf.jenis === 'ed' ? (inf.tanpaEd ? ['Terlama', 'Terbaru'] : ['Terdekat', 'Terjauh']) : ['Kecil → besar', 'Besar → kecil'];
    popup = document.createElement('div');
    popup.className = 'popup-saring'; popup.dataset.i = i;
    popup.innerHTML = `<b>${esc(k.label)}</b>
      <div class="ps-urut"><button type="button" class="tombol kecil ${st.urut?.i === i && st.urut.naik ? '' : 'kedua'}" data-urut="1">▲ ${teksUrut[0]}</button><button type="button" class="tombol kecil ${st.urut?.i === i && !st.urut.naik ? '' : 'kedua'}" data-urut="0">▼ ${teksUrut[1]}</button></div>
      <div class="ps-isi">${isi}</div>
      <div class="ps-aksi"><button type="button" class="tombol kecil kedua" data-reset>Hapus filter</button><button type="button" class="tombol kecil" data-terap>Terapkan</button></div>`;
    document.body.append(popup);
    const r = b.getBoundingClientRect();
    popup.style.top = Math.min(r.bottom + 6, innerHeight - popup.offsetHeight - 8) + 'px';
    popup.style.left = Math.max(8, Math.min(r.left, innerWidth - popup.offsetWidth - 8)) + 'px';
    document.addEventListener('mousedown', luar, true);
    if (!matchMedia('(pointer: coarse)').matches) popup.querySelector('input:not([type=checkbox]):not([type=radio])')?.focus(); // di HP jangan munculkan keyboard otomatis

    const baca = () => {
      const p = popup, n = {};
      const v = sel => p.querySelector(sel)?.value;
      if (inf.jenis === 'teks') n.teks = v('[data-teks]').trim();
      if (inf.jenis === 'pilih') { n.nilai = [...p.querySelectorAll('.ps-daftar input[type=checkbox]:not([data-kosong]):checked')].map(x => x.value); n.kosong = !!p.querySelector('[data-kosong]')?.checked; }
      if (['angka', 'stok'].includes(inf.jenis)) { n.min = v('[data-min]'); n.max = v('[data-max]'); n.kosong = !!p.querySelector('[data-kosong]')?.checked; }
      if (inf.jenis === 'stok') n.status = [...p.querySelectorAll('[data-status]:checked')].map(x => x.value);
      if (inf.jenis === 'ed') { n.ed = p.querySelector('[name=ps-ed]:checked')?.value || ''; n.dari = v('[data-dari]'); n.sampai = v('[data-sampai]'); }
      return n;
    };
    const terap = () => { st.kol[i] = baca(); if (!saringAktif(st.kol[i])) delete st.kol[i]; tutup(); tandai(); ubah(); };
    popup.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); terap(); } if (ev.key === 'Escape') tutup(); });
    popup.addEventListener('input', ev => { if (ev.target.matches('[data-cari-opsi]')) { const q = ev.target.value.toLowerCase(); popup.querySelectorAll('.ps-daftar label').forEach(l => l.classList.toggle('sembunyi', !l.textContent.toLowerCase().includes(q))); } });
    popup.addEventListener('click', ev => {
      const t = ev.target;
      if (t.closest('[data-semua]') || t.closest('[data-kosongkan]')) { ev.preventDefault(); const on = !!t.closest('[data-semua]'); popup.querySelectorAll('.ps-daftar label:not(.sembunyi) input[type=checkbox]').forEach(x => x.checked = on); }
      const c = t.closest('[data-cepat]');
      if (c) { st.kol[i] = { ...inf.cepat[c.dataset.cepat][1] }; tutup(); tandai(); ubah(); }
      const u = t.closest('[data-urut]');
      if (u) { const naik = u.dataset.urut === '1'; st.urut = st.urut?.i === i && st.urut.naik === naik ? null : { i, f: inf.urut, naik }; st.kol[i] = baca(); if (!saringAktif(st.kol[i])) delete st.kol[i]; tutup(); tandai(); ubah(); }
      if (t.closest('[data-reset]')) { delete st.kol[i]; if (st.urut?.i === i) st.urut = null; tutup(); tandai(); ubah(); }
      if (t.closest('[data-terap]')) terap();
    });
  });
  tandai();
  return { tandai };
}

