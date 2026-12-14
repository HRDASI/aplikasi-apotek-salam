// Bantuan laporan: periode, tabel + unduh + cetak, grafik satu warna dengan tooltip.
import { sb, S, bisa, ambilRef } from './inti.js?v=1.42.2';
import { ikon } from './menu.js?v=1.42.2';
import { esc, angka, rupiah, tanggal, toast, pesanGalat, judulHalaman, unduhCSV } from './ui.js?v=1.42.2';
import { cetakKertasBiasa } from './cetak.js?v=1.42.2';
import { grafikSeri, PALET } from './grafik.js?v=1.42.2';
import { infoSaring, saringAktif, pasangSaring } from './saring-kolom.js?v=1.42.2';

export const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const geserHari = (t, n) => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const awalBulan = (t = hariIni()) => t.slice(0, 8) + '01';
const bulanLalu = () => { const akhir = geserHari(awalBulan(), -1); return [awalBulan(akhir), akhir]; };
export const PERIODE = { hari: ['Hari ini', () => [hariIni(), hariIni()]], '7': ['7 hari', () => [geserHari(hariIni(), -6), hariIni()]], bulan: ['Bulan ini', () => [awalBulan(), hariIni()]],
  lalu: ['Bulan lalu', bulanLalu], '90': ['90 hari', () => [geserHari(hariIni(), -89), hariIni()]], tahun: ['Tahun ini', () => [hariIni().slice(0, 4) + '-01-01', hariIni()]] };

export async function rpc(nama, p) { const { data, error } = await sb.rpc(nama, p); if (error) throw error; return data; }

// Bar periode + outlet. Mengembalikan { html, pasang(el, ubah), nilai() }
export async function barPeriode(bawaan = 'bulan', denganTanggal = true) {
  const outlet = bisa('outlet.daftar') ? await ambilRef('outlet') : [];
  const st = { p: bawaan, rentang: PERIODE[bawaan][1](), outlet: null };
  return {
    html: `<div class="alat-tabel" data-bar>${denganTanggal ? `<select class="input" style="width:auto" data-per>${Object.entries(PERIODE).map(([k, v]) => `<option value="${k}" ${k === bawaan ? 'selected' : ''}>${v[0]}</option>`).join('')}<option value="atur">Atur tanggal</option></select>
      <input type="date" class="input" style="width:auto" data-dari value="${st.rentang[0]}" aria-label="Dari tanggal"><input type="date" class="input" style="width:auto" data-sampai value="${st.rentang[1]}" aria-label="Sampai tanggal">` : ''}
      ${outlet.length > 1 ? `<select class="input" style="width:auto" data-outlet>${outlet.map(o => `<option value="${o.id}" ${o.id === S.pengguna.outlet_id ? 'selected' : ''}>${esc(o.nama)}</option>`).join('')}<option value="-1">Semua outlet</option></select>` : ''}</div>`,
    pasang(el, ubah) {
      const q = s => el.querySelector(s);
      if (q('[data-per]')) {
        q('[data-per]').onchange = e => { if (e.target.value === 'atur') return; st.rentang = PERIODE[e.target.value][1](); q('[data-dari]').value = st.rentang[0]; q('[data-sampai]').value = st.rentang[1]; ubah(); };
        q('[data-dari]').onchange = q('[data-sampai]').onchange = () => {
          const a = q('[data-dari]').value, b = q('[data-sampai]').value;
          if (!a || !b) return; if (a > b) return toast('Tanggal awal melewati tanggal akhir', 'galat');
          st.rentang = [a, b]; q('[data-per]').value = 'atur'; ubah();
        };
      }
      if (q('[data-outlet]')) q('[data-outlet]').onchange = e => { st.outlet = Number(e.target.value); ubah(); };
    },
    nilai: () => ({ p_dari: st.rentang[0], p_sampai: st.rentang[1], p_outlet: st.outlet }),
    teks: () => st.rentang[0] === st.rentang[1] ? tanggal(st.rentang[0]) : `${tanggal(st.rentang[0])} s.d. ${tanggal(st.rentang[1])}`,
  };
}

