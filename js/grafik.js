// Grafik berwarna tanpa pustaka luar: garis halus berlapis (beberapa seri), donat, kolom + garis, meter.
import { esc, angka, rupiah } from './ui.js?v=1.41.0';

export const PALET = ['#16ada6', '#f5a01a', '#4f9de0', '#7cb86a', '#e9789a', '#f2d06b', '#9b7fd1', '#8a97a0'];
export const WARNA = { teal: '#16ada6', oranye: '#f5a01a', biru: '#4f9de0', hijau: '#4caf6a', merah: '#e5484d', abu: '#8a97a0' };
export const ringkas = v => { const a = Math.abs(v), s = v < 0 ? '-' : ''; return s + (a >= 1e9 ? angka((a / 1e9).toFixed(1)) + ' M' : a >= 1e6 ? angka((a / 1e6).toFixed(1)) + ' jt' : a >= 1e3 ? angka(Math.round(a / 1e3)) + ' rb' : angka(Math.round(a * 10) / 10)); };
let nomor = 0;

function tip(wadah) { let t = wadah.querySelector('.tip-grafik'); if (!t) { t = document.createElement('div'); t.className = 'tip-grafik sembunyi'; wadah.style.position = 'relative'; wadah.append(t); } return t; }
const legenda = seri => (seri = seri.filter(s => s.nama)).length === 0 ? '' : `<div class="bd-legenda">${seri.map(s => `<span><i style="background:${s.warna}${s.putus ? ';border-radius:2px;height:3px;width:14px;vertical-align:3px' : ''}"></i>${esc(s.nama)}</span>`).join('')}</div>`;
// skala sumbu: batas atas dibulatkan supaya garis bantu mudah dibaca
function skala(nilai) {
  const v = nilai.filter(x => x !== null && x !== undefined && !Number.isNaN(x)), mx0 = Math.max(...v, 0), mn0 = Math.min(...v, 0);
  if (mx0 === 0 && mn0 === 0) return { mn: 0, mx: 1, garis: [0] };
  const r = (mx0 - mn0) || 1, langkah = 10 ** Math.floor(Math.log10(r / 3)), kel = [1, 2, 2.5, 5, 10].map(x => x * langkah).find(x => r / x <= 4) || langkah * 10;
  const mn = Math.floor(mn0 / kel) * kel, mx = Math.ceil(mx0 / kel) * kel || kel, garis = []; for (let g = mn; g <= mx + kel / 2; g += kel) garis.push(g);
  return { mn, mx, garis };
}
const halus = P => { let s = `M${P[0][0]},${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c; s += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`; } return s; };
const ukuran = el => el.clientWidth && el.clientWidth < 520 ? 360 : 680;
const labelX = (n, L) => { const maks = L < 400 ? 6 : 10, lompat = Math.max(1, Math.ceil(n / maks)); return i => i % lompat === 0 || i === n - 1 && (n - 1) % lompat > lompat / 2; };

