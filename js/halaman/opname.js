// Stok Opname baru: hitung di HP (tim lapangan, blind count) + periksa, sesuaikan & verifikasi di laptop (admin).
import { rute, sb, S, bisa, KONEKSI } from '../inti.js?v=1.43.0';
import { ikon } from '../menu.js?v=1.43.0';
import { esc, angka, rupiah, tanggal, waktu, toast, modal, konfirmasi, pesanGalat, judulHalaman } from '../ui.js?v=1.43.0';
import { unduhData } from '../unduh.js?v=1.43.0';
import { BATAS_SELISIH, tanyaTidakWajar } from '../dokumen.js?v=1.43.0';

const STATUS_SESI = { buka: ['Sedang dihitung', 'teal'], tutup: ['Ditutup, menunggu verifikasi', 'oranye'], verifikasi: ['Terverifikasi', 'hijau'], batal: ['Dibatalkan', ''] };
const STATUS_PRODUK = {
  belum: ['Belum dihitung', ''], sudah: ['Sudah, cocok', 'hijau'], selisih: ['Selisih', 'oranye'], siap: ['Siap disesuaikan', 'teal'],
  ulang: ['Hitung ulang', 'merah'], disesuaikan: ['Sudah disesuaikan', 'hijau'],
};
const chipSesi = s => `<span class="chip ${STATUS_SESI[s]?.[1] || ''}">${STATUS_SESI[s]?.[0] || esc(s)}</span>`;
const chipProduk = s => `<span class="chip ${STATUS_PRODUK[s]?.[1] || ''}">${STATUS_PRODUK[s]?.[0] || esc(s)}</span>`;
const tandaAngka = v => { const n = Number(v || 0); return (n > 0 ? '+' : '') + angka(n); };
const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw error; return data; };
const jaringanPutus = e => KONEKSI.putus || /fetch|network|jaringan|internet|Failed/i.test(String(e?.message || e));

// =====================================================================
// HP: tim hitung
// =====================================================================
const KUNCI_ANTRIAN = 'apotek-so-antrian', KUNCI_GAGAL = 'apotek-so-gagal';
const baca = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const tulis = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penuh */ } };
const simpanCache = (k, v) => { try { localStorage.setItem('apotek-so-c-' + k, JSON.stringify(v)); } catch { /* */ } };
const bacaCache = k => { try { return JSON.parse(localStorage.getItem('apotek-so-c-' + k)); } catch { return null; } };

let kirimJalan = false;
async function kirimAntrian() {
  if (kirimJalan || KONEKSI.putus) return;
  kirimJalan = true;
  try {
    for (;;) {
      const q = baca(KUNCI_ANTRIAN); if (!q.length) break;
      const x = q[0];
      try { await rpc('so_simpan', { p_sesi: x.sesi, p_produk: x.produk, p_rak: x.rak || 0, p_item: x.item, p_klien: x.klien }); }
      catch (e) {
        if (jaringanPutus(e)) break;
        tulis(KUNCI_GAGAL, [...baca(KUNCI_GAGAL), { ...x, galat: pesanGalat(e) }].slice(-50));
        toast(`${x.nama}: ${pesanGalat(e)}`, 'galat');
      }
      tulis(KUNCI_ANTRIAN, baca(KUNCI_ANTRIAN).filter(y => y.klien !== x.klien));
    }
  } finally { kirimJalan = false; document.querySelectorAll('[data-antrian]').forEach(gambarAntrian); }
}
function gambarAntrian(el) {
  const n = baca(KUNCI_ANTRIAN).length, g = baca(KUNCI_GAGAL).length;
  el.innerHTML = (n ? `<div class="so-pita oranye">📶 ${n} hitungan belum terkirim. Otomatis dikirim saat internet tersambung. <button class="tombol kecil kedua" data-kirim>Kirim sekarang</button></div>` : '') +
    (g ? `<div class="so-pita merah">⚠️ ${g} hitungan ditolak server. <button class="tombol kecil kedua" data-lihat-gagal>Lihat</button></div>` : '');
}
window.addEventListener('online', () => kirimAntrian());

rute('persediaan/so_hitung', async (el, [sesiId, rakId]) => {
  kirimAntrian();
  if (!sesiId) return pilihSesi(el);
  if (rakId === undefined) return pilihRak(el, Number(sesiId));
  return daftarRak(el, Number(sesiId), Number(rakId));
});

async function pilihSesi(el) {
  el.innerHTML = judulHalaman('Hitung Stok', 'Persediaan / Hitung Stok (HP)') + '<div data-antrian></div><div data-isi><div class="kartu">Memuat...</div></div>';
  gambarAntrian(el.querySelector('[data-antrian]'));
  let d;
  try { d = await rpc('so_sesi_daftar', {}); simpanCache('sesi', d); }
  catch (e) { d = bacaCache('sesi'); if (!d) return el.querySelector('[data-isi]').innerHTML = `<div class="kartu segera"><p>${esc(pesanGalat(e))}</p></div>`; }
  el.querySelector('[data-isi]').innerHTML = (d.length ? '<h3 class="so-subjudul">Sedang berjalan</h3>' + d.map(s => `<a class="kartu so-sesi" href="#/persediaan/so_hitung/${s.id}">
      <div><b>${esc(s.judul)}</b><small>${esc(s.no)} · ${esc(s.gudang || '')} · ${s.rak.length ? esc(s.rak.join(', ')) : 'Semua rak'} · dibuka ${esc(s.dibuat_nama || '')}</small></div>
      ${progres(s.sudah, s.total)}<small>Hitungan saya: <b>${angka(s.saya)}</b>${s.ulang ? ` · <span class="chip merah">${s.ulang} perlu hitung ulang</span>` : ''}</small></a>`).join('') : '') +
    '<h3 class="so-subjudul">Mulai SO per rak</h3><p class="so-ket">Pilih rak yang akan dihitung. Bila rak itu sudah di-SO orang lain, kamu otomatis ikut sesi yang sama.</p><div data-rak-bebas><div class="kartu">Memuat rak...</div></div>';
  muatRakBebas(el.querySelector('[data-rak-bebas]'));
}