// kolom: { l, n(r), t: 'uang'|'angka'|'persen'|'tgl'|undefined, jml: true, h(r) html }
const tampil = (k, r) => { if (k.h) return k.h(r); const v = k.n(r); if (v === null || v === undefined || v === '') return ''; return k.t === 'uang' ? rupiah(v) : k.t === 'angka' ? angka(v) : k.t === 'persen' ? angka(v) + '%' : k.t === 'tgl' ? tanggal(v) : esc(v); };
const kanan = k => ['uang', 'angka', 'persen'].includes(k.t) ? 'angka' : '';
export function tabelHtml(kolom, baris, { maks = 500, kosong = 'Tidak ada data pada periode ini.', saring = null } = {}) {
  const total = kolom.some(k => k.jml) && baris.length ? `<tr style="font-weight:800;background:var(--latar)">${kolom.map((k, i) => `<td data-label="${esc(k.l)}" class="${kanan(k)}">${i === 0 ? 'Total' : k.jml ? (k.t === 'uang' ? rupiah : angka)(baris.reduce((a, r) => a + Number(k.n(r) || 0), 0)) : ''}</td>`).join('')}</tr>` : '';
  return `<div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr>${kolom.map((k, i) => `<th class="${kanan(k)}">${saring && infoSaring(saring[i] || {}) ? `<button type="button" class="th-saring" data-saring="${i}" title="Filter & urutkan ${esc(k.l)}">${esc(k.l)}<span class="corong">▾</span></button>` : k.th || esc(k.l)}</th>`).join('')}</tr></thead><tbody>${baris.length
    ? baris.slice(0, maks).map(r => `<tr>${kolom.map(k => `<td data-label="${esc(k.l)}" class="${kanan(k)}">${tampil(k, r)}</td>`).join('')}</tr>`).join('') + total : `<tr><td class="kosong" colspan="99">${kosong}</td></tr>`}</tbody></table></div>
    ${baris.length > maks ? `<p style="color:var(--teks-2)">Ditampilkan ${maks} dari ${angka(baris.length)} baris. Unduh untuk semua data.</p>` : ''}`;
}
export function unduhTabel(nama, kolom, baris) { unduhCSV(nama, kolom.filter(k => k.l).map(k => ({ label: k.l, nilai: k.n, t: k.t, jml: k.jml })), baris); }
export const CSS_A4 = `body{font:11px Arial;color:#000}h2,h3{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border-bottom:1px solid #bbb;padding:3px 5px;text-align:left}.angka{text-align:right}.ikon-aksi,button,svg{display:none}thead{display:table-header-group}`;
export function cetakHtml(judul, sub, html) { cetakKertasBiasa(`<h2>${esc(S.outlet?.nama || 'Apotek Salam')}</h2><h3>${esc(judul)}</h3><div>${esc(sub)}</div>${html}`, CSS_A4, judul, 'A4'); }