// seri: [{ nama, warna, data: [angka|null], area = true, putus = false }]; batas: [{ nilai, nama, warna }] garis putus-putus mendatar
export function grafikSeri(el, label, seri, fmt = rupiah, { batas = [], tinggi = 210, sumbu = ringkas } = {}) {
  if (!label.length) { el.innerHTML = '<p class="kosong">Belum ada data.</p>'; return; }
  const L = ukuran(el), T = tinggi, kiri = 46, kanan = 12, bawah = 24, n = label.length, id = 'g' + (++nomor);
  const { mn, mx, garis } = skala([...seri.flatMap(s => s.data.map(Number)), ...batas.map(b => b.nilai)]);
  const X = i => n === 1 ? (kiri + L - kanan) / 2 : kiri + i * (L - kiri - kanan) / (n - 1), Y = v => 10 + (mx - v) / (mx - mn || 1) * (T - 10 - bawah), tampilX = labelX(n, L);
  const gambar = (s, k) => {
    const bagian = []; let kini = [];
    s.data.forEach((v, i) => { if (v === null || v === undefined) { if (kini.length) bagian.push(kini); kini = []; } else kini.push([X(i), Y(Number(v)), i]); }); if (kini.length) bagian.push(kini);
    return bagian.map(P => P.length === 1 ? `<circle cx="${P[0][0]}" cy="${P[0][1]}" r="3.5" fill="${s.warna}"/>` : `${s.area !== false && !s.putus ? `<path d="${halus(P)} L${P[P.length - 1][0]},${Y(Math.max(mn, 0))} L${P[0][0]},${Y(Math.max(mn, 0))} Z" fill="url(#${id}-${k})"/>` : ''}<path d="${halus(P)}" fill="none" stroke="${s.warna}" stroke-width="2.5" stroke-linecap="round" ${s.putus ? 'stroke-dasharray="6 5"' : ''}/>${n <= 16 && !s.putus ? P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${s.warna}" stroke-width="2"/>`).join('') : ''}`).join('');
  };
  el.innerHTML = legenda([...seri, ...batas.map(b => ({ nama: b.nama, warna: b.warna, putus: true }))]) + `<svg viewBox="0 0 ${L} ${T}" style="width:100%;height:auto;display:block;touch-action:pan-y" role="img" aria-label="Grafik ${esc(seri.map(s => s.nama).join(', '))}">
    <defs>${seri.map((s, k) => `<linearGradient id="${id}-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.warna}" stop-opacity=".28"/><stop offset="1" stop-color="${s.warna}" stop-opacity="0"/></linearGradient>`).join('')}</defs>
    ${garis.map(g => `<line x1="${kiri}" x2="${L - kanan}" y1="${Y(g)}" y2="${Y(g)}" stroke="#e3e9ee" stroke-dasharray="4 4"/><text x="${kiri - 6}" y="${Y(g) + 4}" text-anchor="end" font-size="10.5" fill="#7b8a94">${sumbu(g)}</text>`).join('')}
    ${label.map((t, i) => tampilX(i) ? `<text x="${X(i)}" y="${T - 6}" text-anchor="middle" font-size="10.5" fill="#7b8a94">${esc(t)}</text>` : '').join('')}
    ${batas.map(b => `<line x1="${kiri}" x2="${L - kanan}" y1="${Y(b.nilai)}" y2="${Y(b.nilai)}" stroke="${b.warna}" stroke-width="2" stroke-dasharray="7 5"/>`).join('')}
    ${seri.map(gambar).join('')}
    <line data-x y1="10" y2="${T - bawah}" stroke="#5b6b76" stroke-dasharray="3 3" visibility="hidden"/></svg>`;
  const svg = el.querySelector('svg'), gx = svg.querySelector('[data-x]'), t = tip(el);
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * L, i = n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((px - kiri) / ((L - kiri - kanan) / (n - 1)))));
    gx.setAttribute('x1', X(i)); gx.setAttribute('x2', X(i)); gx.setAttribute('visibility', 'visible');
    t.innerHTML = `<b>${esc(label[i])}</b>${seri.map(s => `<div><i style="background:${s.warna}"></i>${esc(s.nama)}: ${s.data[i] === null || s.data[i] === undefined ? '-' : esc(fmt(Number(s.data[i])))}</div>`).join('')}`;
    t.classList.remove('sembunyi'); t.style.left = Math.min(X(i) / L * b.width + 10, b.width - 190) + 'px'; t.style.top = '30px';
  };
  svg.onpointerleave = () => { t.classList.add('sembunyi'); gx.setAttribute('visibility', 'hidden'); };
}

// Kolom berkelompok + garis opsional (mis. masuk/keluar + saldo)
export function grafikKolom(el, label, seri, fmt = rupiah, { garis = [], tinggi = 220 } = {}) {
  if (!label.length) { el.innerHTML = '<p class="kosong">Belum ada data.</p>'; return; }
  const L = ukuran(el), T = tinggi, kiri = 46, kanan = 12, bawah = 24, n = label.length, lebar = (L - kiri - kanan) / n, bw = Math.min(18, lebar * .8 / seri.length);
  const { mn, mx, garis: gb } = skala([...seri.flatMap(s => s.data.map(Number)), ...garis.flatMap(s => s.data.map(Number))]);
  const Y = v => 10 + (mx - v) / (mx - mn || 1) * (T - 10 - bawah), cx = i => kiri + lebar * (i + .5), tampilX = labelX(n, L);
  el.innerHTML = legenda([...seri, ...garis]) + `<svg viewBox="0 0 ${L} ${T}" style="width:100%;height:auto;display:block;touch-action:pan-y" role="img" aria-label="Grafik ${esc([...seri, ...garis].map(s => s.nama).join(', '))}">
    ${gb.map(g => `<line x1="${kiri}" x2="${L - kanan}" y1="${Y(g)}" y2="${Y(g)}" stroke="#e3e9ee" stroke-dasharray="4 4"/><text x="${kiri - 6}" y="${Y(g) + 4}" text-anchor="end" font-size="10.5" fill="#7b8a94">${ringkas(g)}</text>`).join('')}
    ${label.map((t, i) => tampilX(i) ? `<text x="${cx(i)}" y="${T - 6}" text-anchor="middle" font-size="10.5" fill="#7b8a94">${esc(t)}</text>` : '').join('')}
    ${seri.map((s, k) => s.data.map((v, i) => { const x = cx(i) - bw * seri.length / 2 + k * bw, a = Y(Math.max(Number(v) || 0, 0)), b = Y(Math.min(Number(v) || 0, 0)); return `<rect x="${x + 1}" y="${a}" width="${bw - 2}" height="${Math.max(b - a, 0.5)}" rx="3" fill="${s.warna}"/>`; }).join('')).join('')}
    ${garis.map(s => { const P = s.data.map((v, i) => [cx(i), Y(Number(v) || 0)]); return `<path d="${halus(P)}" fill="none" stroke="${s.warna}" stroke-width="2.5" ${s.putus ? 'stroke-dasharray="6 5"' : ''}/>${P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${s.warna}" stroke-width="2"/>`).join('')}`; }).join('')}
    <rect data-x y="10" height="${T - 10 - bawah}" width="${lebar}" fill="rgba(14,125,120,.07)" visibility="hidden"/></svg>`;
  const svg = el.querySelector('svg'), gx = svg.querySelector('[data-x]'), t = tip(el);
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * L, i = Math.max(0, Math.min(n - 1, Math.floor((px - kiri) / lebar)));
    gx.setAttribute('x', kiri + lebar * i); gx.setAttribute('visibility', 'visible');
    t.innerHTML = `<b>${esc(label[i])}</b>${[...seri, ...garis].map(s => `<div><i style="background:${s.warna}"></i>${esc(s.nama)}: ${s.data[i] === null || s.data[i] === undefined ? '-' : esc(fmt(Number(s.data[i])))}</div>`).join('')}`;
    t.classList.remove('sembunyi'); t.style.left = Math.min(cx(i) / L * b.width + 10, b.width - 190) + 'px'; t.style.top = '30px';
  };
  svg.onpointerleave = () => { t.classList.add('sembunyi'); gx.setAttribute('visibility', 'hidden'); };
}