async function muatRakBebas(box) {
  let d;
  try { d = await rpc('so_rak_bebas', {}); simpanCache('rak-bebas', d); }
  catch (e) { d = bacaCache('rak-bebas'); if (!d) return box.innerHTML = `<div class="kartu segera"><p>${esc(pesanGalat(e))}</p></div>`; }
  d = d.filter(r => r.total > 0);
  if (!d.length) return box.innerHTML = '<div class="kartu segera"><p>Belum ada rak berisi produk. Atur rak produk di Daftar Produk.</p></div>';
  box.innerHTML = `<div class="so-rak-grid">${d.map(r => `<button class="kartu so-rak so-rak-mulai" data-mulai="${r.rak_id}" data-nama="${esc(r.nama)}">
    <b>${esc(r.nama)}</b><small>${angka(r.total)} produk</small>
    ${r.sesi ? `<span class="chip teal">Sedang di-SO · ${esc(r.sesi.dibuat_nama || '')}</span><span class="so-aksi">Ikut hitung ›</span>` : '<span class="so-aksi">▶ Mulai SO rak ini</span>'}</button>`).join('')}</div>`;
  box.onclick = async e => {
    const b = e.target.closest('[data-mulai]'); if (!b) return;
    const rak = Number(b.dataset.mulai), ada = d.find(r => r.rak_id === rak)?.sesi;
    if (!ada && !await konfirmasi('Mulai SO rak ini?', `Stok opname rak <b>${esc(b.dataset.nama)}</b> dibuka atas namamu. Teman lain yang memilih rak ini akan ikut sesi yang sama.`, 'Mulai', '')) return;
    b.disabled = true;
    try {
      const r = await rpc('so_mulai_rak', { p_rak: rak });
      toast(r.ikut ? `Ikut ${r.no}${r.dibuat_nama ? ' (dibuka ' + r.dibuat_nama + ')' : ''}` : `Sesi ${r.no} dibuka`, 'sukses');
      location.hash = `#/persediaan/so_hitung/${r.id}/${rak}`;
    } catch (er) { b.disabled = false; toast(jaringanPutus(er) ? 'Perlu internet untuk memulai SO rak' : pesanGalat(er), 'galat'); }
  };
}

const progres = (a, b) => { const p = b ? Math.round(a * 100 / b) : 0; return `<div class="so-progres"><i style="width:${p}%"></i></div><small class="so-progres-teks">${angka(a)} dari ${angka(b)} produk (${p}%)</small>`; };

async function pilihRak(el, sesi) {
  el.innerHTML = judulHalaman('Pilih Rak', 'Hitung Stok', `<a class="tombol kedua" href="#/persediaan/so_hitung">${ikon('kiri')} Sesi</a>`) +
    `<div data-antrian></div><div class="kartu so-cari-kartu">${barisCari()}</div><div data-isi><div class="kartu">Memuat...</div></div>`;
  gambarAntrian(el.querySelector('[data-antrian]'));
  pasangCari(el, sesi, 0);
  let d;
  try { d = await rpc('so_rak', { p_sesi: sesi }); simpanCache('rak-' + sesi, d); }
  catch (e) { d = bacaCache('rak-' + sesi); if (!d) return el.querySelector('[data-isi]').innerHTML = `<div class="kartu segera"><p>${esc(pesanGalat(e))}</p></div>`; }
  el.querySelector('[data-isi]').innerHTML = `<div class="so-rak-grid">${d.map(r => `<a class="kartu so-rak ${r.sudah >= r.total ? 'selesai' : ''}" href="#/persediaan/so_hitung/${sesi}/${r.rak_id}">
    <b>${esc(r.nama)}</b>${progres(r.sudah, r.total)}${r.ulang ? `<span class="chip merah">${r.ulang} hitung ulang</span>` : ''}${r.saya ? `<small>saya: ${r.saya}</small>` : ''}</a>`).join('')}</div>`;
}

const barisCari = () => `<div class="so-cari"><input class="input" data-cari placeholder="Scan / ketik kode, barcode, atau nama" autocomplete="off" enterkeyhint="search">
  <button class="tombol" data-kamera title="Scan barcode dengan kamera">📷 Scan</button></div>`;

function pasangCari(el, sesi, rak, saatPilih) {
  const inp = el.querySelector('[data-cari]');
  const cari = async q => {
    q = q.trim(); if (!q) return;
    let d;
    try { d = await rpc('so_daftar', { p_sesi: sesi, p_cari: q }); }
    catch (e) { return toast(pesanGalat(e), 'galat'); }
    if (!d.length) return toast(`"${q}" tidak ditemukan`, 'galat');
    const pas = d.find(p => p.kode === q || p.barcode === q);
    if (pas || d.length === 1) return bukaKartu(pas || d[0], sesi, rak, saatPilih);
    modal({ judul: `Hasil cari "${q}"`, isi: `<div class="so-hasil">${d.map((p, i) => `<button class="so-item" data-i="${i}"><b>${esc(p.nama)}</b><small>${esc(p.kode || '')} · ${esc(p.rak || 'Tanpa rak')}</small>${chipProduk(p.status)}</button>`).join('')}</div>`,
      saatBuka: (m, tutup) => m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { tutup(); bukaKartu(d[b.dataset.i], sesi, rak, saatPilih); } }) });
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); cari(inp.value); inp.value = ''; } });
  el.querySelector('[data-kamera]').onclick = () => scanKamera(kode => cari(kode));
}

async function scanKamera(saatDapat) {
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) return toast('HP ini belum mendukung scan kamera dari browser. Ketik kode/nama, atau pakai Chrome terbaru di Android.', 'galat');
  let aliran, jalan = true;
  const m = modal({ judul: 'Scan barcode', isi: '<video class="so-video" playsinline muted></video><p style="text-align:center;color:var(--teks-2);margin:8px 0 0">Arahkan kamera ke barcode kemasan</p>' });
  const henti = () => { jalan = false; aliran?.getTracks().forEach(t => t.stop()); };
  new MutationObserver((_, o) => { if (!m.el.isConnected) { henti(); o.disconnect(); } }).observe(document.body, { childList: true });
  try {
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = m.el.querySelector('video'); v.srcObject = aliran; await v.play();
    const det = new window.BarcodeDetector();
    while (jalan) {
      const hasil = await det.detect(v).catch(() => []);
      if (hasil.length) { navigator.vibrate?.(80); henti(); m.tutup(); return saatDapat(hasil[0].rawValue); }
      await new Promise(r => setTimeout(r, 250));
    }
  } catch (e) { henti(); m.tutup(); toast('Kamera tidak bisa dibuka: ' + (e.message || e), 'galat'); }
}