// ---------- Filter & urut per kolom untuk tabel laporan (data sudah di browser) ----------
const kosongNilai = x => x === null || x === undefined || x === '';
const ANGKA_T = ['uang', 'angka', 'persen'];
// kolom laporan -> kolom gaya saring-kolom.js. k.saring === false: kolom tanpa filter (mis. tombol/centang)
export function kolomSaring(kol, data) {
  return kol.map((k, i) => {
    if (!k.l || !k.n || k.saring === false) return { label: k.l || '', f: '_x', saring: false };
    if (ANGKA_T.includes(k.t)) return { label: k.l, f: 'k' + i, tipe: 'angka' };
    if (k.t === 'tgl') return { label: k.l, f: 'k' + i, tipe: 'tanggal', saring: { jenis: 'ed', tanpaEd: !/\bED\b|kedaluwarsa/i.test(k.l) } };
    const nilai = [...new Set(data.map(r => k.n(r)).filter(v => !kosongNilai(v)).map(String))];
    if (nilai.length && nilai.length <= 40 && nilai.length < Math.max(data.length, 2)) return { label: k.l, f: 'k' + i, tipe: 'teks', saring: { jenis: 'pilih', opsi: nilai.sort((x, y) => x.localeCompare(y, 'id', { numeric: true })).map(v => [v, v]) } };
    return { label: k.l, f: 'k' + i, tipe: 'teks' };
  });
}
export function saringLokal(data, kol, ks, st, cari = '') {
  let d = data;
  const c = cari.trim().toLowerCase();
  if (c) d = d.filter(r => kol.some(k => k.n && k.saring !== false && String(k.n(r) ?? '').toLowerCase().includes(c)));
  for (const [i, s] of Object.entries(st.kol)) {
    const k = kol[i], inf = ks[i] && infoSaring(ks[i]);
    if (!k || !inf || !saringAktif(s)) continue;
    const v = r => k.n(r);
    if (inf.jenis === 'teks' && s.teks) { const q = s.teks.toLowerCase(); d = d.filter(r => String(v(r) ?? '').toLowerCase().includes(q)); }
    if (inf.jenis === 'pilih' && (s.nilai?.length || s.kosong)) { const set = new Set((s.nilai || []).map(String)); d = d.filter(r => { const x = v(r); return kosongNilai(x) ? !!s.kosong : set.has(String(x)); }); }
    if (inf.jenis === 'angka') {
      if (!kosongNilai(s.min)) d = d.filter(r => !kosongNilai(v(r)) && Number(v(r)) >= Number(s.min));
      if (!kosongNilai(s.max)) d = d.filter(r => !kosongNilai(v(r)) && Number(v(r)) <= Number(s.max));
    }
    if (inf.jenis === 'ed') {
      const t = r => String(v(r) || '').slice(0, 10), h = hariIni();
      if (s.ed === 'lewat') d = d.filter(r => t(r) && t(r) < h);
      if (s.ed === '90') d = d.filter(r => t(r) && t(r) >= h && t(r) <= geserHari(h, 90));
      if (s.dari) d = d.filter(r => t(r) && t(r) >= s.dari);
      if (s.sampai) d = d.filter(r => t(r) && t(r) <= s.sampai);
    }
  }
  const k = st.urut && kol[st.urut.i];
  if (k?.n) {
    const ang = ANGKA_T.includes(k.t);
    d = [...d].sort((a, b) => {
      const x = k.n(a), y = k.n(b);
      if (kosongNilai(x) || kosongNilai(y)) return kosongNilai(x) === kosongNilai(y) ? 0 : kosongNilai(x) ? 1 : -1;
      const r = ang ? Number(x) - Number(y) : String(x).localeCompare(String(y), 'id', { numeric: true });
      return st.urut.naik ? r : -r;
    });
  }
  return d;
}