// data: [{ label, nilai, warna? }]; maks potongan, sisanya "Lainnya"
export function grafikDonat(el, data, fmt = rupiah, { maks = 6, tengah = 'Total' } = {}) {
  let d = data.map(r => ({ ...r, nilai: Math.max(0, Number(r.nilai) || 0) })).filter(r => r.nilai > 0).sort((a, b) => b.nilai - a.nilai);
  if (d.length > maks) d = [...d.slice(0, maks - 1), { label: 'Lainnya', nilai: d.slice(maks - 1).reduce((a, r) => a + r.nilai, 0) }];
  const tot = d.reduce((a, r) => a + r.nilai, 0);
  if (!tot) { el.innerHTML = '<p class="kosong">Belum ada data.</p>'; return; }
  const R = 70, r0 = 44, C = 80, titik = (t, rr) => [C + rr * Math.sin(t * 2 * Math.PI), C - rr * Math.cos(t * 2 * Math.PI)];
  const busur = (a, b) => { if (b - a >= .9999) b = a + .9999; const [x1, y1] = titik(a, R), [x2, y2] = titik(b, R), [x3, y3] = titik(b, r0), [x4, y4] = titik(a, r0), B = b - a > .5 ? 1 : 0; return `M${x1},${y1} A${R},${R} 0 ${B} 1 ${x2},${y2} L${x3},${y3} A${r0},${r0} 0 ${B} 0 ${x4},${y4} Z`; };
  let s = 0;
  el.innerHTML = `<div class="bd-donat"><svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="Grafik donat">${d.map((r, i) => { const a = s; s += r.nilai / tot; return `<path d="${busur(a, Math.max(a, s - (d.length > 1 ? .004 : 0)))}" fill="${r.warna || PALET[i % PALET.length]}"><title>${esc(r.label)}: ${esc(fmt(r.nilai))}</title></path>`; }).join('')}
    <text x="80" y="75" text-anchor="middle" font-size="10" fill="#7b8a94">${esc(tengah)}</text><text x="80" y="92" text-anchor="middle" font-size="13" font-weight="800" fill="#1d2a33">${esc(ringkas(tot))}</text></svg>
    <ul>${d.map((r, i) => `<li title="${esc(fmt(r.nilai))}"><i style="background:${r.warna || PALET[i % PALET.length]}"></i><span>${esc(r.label)}</span><b>${angka(Math.round(r.nilai / tot * 1000) / 10)}%</b></li>`).join('')}</ul></div>`;
}

// Meter kemajuan dengan batas: hijau < 90%, oranye 90-100%, merah > 100%
export function meter(nilai, batas, ket = '') {
  const p = batas > 0 ? nilai / batas * 100 : 0, w = p > 100 ? 'merah' : p >= 90 ? 'oranye' : 'hijau';
  return `<div class="bd-meter ${w}"><div class="jalur"><i style="width:${Math.min(100, p)}%"></i></div><div class="ket"><b>${angka(Math.round(p))}%</b><span>${ket}</span></div></div>`;
}