async function daftarRak(el, sesi, rak) {
  let tab = 'belum', data = [];
  const antre = () => new Set(baca(KUNCI_ANTRIAN).filter(x => x.sesi === sesi).map(x => x.produk));
  el.innerHTML = judulHalaman('Hitung Stok', 'Hitung Stok / Rak', `<a class="tombol kedua" href="#/persediaan/so_hitung/${sesi}">${ikon('kiri')} Rak</a>`) +
    `<div data-antrian></div><div class="kartu so-cari-kartu"><h3 data-nama-rak style="margin:0 0 8px">Rak</h3><div data-progres></div>${barisCari()}
     <div class="so-tab" data-tab><button data-t="belum">Belum</button><button data-t="ulang">Hitung ulang</button><button data-t="sudah">Sudah</button></div></div>
     <div data-isi><div class="kartu">Memuat...</div></div>`;
  const wAntri = el.querySelector('[data-antrian]'); gambarAntrian(wAntri);
  const saatSimpan = p => { const x = data.find(y => y.id === p.id); if (x) { x.status = 'sudah'; x.milik_saya = true; x.oleh = S.pengguna?.nama; } gambar(); gambarAntrian(wAntri); };
  pasangCari(el, sesi, rak, saatSimpan);
  wAntri.addEventListener('click', e => {
    if (e.target.closest('[data-kirim]')) kirimAntrian();
    if (e.target.closest('[data-lihat-gagal]')) {
      const g = baca(KUNCI_GAGAL);
      modal({ judul: 'Hitungan ditolak', isi: g.map(x => `<p><b>${esc(x.nama)}</b><br><small>${esc(x.galat)}</small></p>`).join(''), tombol: [{ teks: 'Hapus daftar', kelas: 'kedua', aksi: () => { tulis(KUNCI_GAGAL, []); gambarAntrian(wAntri); } }, { teks: 'Tutup' }] });
    }
  });
  function gambar() {
    const a = antre();
    data.forEach(p => { if (a.has(p.id) && p.status !== 'sudah') { p.status = 'sudah'; p.milik_saya = true; } });
    const n = { belum: 0, ulang: 0, sudah: 0 }; data.forEach(p => n[p.status]++);
    el.querySelector('[data-progres]').innerHTML = progres(n.sudah, data.length);
    el.querySelectorAll('[data-t]').forEach(b => { b.classList.toggle('aktif', b.dataset.t === tab); b.innerHTML = `${{ belum: 'Belum', ulang: 'Hitung ulang', sudah: 'Sudah' }[b.dataset.t]} <span class="chip">${n[b.dataset.t]}</span>`; });
    const isi = data.filter(p => p.status === tab);
    el.querySelector('[data-isi]').innerHTML = `<div class="kartu so-daftar">${isi.length ? isi.map(p => `<button class="so-item" data-id="${p.id}">
      <b>${esc(p.nama)}</b><small>${esc(p.kode || '')}${p.batch.length ? ` · ${p.batch.length} batch` : ''}${p.status === 'sudah' ? ` · ${p.milik_saya ? 'hitungan saya' + (a.has(p.id) ? ' (belum terkirim)' : '') : 'oleh ' + esc(p.oleh || '')}` : ''}${p.alasan_ulang ? ` · ${esc(p.alasan_ulang)}` : ''}</small>
      <span class="so-panah">›</span></button>`).join('') : `<p class="kosong" style="margin:0">${tab === 'belum' ? 'Semua produk di rak ini sudah dihitung. 👍' : 'Tidak ada.'}</p>`}</div>`;
  }
  el.querySelector('[data-tab]').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; gambar(); } };
  el.querySelector('[data-isi]').onclick = e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const p = data.find(x => x.id === Number(b.dataset.id));
    if (p.status === 'sudah' && !p.milik_saya) return toast(`Sudah dihitung oleh ${p.oleh}. Minta admin "hitung ulang" bila perlu.`, 'galat');
    bukaKartu(p, sesi, rak, saatSimpan, () => { const i = data.filter(x => x.status === tab && x.id !== p.id)[0]; if (i && tab !== 'sudah') setTimeout(() => el.querySelector(`[data-id="${i.id}"]`)?.click(), 50); });
  };
  try { data = await rpc('so_daftar', { p_sesi: sesi, p_rak: rak }); simpanCache(`d-${sesi}-${rak}`, data); }
  catch (e) { data = bacaCache(`d-${sesi}-${rak}`); if (!data) return el.querySelector('[data-isi]').innerHTML = `<div class="kartu segera"><p>${esc(pesanGalat(e))}</p></div>`; toast('Offline: memakai daftar terakhir', ''); }
  el.querySelector('[data-nama-rak]').textContent = data[0]?.rak || (rak ? 'Rak' : 'Tanpa rak');
  if (!data.some(p => p.status === 'belum') && data.some(p => p.status === 'ulang')) tab = 'ulang';
  gambar();
}