// Halaman laporan dengan beberapa tab. Tiap kolom bisa difilter & diurutkan (ketuk judul kolom; di HP lewat tombol Filter).
// Tab boleh punya: alat(ctx) -> html tombol tambahan, klik(e, ctx) untuk tombol di tabel/alat.
export function halamanLaporan({ judul, remah, periode = 'bulan', tab }) {
  return async (el, [awal] = []) => {
    const bp = await barPeriode(periode); let kini = tab.find(t => t.k === awal) || tab[0], data = [], kol = [], tampil = [], ke = 0, cari = '';
    const st = { kol: {}, urut: null }, ks = [];
    el.innerHTML = judulHalaman(judul, remah, `<button class="tombol kedua" data-unduh>${ikon('unduh')} Unduh</button><button class="tombol kedua" data-cetak>Cetak</button>`) +
      `<div class="kartu">${bp.html}<div class="alat-tabel">${tab.length > 1 ? `<select class="input" style="width:auto" data-tab>${tab.map(t => `<option value="${t.k}" ${t === kini ? 'selected' : ''}>${esc(t.l)}</option>`).join('')}</select>` : ''}<span style="color:var(--teks-2)" data-ket></span></div><div data-grafik></div>
      <div class="alat-tabel lap-saring"><input class="input" type="search" data-cari-lap placeholder="Cari di tabel…" aria-label="Cari di tabel"><span class="saring-hp" data-saring-hp></span><span class="lap-jumlah" data-jumlah></span><span data-alat-tab></span></div>
      <div class="bar-saring sembunyi" data-bar-saring></div><div data-isi></div></div>`;
    const q = s => el.querySelector(s);
    const ctx = { el, get data() { return data; }, get tampil() { return tampil; }, muat: () => muat(), gambar: () => gambar() };
    const gambar = () => {
      tampil = saringLokal(data, kol, ks, st, cari);
      q('[data-isi]').innerHTML = tabelHtml(kol, tampil, { saring: ks, kosong: data.length ? 'Tidak ada data yang cocok dengan filter.' : undefined });
      q('[data-jumlah]').textContent = data.length ? (tampil.length === data.length ? `${angka(data.length)} baris` : `${angka(tampil.length)} dari ${angka(data.length)} baris`) : '';
      q('[data-saring-hp]').innerHTML = ks.map((k, i) => infoSaring(k) ? `<button type="button" class="chip th-saring" data-saring="${i}">${esc(k.label)}<span class="corong">▾</span></button>` : '').join('');
      q('[data-alat-tab]').innerHTML = kini.alat ? kini.alat(ctx) : '';
      saring.tandai();
      kini.setelah?.(ctx);
    };
    const muat = async (gantiTab = false) => {
      const ini = ++ke, isi = q('[data-isi]'); isi.innerHTML = '<div class="kerangka-muat"><i></i><i></i><i></i><i></i></div>'; q('[data-grafik]').innerHTML = '';
      if (gantiTab) { st.kol = {}; st.urut = null; }
      try {
        const d = await kini.muat(bp.nilai()); if (ini !== ke) return;
        data = d; kol = typeof kini.kolom === 'function' ? kini.kolom(d) : kini.kolom;
        ks.splice(0, ks.length, ...kolomSaring(kol, data));
        for (const i of Object.keys(st.kol)) if (!infoSaring(ks[i] || {})) delete st.kol[i];
        if (st.urut && !infoSaring(ks[st.urut.i] || {})) st.urut = null;
        q('[data-ket]').textContent = kini.ket || '';
        gambar();
        if (kini.grafik && data.length) kini.grafik(q('[data-grafik]'), data);
      } catch (e) { if (ini === ke) isi.innerHTML = `<p class="pesan galat">${esc(pesanGalat(e))}</p>`; }
    };
    const saring = pasangSaring(el, ks, st, () => gambar());
    bp.pasang(el, () => muat());
    if (tab.length > 1) q('[data-tab]').onchange = e => { kini = tab.find(t => t.k === e.target.value); muat(true); };
    let tunda; q('[data-cari-lap]').oninput = e => { clearTimeout(tunda); tunda = setTimeout(() => { cari = e.target.value; gambar(); }, 200); };
    el.addEventListener('click', e => kini.klik?.(e, ctx));
    el.addEventListener('change', e => kini.ubah?.(e, ctx));
    q('[data-unduh]').onclick = () => unduhTabel(`${judul}-${kini.k}`.toLowerCase().replace(/\W+/g, '-'), kol.filter(k => k.saring !== false || k.l), tampil);
    q('[data-cetak]').onclick = () => cetakHtml(`${judul}${tab.length > 1 ? ' - ' + kini.l : ''}`, bp.teks(), tabelHtml(kol.filter(k => !k.hanyaLayar), tampil, { maks: 5000 }));
    muat();
  };
}

// ---------- Grafik (berwarna; tabelnya selalu tersedia) ----------
export function grafikBatang(el, data, fmt = rupiah, maks = 10) {
  const d = data.slice(0, maks), m = Math.max(...d.map(x => Math.abs(x.nilai)), 1);
  el.innerHTML = d.length ? `<div class="batang-grafik">${d.map((x, i) => `<div class="brs" title="${esc(x.label)}: ${esc(fmt(x.nilai))}"><span class="nm">${esc(x.label)}</span><span class="jalur"><i style="width:${Math.max(0.5, Math.abs(x.nilai) / m * 100)}%;background:${x.nilai < 0 ? '#8a97a0' : PALET[i % 6]}"></i></span><b>${esc(fmt(x.nilai))}</b></div>`).join('')}</div>` : '<p class="kosong">Belum ada data.</p>';
}
export function grafikGaris(el, data, fmt = rupiah) {
  if (data.length < 2) { el.innerHTML = data.length ? `<p class="kosong">${esc(data[0].label)}: <b>${esc(fmt(data[0].nilai))}</b></p>` : '<p class="kosong">Belum ada data.</p>'; return; }
  grafikSeri(el, data.map(x => x.label), [{ nama: '', warna: '#16ada6', data: data.map(x => x.nilai) }], fmt);
}
// isi hari kosong agar garis tidak menyesatkan
export function isiHari(dari, sampai, data, f = 'netto') {
  const m = Object.fromEntries(data.map(r => [r.label, Number(r[f] || 0)])), h = [];
  for (let t = dari, n = 0; t <= sampai && n < 400; t = geserHari(t, 1), n++) h.push({ label: t.slice(8) + '/' + t.slice(5, 7), nilai: m[t] || 0 });
  return h;
}