// Kartu hitung satu produk: batch sistem (tanpa jumlah) + tombol −/+ besar
function bukaKartu(p, sesi, rak, saatSimpan, lanjut) {
  if (p.status === 'sudah' && !p.milik_saya) return toast(`${p.nama} sudah dihitung oleh ${p.oleh}. Minta admin "hitung ulang" bila perlu.`, 'galat');
  const lama = p.isian ? Object.fromEntries(p.isian.filter(i => i.batch_id).map(i => [i.batch_id, i.qty])) : {};
  const baris = p.batch.map(b => ({ batch_id: b.batch_id, no_batch: b.no_batch, ed: b.ed, qty: lama[b.batch_id] ?? '' }));
  (p.isian || []).filter(i => !i.batch_id && Number(i.qty) > 0).forEach(i => baris.push({ no_batch: i.no_batch === '-' ? '' : i.no_batch, ed: i.ed, qty: i.qty, baru: true }));
  if (!baris.length) baris.push({ no_batch: '', ed: '', qty: '', baru: true });
  const html = () => baris.map((b, i) => `<div class="so-batch" data-b="${i}">
      ${b.baru ? `<div class="so-batch-baru"><input class="input" data-nb placeholder="No. batch" value="${esc(b.no_batch || '')}"><input class="input" type="date" data-ed value="${esc(b.ed || '')}"></div>`
        : `<div class="so-batch-ket"><b>Batch ${esc(b.no_batch)}</b><small>ED ${b.ed ? tanggal(b.ed) : '-'}</small></div>`}
      <div class="so-hitung"><button type="button" class="so-min" data-min>−</button><input class="input" data-qty inputmode="decimal" placeholder="isi" value="${esc(b.qty)}"><button type="button" class="so-plus" data-plus>+</button></div></div>`).join('');
  const m = modal({ judul: p.nama, ukuran: 'so-modal', isi: `<p class="so-sub">${esc(p.kode || '')}${p.satuan ? ` · hitung dalam satuan <b>${esc(p.satuan)}</b>` : ''}${p.status === 'ulang' ? ' · <span class="chip merah">hitung ulang</span>' : ''}</p>
      ${p.alasan_ulang ? `<p class="so-sub">Catatan admin: ${esc(p.alasan_ulang)}</p>` : ''}
      <div data-baris>${html()}</div>
      <button type="button" class="tombol kedua penuh" data-tambah style="margin-top:8px">+ Batch lain</button>
      <p class="so-sub" style="margin-top:10px">Isi jumlah fisik setiap batch. Batch yang tidak ada barangnya isi 0.</p>`,
    tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: lanjut ? 'Simpan & lanjut' : 'Simpan', aksi: () => simpan() }],
    saatBuka: w => {
      w.addEventListener('click', e => {
        const r = e.target.closest('[data-b]');
        if (e.target.closest('[data-tambah]')) { ambil(w); baris.push({ no_batch: '', ed: '', qty: '', baru: true }); w.querySelector('[data-baris]').innerHTML = html(); w.querySelector('[data-b]:last-child [data-nb]')?.focus(); return; }
        if (!r) return;
        const inp = r.querySelector('[data-qty]'), v = Number(inp.value || 0);
        if (e.target.closest('[data-plus]')) inp.value = v + 1;
        if (e.target.closest('[data-min]')) inp.value = Math.max(0, v - 1);
      });
      // HP: jangan buka keyboard otomatis (menutupi kartu & tombol Simpan); cukup tombol −/+
      setTimeout(() => { if (matchMedia('(pointer: coarse)').matches) document.activeElement?.blur(); else w.querySelector('[data-qty]')?.focus(); }, 80);
    } });
  function ambil(w) {
    w.querySelectorAll('[data-b]').forEach(r => { const b = baris[r.dataset.b]; b.qty = r.querySelector('[data-qty]').value.trim().replace(',', '.'); if (b.baru) { b.no_batch = r.querySelector('[data-nb]').value.trim(); b.ed = r.querySelector('[data-ed]').value; } });
  }
  async function simpan() {
    ambil(m.el);
    const dipakai = baris.filter(b => !b.baru || b.qty !== '' || b.no_batch);
    const kosong = dipakai.filter(b => b.qty === '' || !Number.isFinite(Number(b.qty)) || Number(b.qty) < 0);
    if (kosong.length) { toast('Isi jumlah fisik setiap batch (0 bila kosong)', 'galat'); return false; }
    const item = dipakai.map(b => b.baru ? { no_batch: b.no_batch || '-', ed: b.ed || null, qty: Number(b.qty) } : { batch_id: b.batch_id, qty: Number(b.qty) });
    const klien = `${S.pengguna?.id || 'x'}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    tulis(KUNCI_ANTRIAN, [...baca(KUNCI_ANTRIAN), { klien, sesi, produk: p.id, rak, item, nama: p.nama, waktu: Date.now() }]);
    p.isian = item.map(i => ({ ...i, batch_id: i.batch_id || null }));
    saatSimpan?.(p);
    kirimAntrian();
    toast(`${p.nama} tersimpan`, 'sukses');
    lanjut?.();
  }
}

// =====================================================================
// Laptop: admin stok opname
// =====================================================================
rute('persediaan/opname', async (el, [id, tab]) => {
  if (!id || id === 'petugas') return daftarSesi(el, id === 'petugas');
  return halamanSesi(el, Number(id), tab || 'hasil');
});

async function daftarSesi(el, tabPetugas) {
  el.innerHTML = judulHalaman('Stok Opname', 'Persediaan / Stok Opname',
    `<a class="tombol kedua" href="#/persediaan/so_hitung">📱 Hitung di HP</a><button class="tombol" data-buat>${ikon('tambah')} Buka Sesi Baru</button>`) +
    `<div class="so-tab besar"><a href="#/persediaan/opname" class="${tabPetugas ? '' : 'aktif'}">Sesi</a><a href="#/persediaan/opname/petugas" class="${tabPetugas ? 'aktif' : ''}">Ketelitian Petugas</a></div>
     <div class="kartu" data-isi>Memuat...</div>
     <p style="color:var(--teks-2);font-size:12.5px">Dokumen stok opname cara lama tetap bisa dilihat di <a href="#/persediaan/opname/lama">Stok Opname (cara lama)</a>.</p>`;
  el.querySelector('[data-buat]').onclick = () => buatSesi();
  const isi = el.querySelector('[data-isi]');
  if (tabPetugas) return tabelPetugas(isi, null);
  let d; try { d = await rpc('so_sesi_daftar', { p_semua: true }); } catch (e) { return isi.innerHTML = esc(pesanGalat(e)); }
  isi.innerHTML = `<div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>No.</th><th>Judul</th><th>Gudang / Rak</th><th>Progres</th><th>Status</th><th>Dibuka</th></tr></thead><tbody>
    ${d.length ? d.map(s => `<tr class="bisa-klik" data-buka="${s.id}"><td data-label="No."><b>${esc(s.no)}</b></td><td data-label="Judul">${esc(s.judul)}</td>
      <td data-label="Gudang / Rak">${esc(s.gudang || '')}<br><small>${s.rak.length ? esc(s.rak.join(', ')) : 'Semua rak'}</small></td>
      <td data-label="Progres" style="min-width:160px">${progres(s.sudah, s.total)}${s.ulang ? `<span class="chip merah">${s.ulang} hitung ulang</span>` : ''}</td>
      <td data-label="Status">${chipSesi(s.status)}</td><td data-label="Dibuka">${waktu(s.dibuat)}<br><small>${esc(s.dibuat_nama || '')}</small></td></tr>`).join('')
    : '<tr><td class="kosong" colspan="6">Belum ada sesi. Tekan <b>Buka Sesi Baru</b> untuk mulai stok opname.</td></tr>'}</tbody></table></div>`;
  isi.onclick = e => { const tr = e.target.closest('[data-buka]'); if (tr) location.hash = '#/persediaan/opname/' + tr.dataset.buka; };
}

async function buatSesi() {
  const [g, r] = await Promise.all([
    sb.from('gudang').select('id,nama,utama').eq('outlet_id', S.pengguna.outlet_id).order('utama', { ascending: false }).order('nama'),
    sb.from('rak').select('id,nama').eq('outlet_id', S.pengguna.outlet_id).order('nama'),
  ]);
  if (g.error || r.error) return toast(pesanGalat(g.error || r.error), 'galat');
  modal({ judul: 'Buka Sesi Stok Opname', isi: `<form onsubmit="return false">
      <label class="isian"><span>Judul</span><input class="input" name="judul" placeholder="Mis. SO Akhir Tahun 2026"></label>
      <label class="isian"><span>Gudang</span><select class="input" name="gudang">${g.data.map(x => `<option value="${x.id}">${esc(x.nama)}</option>`).join('')}</select></label>
      <div class="isian"><span>Rak yang dihitung</span><small>Kosongkan semua = seluruh rak (termasuk produk tanpa rak)</small>
        <div class="so-pilih-rak">${r.data.map(x => `<label class="cek"><input type="checkbox" name="rak" value="${x.id}"> ${esc(x.nama)}</label>`).join('') || '<small>Belum ada rak. Atur di Master → Rak.</small>'}</div></div>
      <label class="isian"><span>Catatan</span><textarea class="input" name="catatan" rows="2"></textarea></label>
      <p class="so-sub">Tim hitung tidak melihat stok sistem (blind count). Stok baru berubah setelah sesi ditutup dan diverifikasi.</p></form>`,
    tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Buka Sesi', aksi: async m => {
      const f = m.querySelector('form');
      const id = await rpc('so_buat', { p_judul: f.judul.value, p_gudang: Number(f.gudang.value), p_rak: [...f.querySelectorAll('[name=rak]:checked')].map(c => Number(c.value)), p_catatan: f.catatan.value || null });
      toast('Sesi stok opname dibuka', 'sukses'); location.hash = '#/persediaan/opname/' + id;
    } }] });
}

async function halamanSesi(el, id, tab) {
  el.innerHTML = '<div class="kartu">Memuat...</div>';
  let d; try { d = await rpc('so_rekap', { p_sesi: id }); } catch (e) { return el.innerHTML = `<div class="kartu segera"><p>${esc(pesanGalat(e))}</p></div>`; }
  const s = d.sesi, P = d.produk, st = s.status;
  if (tab === 'sesuai' && !['tutup', 'verifikasi'].includes(st)) tab = 'hasil';
  const n = {}; P.forEach(p => n[p.status] = (n[p.status] || 0) + 1);
  const dihitung = P.filter(p => p.status !== 'belum').length;
  const plus = P.reduce((a, p) => a + Math.max(0, Number(p.nilai || 0)), 0), minus = P.reduce((a, p) => a + Math.min(0, Number(p.nilai || 0)), 0);
  const aksi = { buka: '<button class="tombol" data-a="tutup">Tutup Sesi</button><button class="tombol kedua" data-a="batal">Batalkan Sesi</button>',
    tutup: '<button class="tombol kedua" data-a="bukalagi">Buka lagi</button><button class="tombol kedua" data-a="batal">Batalkan Sesi</button>',
    verifikasi: '<button class="tombol bahaya" data-a="batalverif">Batalkan Verifikasi</button>', batal: '' }[st];
  el.innerHTML = judulHalaman(`${s.no} · ${s.judul}`, 'Persediaan / Stok Opname', `<a class="tombol kedua" href="#/persediaan/opname">${ikon('kiri')} Daftar</a><button class="tombol kedua" data-a="unduh">${ikon('unduh')} Laporan</button>${aksi}`) +
    `<div class="kartu so-info">${chipSesi(st)} <span>Gudang <b>${esc(s.gudang || '')}</b> · ${s.rak.length ? 'Rak ' + esc(s.rak.join(', ')) : 'Semua rak'}</span>
      <span>Dibuka ${waktu(s.dibuat)} oleh ${esc(s.dibuat_nama || '')}</span>${s.ditutup ? `<span>Ditutup ${waktu(s.ditutup)} oleh ${esc(s.ditutup_nama)}</span>` : ''}
      ${s.diverifikasi ? `<span>Diverifikasi ${waktu(s.diverifikasi)} oleh ${esc(s.diverifikasi_nama)}</span>` : ''}${s.catatan ? `<span>${esc(s.catatan)}</span>` : ''}</div>
    <div class="so-ubin">
      <div class="kartu"><small>Progres hitung</small>${progres(dihitung, P.length)}</div>
      <div class="kartu"><small>Cocok</small><b>${angka((n.sudah || 0))}</b></div>
      <div class="kartu"><small>Selisih</small><b>${angka((n.selisih || 0) + (n.siap || 0) + (n.disesuaikan || 0))}</b></div>
      <div class="kartu"><small>Hitung ulang</small><b>${angka(n.ulang || 0)}</b></div>
      <div class="kartu"><small>Nilai selisih (HPP)</small><b class="so-plus-teks">${rupiah(plus)}</b><b class="so-min-teks">${rupiah(minus)}</b></div>
    </div>
    <div class="so-tab besar">
      <a href="#/persediaan/opname/${id}/hasil" class="${tab === 'hasil' ? 'aktif' : ''}">Hasil Hitung</a>
      ${['tutup', 'verifikasi'].includes(st) ? `<a href="#/persediaan/opname/${id}/sesuai" class="${tab === 'sesuai' ? 'aktif' : ''}">Penyesuaian & Verifikasi</a>` : '<span class="so-tab-mati" title="Tutup sesi dulu">Penyesuaian & Verifikasi</span>'}
      <a href="#/persediaan/opname/${id}/petugas" class="${tab === 'petugas' ? 'aktif' : ''}">Petugas</a></div>
    <div class="kartu" data-isi></div>`;
  const isi = el.querySelector('[data-isi]');
  const muatUlang = () => halamanSesi(el, id, tab);
  el.querySelector('.judul-halaman').addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    try {
      if (a === 'unduh') return unduhLaporan(d);
      if (a === 'tutup') {
        const belum = n.belum || 0;
        if (!await konfirmasi('Tutup sesi?', `${belum ? `<b>${angka(belum)} produk belum dihitung</b> dan tidak akan disesuaikan. ` : ''}Setelah ditutup, tim tidak bisa menyimpan hitungan lagi (bisa dibuka lagi). Lanjut?`, 'Tutup Sesi', '')) return;
        await rpc('so_tutup', { p_sesi: id }); toast('Sesi ditutup. Lanjut isi penyesuaian.', 'sukses'); location.hash = `#/persediaan/opname/${id}/sesuai`; return;
      }
      if (a === 'bukalagi') { await rpc('so_buka_lagi', { p_sesi: id }); toast('Sesi dibuka lagi', 'sukses'); }
      if (a === 'batal') { if (!await konfirmasi('Batalkan sesi?', 'Sesi dibatalkan dan stok <b>tidak berubah</b>. Hitungan tetap tersimpan sebagai riwayat.', 'Batalkan Sesi')) return; await rpc('so_batal', { p_sesi: id }); toast('Sesi dibatalkan', 'sukses'); }
      if (a === 'batalverif') { if (!await konfirmasi('Batalkan verifikasi?', 'Semua penyesuaian stok dari sesi ini dikembalikan, sesi kembali berstatus <b>ditutup</b>.', 'Batalkan Verifikasi')) return; await rpc('so_batal_verifikasi', { p_sesi: id }); toast('Verifikasi dibatalkan, stok dikembalikan', 'sukses'); }
      muatUlang();
    } catch (er) { toast(pesanGalat(er), 'galat'); }
  });
  if (tab === 'hasil') tabHasil(isi, d, id, muatUlang);
  else if (tab === 'sesuai') tabSesuai(isi, d, id, muatUlang);
  else tabelPetugas(isi, id);
}

function tabHasil(isi, d, id, muatUlang) {
  const P = d.produk, st = d.sesi.status, pilih = new Set();
  const unik = k => [...new Set(P.map(p => p[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  isi.innerHTML = `<div class="alat-tabel so-saring">
      <input class="input" data-q placeholder="Cari produk">
      <select class="input" data-f="status"><option value="">Semua status</option>${Object.entries(STATUS_PRODUK).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
      <select class="input" data-f="rak"><option value="">Semua rak</option>${unik('rak').map(x => `<option>${esc(x)}</option>`).join('')}</select>
      <select class="input" data-f="kategori"><option value="">Semua kategori</option>${unik('kategori').map(x => `<option>${esc(x)}</option>`).join('')}</select>
      <select class="input" data-f="petugas"><option value="">Semua petugas</option>${unik('petugas').map(x => `<option>${esc(x)}</option>`).join('')}</select>
      ${['buka', 'tutup'].includes(st) ? '<button class="tombol kedua" data-ulang disabled>Minta hitung ulang</button>' : ''}<span data-info style="color:var(--teks-2)"></span></div>
    <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th><input type="checkbox" data-semua></th><th>Produk</th><th>Rak</th><th>Petugas</th><th class="angka">Sistem</th><th class="angka">Fisik</th><th class="angka">Selisih</th><th class="angka">Nilai</th><th>Status</th></tr></thead><tbody data-tb></tbody></table></div>`;
  const f = {}; let tampil = [];
  const gambar = () => {
    const q = (isi.querySelector('[data-q]').value || '').toLowerCase();
    tampil = P.filter(p => (!q || p.nama.toLowerCase().includes(q) || (p.kode || '').toLowerCase().includes(q)) && Object.entries(f).every(([k, v]) => !v || p[k] === v));
    isi.querySelector('[data-info]').textContent = `${angka(tampil.length)} produk`;
    isi.querySelector('[data-tb]').innerHTML = tampil.length ? tampil.slice(0, 1500).map(p => `<tr>
      <td><input type="checkbox" data-p="${p.id}" ${pilih.has(p.id) ? 'checked' : ''} ${p.status === 'belum' || p.status === 'ulang' ? 'disabled' : ''}></td>
      <td data-label="Produk"><b>${esc(p.nama)}</b><br><small>${esc(p.kode || '')}${p.item && p.item.length > 1 ? ' · ' + p.item.map(i => `${esc(i.no_batch)}: ${angka(i.fisik)}/${angka(i.sistem)}`).join(', ') : ''}${p.riwayat ? ` · dihitung ${p.riwayat + 1}×` : ''}${p.alasan_ulang ? ' · ' + esc(p.alasan_ulang) : ''}</small></td>
      <td data-label="Rak">${esc(p.rak)}</td><td data-label="Petugas">${esc(p.petugas || '-')}${p.waktu ? `<br><small>${waktu(p.waktu)}</small>` : ''}</td>
      <td data-label="Sistem" class="angka">${angka(p.sistem)}</td><td data-label="Fisik" class="angka">${p.fisik === null ? '-' : angka(p.final)}</td>
      <td data-label="Selisih" class="angka">${p.fisik === null ? '-' : `<b class="${p.selisih < 0 ? 'so-min-teks' : p.selisih > 0 ? 'so-plus-teks' : ''}">${tandaAngka(p.selisih)}</b>`}</td>
      <td data-label="Nilai" class="angka">${p.nilai === null ? '-' : rupiah(p.nilai)}</td><td data-label="Status">${chipProduk(p.status)}</td></tr>`).join('') + (tampil.length > 1500 ? '<tr><td colspan="9" class="kosong">Ditampilkan 1.500 pertama. Pakai saringan.</td></tr>' : '')
      : '<tr><td colspan="9" class="kosong">Tidak ada produk.</td></tr>';
  };
  isi.querySelector('[data-q]').oninput = gambar;
  isi.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { f[s.dataset.f] = s.value; gambar(); });
  const tUlang = isi.querySelector('[data-ulang]');
  isi.addEventListener('change', e => {
    if (e.target.matches('[data-semua]')) { tampil.forEach(p => { if (p.status !== 'belum' && p.status !== 'ulang') e.target.checked ? pilih.add(p.id) : pilih.delete(p.id); }); gambar(); }
    if (e.target.matches('[data-p]')) e.target.checked ? pilih.add(Number(e.target.dataset.p)) : pilih.delete(Number(e.target.dataset.p));
    if (tUlang) { tUlang.disabled = !pilih.size; tUlang.textContent = pilih.size ? `Minta hitung ulang (${pilih.size})` : 'Minta hitung ulang'; }
  });
  tUlang && (tUlang.onclick = () => modal({ judul: `Hitung ulang ${pilih.size} produk`, ukuran: 'kecil',
    isi: `<p style="margin-top:0">Produk muncul lagi di HP tim pada tab <b>Hitung ulang</b>. Bila hasilnya berbeda, hitungan pertama dicatat <b>salah</b> atas nama petugasnya.${d.sesi.status === 'tutup' ? ' Sesi akan dibuka lagi.' : ''}</p><label class="isian"><span>Catatan untuk tim (opsional)</span><input class="input" name="alasan" placeholder="Mis. cek juga di gudang belakang"></label>`,
    tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Minta hitung ulang', aksi: async m => { const k = await rpc('so_minta_ulang', { p_sesi: id, p_produk: [...pilih], p_alasan: m.querySelector('[name=alasan]').value }); toast(`${k} produk diminta hitung ulang`, 'sukses'); muatUlang(); } }] }));
  gambar();
}

function tabSesuai(isi, d, id, muatUlang) {
  const st = d.sesi.status, kunci = st !== 'tutup', PNY = d.penyebab || [];
  const baris = []; d.produk.forEach(p => (p.item || []).forEach(i => baris.push({ ...i, p })));
  const ubah = new Map();
  let semua = false;
  const nilaiBaris = b => { const u = ubah.get(b.hid) || {}; return { final: u.final ?? b.final, penyebab: u.penyebab ?? b.penyebab ?? '', catatan: u.catatan ?? b.catatan ?? '', cek: u.cek ?? b.cek }; };
  // K1/K3: tandai baris yang perlu persetujuan Pemilik (tambah barang titipan / selisih > Rp 1 jt)
  const titipan = new Set();
  const perluSetuju = (b, sel) => sel > 0 && titipan.has(Number(b.batch_id)) ? 'tambah barang titipan' : Math.abs(sel * Number(b.hpp || 0)) > BATAS_SELISIH ? 'selisih > ' + rupiah(BATAS_SELISIH) : '';
  isi.innerHTML = `${kunci ? '<div class="so-pita hijau">Sesi sudah diverifikasi. Stok sudah disesuaikan. Batalkan verifikasi bila perlu mengubah.</div>' : `<div class="so-pita">Isi <b>penyebab selisih</b> dan centang ✓ setiap baris yang selisih. Bila jumlah fisik petugas salah, koreksi di kolom <b>Fisik final</b> (dicatat sebagai kesalahan petugas). Stok baru berubah saat tombol <b>Verifikasi</b> ditekan.</div>`}
    <div class="alat-tabel so-saring">
      <label class="cek" style="margin:0"><input type="checkbox" data-semua-baris> Tampilkan juga baris yang cocok</label>
      ${kunci ? '' : `<select class="input" data-massal><option value="">Isi penyebab untuk yang dicentang…</option>${PNY.map(x => `<option>${esc(x)}</option>`).join('')}</select>
      <button class="tombol kedua" data-cek-semua>Centang semua selisih</button><span style="margin-left:auto;display:flex;gap:8px"><button class="tombol kedua" data-simpan>Simpan isian</button><button class="tombol" data-verif>✓ Verifikasi</button></span>`}</div>
    <div data-ringkas class="so-sub"></div>
    <div class="bungkus-tabel"><table class="tabel kartu-hp so-tabel-sesuai"><thead><tr><th>Produk / Batch</th><th>ED</th><th class="angka">HPP</th><th class="angka">Sistem</th><th class="angka">Fisik petugas</th><th class="angka">Fisik final</th><th class="angka">Selisih</th><th class="angka">Nilai</th><th>Penyebab*</th><th>Catatan</th><th>✓</th></tr></thead><tbody data-tb></tbody></table></div>`;
  const gambar = () => {
    const tampil = baris.filter(b => semua || Number(nilaiBaris(b).final) !== Number(b.sistem) || Number(b.fisik) !== Number(b.sistem));
    let jml = 0, nil = 0, siap = 0;
    isi.querySelector('[data-tb]').innerHTML = tampil.length ? tampil.map(b => {
      const v = nilaiBaris(b), sel = Number(v.final) - Number(b.sistem), nilai = sel * Number(b.hpp || 0);
      if (sel !== 0) { jml++; nil += nilai; if (v.cek && v.penyebab) siap++; }
      return `<tr data-h="${b.hid}" class="${sel !== 0 && !(v.cek && v.penyebab) ? 'so-perlu' : ''}">
        <td data-label="Produk"><b>${esc(b.p.nama)}</b><br><small>Batch ${esc(b.no_batch || '-')} · ${esc(b.p.petugas || '')}</small></td><td data-label="ED">${b.ed ? tanggal(b.ed) : '-'}</td>
        <td data-label="HPP" class="angka">${rupiah(b.hpp)}</td><td data-label="Sistem" class="angka">${angka(b.sistem)}</td><td data-label="Fisik petugas" class="angka">${angka(b.fisik)}</td>
        <td data-label="Fisik final" class="angka">${kunci ? angka(v.final) : `<input class="input so-angka" data-k="final" inputmode="decimal" value="${esc(v.final)}">`}</td>
        <td data-label="Selisih" class="angka"><b class="${sel < 0 ? 'so-min-teks' : sel > 0 ? 'so-plus-teks' : ''}">${tandaAngka(sel)}</b>${b.diterapkan !== null && b.diterapkan !== undefined && Number(b.diterapkan) !== sel ? `<br><small>masuk stok ${tandaAngka(b.diterapkan)}</small>` : ''}</td>
        <td data-label="Nilai" class="angka">${rupiah(nilai)}${sel !== 0 && perluSetuju(b, sel) ? `<br><span class="chip merah" title="Perlu persetujuan Pemilik saat verifikasi">${esc(perluSetuju(b, sel))}</span>` : ''}</td>
        <td data-label="Penyebab">${kunci ? esc(v.penyebab || '-') : `<select class="input" data-k="penyebab"><option value="">${sel ? '— pilih —' : '-'}</option>${PNY.map(x => `<option ${x === v.penyebab ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`}</td>
        <td data-label="Catatan">${kunci ? esc(v.catatan || '') : `<input class="input" data-k="catatan" value="${esc(v.catatan)}">`}</td>
        <td data-label="✓">${kunci ? (v.cek ? '✓' : '') : `<input type="checkbox" data-k="cek" ${v.cek ? 'checked' : ''}>`}</td></tr>`;
    }).join('') : '<tr><td colspan="11" class="kosong">Tidak ada selisih. 👍</td></tr>';
    isi.querySelector('[data-ringkas]').innerHTML = `${angka(jml)} baris selisih · nilai bersih <b>${rupiah(nil)}</b>${kunci ? '' : ` · siap diverifikasi <b>${angka(siap)}</b> dari ${angka(jml)}`}`;
  };
  isi.addEventListener('change', e => {
    if (e.target.matches('[data-semua-baris]')) { semua = e.target.checked; return gambar(); }
    if (e.target.matches('[data-massal]')) {
      const v = e.target.value; if (!v) return;
      baris.forEach(b => { const x = nilaiBaris(b); if (x.cek && !x.penyebab) ubah.set(b.hid, { ...ubah.get(b.hid), penyebab: v }); });
      e.target.value = ''; return gambar();
    }
    const tr = e.target.closest('[data-h]'), k = e.target.dataset.k; if (!tr || !k) return;
    const hid = Number(tr.dataset.h), u = { ...ubah.get(hid) };
    u[k] = k === 'cek' ? e.target.checked : k === 'final' ? (e.target.value.trim() === '' ? null : Number(e.target.value.replace(',', '.'))) : e.target.value;
    if (k === 'penyebab' && e.target.value) u.cek = true;
    ubah.set(hid, u); gambar();
  });
  const simpan = async () => {
    if (!ubah.size) return;
    const kirim = [...ubah.keys()].map(hid => { const b = baris.find(x => x.hid === hid), v = nilaiBaris(b); return { hid, final: v.final, penyebab: v.penyebab, catatan: v.catatan, cek: v.cek }; });
    await rpc('so_simpan_sesuai', { p_sesi: id, p_baris: kirim });
    kirim.forEach(x => { const b = baris.find(y => y.hid === x.hid); Object.assign(b, x); }); ubah.clear();
  };
  isi.addEventListener('click', async e => {
    try {
      if (e.target.closest('[data-cek-semua]')) { baris.forEach(b => { const v = nilaiBaris(b); if (Number(v.final) !== Number(b.sistem) && !v.cek) ubah.set(b.hid, { ...ubah.get(b.hid), cek: true }); }); gambar(); }
      if (e.target.closest('[data-simpan]')) { await simpan(); toast('Isian penyesuaian disimpan', 'sukses'); }
      if (e.target.closest('[data-verif]')) {
        await simpan();
        const sel = baris.filter(b => Number(b.final) !== Number(b.sistem));
        const nil = sel.reduce((a, b) => a + (Number(b.final) - Number(b.sistem)) * Number(b.hpp || 0), 0);
        const tw = sel.map(b => { const s = Number(b.final) - Number(b.sistem), why = perluSetuju(b, s); return why ? `<b>${esc(b.p.nama)}</b> (batch ${esc(b.no_batch || '-')}): ${why}, ${s > 0 ? '+' : ''}${angka(s)} senilai ${rupiah(Math.abs(s * Number(b.hpp || 0)))}` : ''; }).filter(Boolean);
        if (!await tanyaTidakWajar(tw, { setuju: bisa('akses.setuju_selisih') })) return;
        if (!await konfirmasi('Verifikasi stok opname?', `<b>${angka(sel.length)} baris</b> batch akan disesuaikan, nilai bersih <b>${rupiah(nil)}</b>. Stok sistem langsung berubah (bisa dibatalkan lewat <i>Batalkan Verifikasi</i>).`, 'Verifikasi', '')) return;
        const r = await rpc('so_verifikasi', { p_sesi: id });
        toast(`Terverifikasi: ${r.baris} batch disesuaikan`, 'sukses'); muatUlang();
      }
    } catch (er) { toast(pesanGalat(er), 'galat'); }
  });
  gambar();
  // ambil tanda titipan per batch (bertahap 300 id), lalu gambar ulang
  const ids = [...new Set(baris.map(b => Number(b.batch_id)).filter(Boolean))];
  (async () => {
    for (let i = 0; i < ids.length; i += 300) {
      const { data } = await sb.from('stok_batch').select('id').in('id', ids.slice(i, i + 300)).eq('konsinyasi', true);
      (data || []).forEach(x => titipan.add(Number(x.id)));
    }
    if (titipan.size) gambar();
  })().catch(() => {});
}

async function tabelPetugas(isi, sesi) {
  isi.innerHTML = 'Memuat...';
  let d; try { d = await rpc('so_petugas', { p_sesi: sesi }); } catch (e) { return isi.innerHTML = esc(pesanGalat(e)); }
  isi.innerHTML = `<p class="so-sub" style="margin-top:0">Setiap hitungan tercatat atas nama petugasnya. Hitungan dianggap <b>salah</b> bila hasil hitung ulang berbeda, atau jumlahnya dikoreksi admin saat penyesuaian.${sesi ? '' : ' Data dari semua sesi (kecuali yang dibatalkan).'}</p>
    <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Petugas</th>${sesi ? '' : '<th class="angka">Sesi</th>'}<th class="angka">Produk dihitung</th><th>Rak</th><th class="angka">Salah (hitung ulang beda)</th><th class="angka">Salah (dikoreksi admin)</th><th class="angka">Ketelitian</th><th>Terakhir</th><th></th></tr></thead><tbody>
    ${d.length ? d.map(x => `<tr><td data-label="Petugas"><b>${esc(x.nama)}</b></td>${sesi ? '' : `<td data-label="Sesi" class="angka">${angka(x.sesi)}</td>`}<td data-label="Produk" class="angka">${angka(x.produk)}</td>
      <td data-label="Rak"><small>${esc((x.rak || []).join(', '))}</small></td><td data-label="Hitung ulang beda" class="angka">${angka(x.ulang_beda)}</td><td data-label="Dikoreksi admin" class="angka">${angka(x.koreksi)}</td>
      <td data-label="Ketelitian" class="angka"><span class="chip ${x.akurasi >= 98 ? 'hijau' : x.akurasi >= 90 ? 'oranye' : 'merah'}">${angka(x.akurasi)}%</span></td><td data-label="Terakhir">${waktu(x.terakhir)}</td>
      <td><button class="tombol kecil kedua" data-rinci="${x.petugas}" data-nama="${esc(x.nama)}">Rincian</button></td></tr>`).join('') : `<tr><td colspan="9" class="kosong">Belum ada hitungan.</td></tr>`}</tbody></table></div>`;
  isi.onclick = async e => {
    const b = e.target.closest('[data-rinci]'); if (!b) return;
    let r; try { r = await rpc('so_petugas_rinci', { p_petugas: b.dataset.rinci, p_sesi: sesi }); } catch (er) { return toast(pesanGalat(er), 'galat'); }
    const HASIL = { salah_ulang: ['Salah (hitung ulang beda)', 'merah'], salah_koreksi: ['Salah (dikoreksi admin)', 'merah'], benar_ulang: ['Benar (dicek ulang)', 'hijau'], terverifikasi: ['Terverifikasi', 'hijau'], menunggu: ['Menunggu verifikasi', ''] };
    modal({ judul: `Hitungan ${b.dataset.nama}`, ukuran: 'besar', isi: `<div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Waktu</th><th>Sesi</th><th>Rak</th><th>Produk</th><th class="angka">Fisik</th><th class="angka">Sistem</th><th>Hasil</th></tr></thead><tbody>
      ${r.map(x => `<tr><td data-label="Waktu">${waktu(x.waktu)}</td><td data-label="Sesi">${esc(x.sesi)}</td><td data-label="Rak">${esc(x.rak)}</td><td data-label="Produk">${esc(x.produk)}${x.putaran > 1 ? ' <small>(hitung ulang)</small>' : ''}</td>
        <td data-label="Fisik" class="angka">${angka(x.fisik)}</td><td data-label="Sistem" class="angka">${angka(x.sistem)}</td><td data-label="Hasil"><span class="chip ${HASIL[x.hasil][1]}">${HASIL[x.hasil][0]}</span></td></tr>`).join('')}</tbody></table></div>`,
      tombol: [{ teks: 'Unduh', kelas: 'kedua', aksi: () => { unduhData(`Hitungan SO ${b.dataset.nama}`, [{ label: 'Waktu', nilai: x => waktu(x.waktu) }, { label: 'Sesi', nilai: x => x.sesi }, { label: 'Rak', nilai: x => x.rak }, { label: 'Kode', nilai: x => x.kode }, { label: 'Produk', nilai: x => x.produk }, { label: 'Fisik', nilai: x => Number(x.fisik), t: 'angka' }, { label: 'Sistem', nilai: x => Number(x.sistem), t: 'angka' }, { label: 'Hasil', nilai: x => HASIL[x.hasil][0] }], r); return false; } }, { teks: 'Tutup' }] });
  };
}

function unduhLaporan(d) {
  const s = d.sesi, baris = [];
  d.produk.forEach(p => (p.item?.length ? p.item : [null]).forEach(i => baris.push({ p, i })));
  unduhData(`Stok Opname ${s.no}`, [
    { label: 'Kode', nilai: r => r.p.kode }, { label: 'Produk', nilai: r => r.p.nama }, { label: 'Kategori', nilai: r => r.p.kategori || '' }, { label: 'Rak', nilai: r => r.p.rak },
    { label: 'Batch', nilai: r => r.i?.no_batch || '' }, { label: 'ED', nilai: r => r.i?.ed || '' }, { label: 'Petugas', nilai: r => r.p.petugas || '' },
    { label: 'Sistem', t: 'angka', nilai: r => r.i ? Number(r.i.sistem) : Number(r.p.sistem) }, { label: 'Fisik', t: 'angka', nilai: r => r.i ? Number(r.i.final) : null },
    { label: 'Selisih', t: 'angka', jml: true, nilai: r => r.i ? Number(r.i.final) - Number(r.i.sistem) : null },
    { label: 'Nilai Selisih', t: 'uang', jml: true, nilai: r => r.i ? (Number(r.i.final) - Number(r.i.sistem)) * Number(r.i.hpp || 0) : null },
    { label: 'Penyebab', nilai: r => r.i?.penyebab || '' }, { label: 'Catatan', nilai: r => r.i?.catatan || '' }, { label: 'Status', nilai: r => STATUS_PRODUK[r.p.status]?.[0] || r.p.status },
  ], baris);
}

export const bisaHitungSO = () => bisa('persediaan.so_hitung') || bisa('persediaan.opname');
