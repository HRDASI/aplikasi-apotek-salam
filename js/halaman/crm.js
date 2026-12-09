// CRM: Profil Pelanggan, Pengingat Obat Rutin (refill), Segmen Pelanggan, Kirim WA, Template Pesan.
// Pesan disusun di server (crm_pesan): persetujuan WA dicek, nama obat keras/OKT disamarkan, riwayat dicatat.
import { rute, sb, bisa } from '../inti.js?v=1.32.3';
import { UJI } from '../config.js?v=1.32.3';
import { ikon } from '../menu.js?v=1.32.3';
import { esc, angka, rupiah, tanggal, waktu, toast, modal, konfirmasi, pesanGalat, judulHalaman, unduhCSV } from '../ui.js?v=1.32.3';
import { halamanCrud } from '../crud.js?v=1.32.3';

const noWA = t => { const n = String(t || '').replace(/\D/g, ''); return n.startsWith('0') ? '62' + n.slice(1) : n.startsWith('8') ? '62' + n : n; };
const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const tambahHari = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const umur = d => { if (!d) return ''; const l = new Date(d), s = new Date(); let u = s.getFullYear() - l.getFullYear(); if (s < new Date(s.getFullYear(), l.getMonth(), l.getDate())) u--; return u; };
const chipWA = r => r.wa ? '<span class="chip hijau" title="Setuju menerima WhatsApp">WA ✓</span>' : '<span class="chip" title="Belum setuju menerima WhatsApp">WA belum</span>';
const linkProfil = (id, nama) => bisa('crm.profil') ? `<a href="#/crm/profil/${id}"><b>${esc(nama)}</b></a>` : `<b>${esc(nama)}</b>`;
const SEGMEN = [
  ['semua', 'Semua', 'Semua pelanggan aktif.'], ['baru', 'Baru', 'Pertama kali belanja (atau didaftarkan) bulan ini.'],
  ['setia', 'Setia', 'Belanja 3 kali atau lebih dalam 30 hari terakhir.'], ['jarang', 'Mulai jarang', 'Terakhir datang 30–60 hari lalu.'],
  ['hilang', 'Hilang', 'Tidak datang lebih dari 60 hari.'], ['ultah', 'Ulang tahun bulan ini', 'Tanggal lahir di bulan ini.'],
  ['stamp', 'Stamp hampir penuh', 'Member yang kurang 1–2 stamp lagi untuk hadiah.'],
];
const TEMPLATE_SEGMEN = { ultah: 'ulang_tahun', jarang: 'jarang', hilang: 'jarang', stamp: 'stamp' };
const JENIS_TEMPLATE = [['refill', 'Pengingat obat rutin'], ['ulang_tahun', 'Ulang tahun'], ['jarang', 'Lama tidak mampir'], ['stamp', 'Stamp member'], ['stok', 'Stok datang'], ['umum', 'Umum']];
const STATUS_REFILL = { diingatkan: ['Sudah diingatkan', 'teal'], tidak_jadi: ['Tidak jadi', 'merah'], tunda: ['Ditunda', 'oranye'] };

async function rpc(nama, arg) { const { data, error } = await sb.rpc(nama, arg); if (error) throw error; return data; }
async function ambilTemplate() { const { data, error } = await sb.from('crm_template').select('*').eq('aktif', true).order('id'); if (error) throw error; return data; }

// Buka WhatsApp: jendela dibuka dulu (sebelum menunggu server) supaya tidak diblokir browser.
async function bukaWA(arg) {
  if (UJI) { toast('Kirim WA dimatikan di aplikasi uji', 'galat'); return null; }
  const w = window.open('', '_blank');
  try {
    const h = await rpc('crm_pesan', { ...arg, p_kirim: true });
    const url = `https://wa.me/${noWA(h.telp)}?text=${encodeURIComponent(h.teks)}`;
    if (w) { w.opener = null; w.location.href = url; } else { toast('Izinkan jendela pop-up untuk membuka WhatsApp', 'galat'); return null; }
    return h;
  } catch (e) { w?.close(); throw e; }
}

// Jendela kirim WA untuk satu pelanggan (dari profil / refill)
export async function modalKirim({ pelanggan_id, produk_id = null, jenis = null, selesai }) {
  const tpl = await ambilTemplate();
  if (!tpl.length) return toast('Belum ada template pesan. Tambahkan di CRM → Template Pesan.', 'galat');
  const awal = tpl.find(t => t.jenis === jenis) || tpl.find(t => t.jenis === 'umum') || tpl[0];
  let pratinjau;
  modal({ judul: 'Kirim WhatsApp', isi: `<div data-info style="margin-bottom:8px"></div>
      <label class="isian"><span>Template</span><select data-tpl>${tpl.map(t => `<option value="${t.id}" ${t.id === awal.id ? 'selected' : ''}>${esc(t.nama)}</option>`).join('')}</select></label>
      <label class="isian"><span>Isi pesan (boleh diubah)</span><textarea data-teks rows="8"></textarea></label>
      <small style="color:var(--teks-2)">WhatsApp terbuka dengan pesan ini. Tekan tombol kirim di WhatsApp.</small>`,
    saatBuka: m => {
      const muat = async () => {
        try {
          pratinjau = await rpc('crm_pesan', { p_pelanggan: pelanggan_id, p_template: Number(m.querySelector('[data-tpl]').value), p_produk: produk_id, p_kirim: false });
          m.querySelector('[data-teks]').value = pratinjau.teks;
          m.querySelector('[data-info]').innerHTML = `<b>${esc(pratinjau.nama)}</b> · ${esc(pratinjau.telp || 'nomor HP belum diisi')} ${pratinjau.wa ? '' : '<div class="pesan galat" style="margin:8px 0 0">Pelanggan ini <b>belum setuju</b> menerima WhatsApp. Tanyakan dulu, lalu centang persetujuan di Profil Pelanggan.</div>'}`;
        } catch (e) { toast(pesanGalat(e), 'galat'); }
      };
      m.querySelector('[data-tpl]').onchange = muat; muat();
    },
    tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Buka WhatsApp', aksi: async m => {
      const h = await bukaWA({ p_pelanggan: pelanggan_id, p_template: Number(m.querySelector('[data-tpl]').value), p_produk: produk_id, p_teks: m.querySelector('[data-teks]').value });
      if (!h) return false;
      toast('WhatsApp dibuka, riwayat tercatat', 'sukses'); selesai?.();
    } }] });
}

// ===================== Profil Pelanggan =====================
rute('crm/profil', async (el, [id]) => id ? profil(el, Number(id)) : daftarPelanggan(el));

async function daftarPelanggan(el) {
  el.innerHTML = judulHalaman('Profil Pelanggan', 'CRM / Profil Pelanggan') + `<div class="kartu"><div class="alat-tabel">
      <div class="cari">${ikon('cari')}<input class="input" placeholder="Cari nama, no. HP, atau kode pelanggan..." data-q></div><span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
    <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Pelanggan</th><th>No. HP</th><th class="angka">Kunjungan</th><th>Terakhir datang</th><th>Member</th><th>WA</th></tr></thead><tbody data-isi></tbody></table></div></div>`;
  const q = el.querySelector('[data-q]');
  let jeda;
  const muat = async () => {
    const isi = el.querySelector('[data-isi]');
    isi.innerHTML = '<tr><td class="kosong" colspan="6">Memuat...</td></tr>';
    try {
      const d = (await rpc('crm_segmen', { p_segmen: 'semua', p_cari: q.value.trim() || null })).slice(0, 100);
      el.querySelector('[data-info]').textContent = q.value.trim() ? `${angka(d.length)} ditemukan` : '100 pelanggan terakhir datang';
      isi.innerHTML = d.length ? d.map(r => `<tr style="cursor:pointer" data-buka="${r.id}"><td data-label="Pelanggan"><b>${esc(r.nama)}</b>${r.kode ? `<br><small style="color:var(--teks-2)">${esc(r.kode)}</small>` : ''}</td>
        <td data-label="HP">${esc(r.telp || '-')}</td><td data-label="Kunjungan" class="angka">${angka(r.kunjungan)}</td><td data-label="Terakhir">${r.terakhir ? tanggal(r.terakhir) : '-'}</td>
        <td data-label="Member">${r.member ? `<span class="chip teal">Member · ${angka(r.stamp)} stamp</span>` : '-'}</td><td data-label="WA">${chipWA(r)}</td></tr>`).join('')
        : '<tr><td class="kosong" colspan="6">Tidak ada pelanggan.</td></tr>';
    } catch (e) { isi.innerHTML = `<tr><td class="kosong" colspan="6">${esc(pesanGalat(e))}</td></tr>`; }
  };
  q.addEventListener('input', () => { clearTimeout(jeda); jeda = setTimeout(muat, 300); });
  el.addEventListener('click', e => { const tr = e.target.closest('[data-buka]'); if (tr) location.hash = `#/crm/profil/${tr.dataset.buka}`; });
  muat();
}

async function profil(el, id) {
  let d;
  try { d = await rpc('crm_profil', { p_id: id }); } catch (e) { el.innerHTML = `<div class="pesan galat">${esc(pesanGalat(e))}</div>`; return; }
  const p = d.pelanggan, r = d.rekap, nom = d.nominal, bolehKirim = bisa('crm.kirim') || bisa('crm.refill');
  const kotak = (l, v) => `<div class="kartu" style="margin:0;padding:12px 14px;flex:1;min-width:130px"><small style="color:var(--teks-2)">${esc(l)}</small><div style="font-size:20px;font-weight:800">${v}</div></div>`;
  const bagian = (judul, isi, aksi = '') => `<div class="kartu"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><h3 style="margin:0">${esc(judul)}</h3><span style="margin-left:auto">${aksi}</span></div>${isi}</div>`;
  const tabel = (kepala, baris, kosong) => baris.length ? `<div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr>${kepala.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${baris.join('')}</tbody></table></div>` : `<p style="color:var(--teks-2);margin:0">${esc(kosong)}</p>`;
  el.innerHTML = judulHalaman(p.nama, 'CRM / Profil Pelanggan', `<a class="tombol kedua" href="#/crm/profil">${ikon('kiri')} Daftar</a>${bolehKirim ? `<button class="tombol" data-kirim>Kirim WA</button>` : ''}`) +
    `<div class="kartu"><div style="display:flex;flex-wrap:wrap;gap:6px 24px">
      <div><small style="color:var(--teks-2)">Kode</small><br><b>${esc(p.kode || '-')}</b></div>
      <div><small style="color:var(--teks-2)">No. HP</small><br><b>${esc(p.telp || '-')}</b>${p.telp ? ` <a href="tel:${esc(p.telp)}" title="Telepon">📞</a>` : ''}</div>
      <div><small style="color:var(--teks-2)">Lahir</small><br><b>${p.tgl_lahir ? `${tanggal(p.tgl_lahir)} (${umur(p.tgl_lahir)} th)` : '-'}</b></div>
      <div><small style="color:var(--teks-2)">Jenis kelamin</small><br><b>${p.jenis_kelamin === 'L' ? 'Laki-laki' : p.jenis_kelamin === 'P' ? 'Perempuan' : '-'}</b></div>
      <div><small style="color:var(--teks-2)">Kategori</small><br><b>${esc(p.kategori || '-')}</b></div>
      <div><small style="color:var(--teks-2)">Member</small><br>${p.member ? `<span class="chip teal">${esc(p.kode || 'Member')} · ${angka(p.stamp)} stamp</span>` : '<b>Bukan member</b>'}</div>
      ${p.alamat ? `<div style="flex-basis:100%"><small style="color:var(--teks-2)">Alamat</small><br>${esc(p.alamat)}</div>` : ''}
      ${p.alergi ? `<div style="flex-basis:100%"><span class="chip merah">Alergi: ${esc(p.alergi)}</span></div>` : ''}
      ${p.catatan ? `<div style="flex-basis:100%"><small style="color:var(--teks-2)">Catatan</small><br>${esc(p.catatan)}</div>` : ''}</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--garis,#e5e7eb)">
        <label class="cek" style="margin:0"><input type="checkbox" data-wa ${p.wa_setuju ? 'checked' : ''} ${bolehKirim || bisa('crm.profil') ? '' : 'disabled'}> Setuju menerima WhatsApp dari apotek${p.wa_setuju ? ` <small>(sejak ${tanggal(p.wa_setuju)})</small>` : ' <small>(tanyakan dulu)</small>'}</label>
        <label class="cek" style="margin:0"><input type="checkbox" data-tanpa ${p.wa_tanpa_obat ? 'checked' : ''}> Sembunyikan nama obat di WA</label></div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">${kotak('Kunjungan', angka(r.kunjungan))}${kotak('30 hari terakhir', angka(r.kunjungan_30) + 'x')}
      ${nom ? kotak('Total belanja', rupiah(r.total)) + kotak('Rata-rata per nota', rupiah(r.rata || 0)) : ''}${kotak('Pertama datang', r.pertama ? tanggal(r.pertama) : '-')}${kotak('Terakhir datang', r.terakhir ? tanggal(r.terakhir) : '-')}</div>
    ${bagian('Obat yang sering dibeli', tabel(['Produk', 'Kali beli', 'Terakhir'], d.sering.map(x => `<tr><td data-label="Produk"><b>${esc(x.nama)}</b></td><td data-label="Kali">${angka(x.kali)}x</td><td data-label="Terakhir">${tanggal(x.terakhir)}</td></tr>`), 'Belum ada pembelian tercatat atas nama pelanggan ini.'))}
    ${bagian('Catatan CRM', `<form data-form-catatan style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><select class="input" name="jenis" style="width:auto"><option value="catatan">Catatan</option><option value="telepon">Telepon</option><option value="kunjungan">Kunjungan</option></select>
        <input class="input" name="isi" style="flex:1;min-width:200px" placeholder="mis. minta dikabari kalau stok madu besar datang" maxlength="1000"><button class="tombol">Simpan</button></form>` +
      tabel(['Waktu', 'Jenis', 'Isi', 'Oleh'], d.catatan.map(x => `<tr><td data-label="Waktu">${waktu(x.waktu)}</td><td data-label="Jenis">${esc(x.jenis)}</td><td data-label="Isi">${esc(x.isi)}</td><td data-label="Oleh">${esc(x.pengguna_nama || '')}</td></tr>`), 'Belum ada catatan.'))}
    ${bagian('Riwayat WhatsApp', tabel(['Waktu', 'Jenis', 'Pesan', 'Oleh'], d.kirim.map(x => `<tr><td data-label="Waktu">${waktu(x.waktu)}</td><td data-label="Jenis">${esc(x.jenis)}</td><td data-label="Pesan" style="white-space:pre-line;max-width:420px">${esc(x.isi)}</td><td data-label="Oleh">${esc(x.pengguna_nama || '')}</td></tr>`), 'Belum pernah dikirimi pesan dari CRM.'))}
    ${bagian('Pelayanan & Resep', tabel(['Tanggal', 'Jenis', 'Keterangan'], d.pelayanan.map(x => `<tr><td data-label="Tanggal">${tanggal(x.tanggal)}</td><td data-label="Jenis">${esc(x.jenis)}</td><td data-label="Ket">${esc(x.ket || '')}</td></tr>`), 'Belum ada catatan pelayanan.'))}
    ${bagian('Nota terakhir', tabel(['Nomor', 'Waktu', 'Outlet', 'Barang', ...(nom ? ['Total'] : [])], d.nota.map(x => `<tr><td data-label="Nomor"><b>${esc(x.no)}</b></td><td data-label="Waktu">${waktu(x.waktu)}</td><td data-label="Outlet">${esc(x.outlet || '')}</td><td data-label="Barang">${angka(x.item)}</td>${nom ? `<td data-label="Total">${rupiah(x.total)}</td>` : ''}</tr>`), 'Belum ada nota.'))}`;
  const ulang = () => profil(el, id);
  el.querySelector('[data-kirim]')?.addEventListener('click', () => modalKirim({ pelanggan_id: id, selesai: ulang }).catch(e => toast(pesanGalat(e), 'galat')));
  const atur = async () => {
    try { await rpc('crm_atur_wa', { p_pelanggan: id, p_setuju: el.querySelector('[data-wa]').checked, p_tanpa_obat: el.querySelector('[data-tanpa]').checked }); toast('Tersimpan', 'sukses'); ulang(); }
    catch (e) { toast(pesanGalat(e), 'galat'); ulang(); }
  };
  el.querySelector('[data-wa]').onchange = atur; el.querySelector('[data-tanpa]').onchange = atur;
  el.querySelector('[data-form-catatan]').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try { await rpc('crm_tambah_catatan', { p_pelanggan: id, p_isi: f.isi.value, p_jenis: f.jenis.value }); toast('Catatan tersimpan', 'sukses'); ulang(); } catch (er) { toast(pesanGalat(er), 'galat'); }
  };
  return p.nama;
}

// ===================== Pengingat Obat Rutin =====================
rute('crm/refill', async el => {
  el.innerHTML = judulHalaman('Pengingat Obat Rutin', 'CRM / Pengingat Obat Rutin', `<button class="tombol kedua" data-csv>${ikon('unduh')} Unduh</button>`) +
    `<div class="kartu"><div class="alat-tabel">
      <label>Habis dalam <select class="input" style="width:auto" data-hari><option value="3">3 hari</option><option value="5" selected>5 hari</option><option value="7">7 hari</option><option value="14">14 hari</option></select></label>
      <label class="cek" style="margin:0"><input type="checkbox" data-semua> Tampilkan juga yang ditunda/tidak jadi</label>
      <span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
      <p style="color:var(--teks-2);margin:0 0 10px">Perkiraan dari <b>pemakaian per hari</b> (produk bertanda Obat rutin di Master Produk) atau dari <b>kebiasaan</b> beli pelanggan (minimal 3 kali beli produk yang sama). Pelanggan yang membeli lagi otomatis hilang dari daftar.</p>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Pelanggan</th><th>Obat</th><th>Beli terakhir</th><th>Perkiraan habis</th><th>Status</th><th></th></tr></thead><tbody data-isi></tbody></table></div></div>`;
  let data = [];
  const muat = async () => {
    const isi = el.querySelector('[data-isi]');
    isi.innerHTML = '<tr><td class="kosong" colspan="6">Memuat...</td></tr>';
    try { data = await rpc('crm_refill_daftar', { p_hari: Number(el.querySelector('[data-hari]').value), p_semua: el.querySelector('[data-semua]').checked }); }
    catch (e) { isi.innerHTML = `<tr><td class="kosong" colspan="6">${esc(pesanGalat(e))}</td></tr>`; return; }
    el.querySelector('[data-info]').textContent = `${angka(data.length)} pengingat`;
    const bisaUbah = bisa('crm.refill');
    isi.innerHTML = data.length ? data.map((r, i) => {
      const s = STATUS_REFILL[r.status];
      return `<tr><td data-label="Pelanggan">${linkProfil(r.pelanggan_id, r.nama)}<br><small style="color:var(--teks-2)">${esc(r.telp || 'tanpa no. HP')}</small> ${chipWA(r)}</td>
        <td data-label="Obat"><b>${esc(r.produk)}</b><br><small style="color:var(--teks-2)">${r.dasar === 'pemakaian' ? 'pemakaian per hari' : `kebiasaan · ${angka(r.kali_beli)}x beli, tiap ±${angka(r.jarak_hari)} hari`}</small></td>
        <td data-label="Beli terakhir">${tanggal(r.terakhir)}<br><small style="color:var(--teks-2)">${angka(r.qty_terakhir)} ${esc(r.satuan || '')}</small></td>
        <td data-label="Perkiraan habis">${tanggal(r.perkiraan_habis)}<br><span class="chip ${r.sisa_hari < 0 ? 'merah' : r.sisa_hari <= 2 ? 'oranye' : ''}">${r.sisa_hari < 0 ? `lewat ${-r.sisa_hari} hari` : r.sisa_hari === 0 ? 'hari ini' : `${r.sisa_hari} hari lagi`}</span></td>
        <td data-label="Status">${s ? `<span class="chip ${s[1]}">${s[0]}</span><br><small style="color:var(--teks-2)">${r.status === 'tunda' && r.status_sampai ? 's.d. ' + tanggal(r.status_sampai) + ' · ' : ''}${esc(r.status_oleh || '')}</small>` : '<span class="chip">Belum</span>'}</td>
        <td style="white-space:nowrap">${r.wa ? `<button class="tombol kecil" data-wa="${i}">Kirim WA</button>` : r.telp ? `<a class="tombol kedua kecil" href="tel:${esc(r.telp)}">Telepon</a>` : ''}
          ${bisaUbah ? `<button class="tombol kedua kecil" data-status="${i}">Status</button>` : ''}</td></tr>`;
    }).join('') : '<tr><td class="kosong" colspan="6">Tidak ada obat rutin pelanggan yang hampir habis. 👍</td></tr>';
  };
  el.addEventListener('change', e => { if (e.target.matches('[data-hari],[data-semua]')) muat(); });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-csv]')) return unduhCSV('pengingat-obat-rutin', [{ label: 'Pelanggan', nilai: r => r.nama }, { label: 'No HP', nilai: r => r.telp || '' }, { label: 'Setuju WA', nilai: r => r.wa ? 'ya' : 'belum' },
      { label: 'Obat', nilai: r => r.produk }, { label: 'Beli terakhir', nilai: r => r.terakhir }, { label: 'Jumlah', nilai: r => r.qty_terakhir }, { label: 'Perkiraan habis', nilai: r => r.perkiraan_habis },
      { label: 'Sisa hari', nilai: r => r.sisa_hari }, { label: 'Status', nilai: r => STATUS_REFILL[r.status]?.[0] || 'Belum' }], data);
    const b = e.target.closest('[data-wa],[data-status]'); if (!b) return;
    const r = data[b.dataset.wa ?? b.dataset.status];
    if (b.dataset.wa !== undefined) return modalKirim({ pelanggan_id: r.pelanggan_id, produk_id: r.produk_id, jenis: 'refill', selesai: muat }).catch(er => toast(pesanGalat(er), 'galat'));
    modal({ judul: `${r.nama} · ${r.produk}`, ukuran: 'kecil', isi: `<label class="isian"><span>Status pengingat</span><select data-s>
        <option value="diingatkan">Sudah diingatkan (telepon/langsung)</option><option value="tunda">Tunda sampai tanggal...</option><option value="tidak_jadi">Tidak jadi / berhenti minum</option>${r.status ? '<option value="">Hapus status</option>' : ''}</select></label>
      <label class="isian" data-baris-tgl style="display:none"><span>Tunda sampai</span><input type="date" data-tgl value="${tambahHari(hariIni(), 7)}" min="${tambahHari(hariIni(), 1)}"></label>`,
      saatBuka: m => { const s = m.querySelector('[data-s]'); s.onchange = () => { m.querySelector('[data-baris-tgl]').style.display = s.value === 'tunda' ? '' : 'none'; }; },
      tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Simpan', aksi: async m => {
        const s = m.querySelector('[data-s]').value;
        await rpc('crm_ubah_refill', { p_pelanggan: r.pelanggan_id, p_produk: r.produk_id, p_status: s || null, p_sampai: s === 'tunda' ? m.querySelector('[data-tgl]').value : null });
        toast('Status tersimpan', 'sukses'); muat();
      } }] });
  });
  muat();
});

// ===================== Segmen Pelanggan =====================
rute('crm/segmen', async (el, [awal]) => {
  const aktifAwal = SEGMEN.some(s => s[0] === awal) ? awal : 'jarang';
  el.innerHTML = judulHalaman('Segmen Pelanggan', 'CRM / Segmen Pelanggan', `<button class="tombol kedua" data-csv>${ikon('unduh')} Unduh</button>${bisa('crm.kirim') ? '<button class="tombol" data-kirim-segmen>Kirim WA ke segmen ini</button>' : ''}`) +
    `<div class="kartu"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${SEGMEN.map(([k, l]) => `<a class="tombol kecil ${k === aktifAwal ? '' : 'kedua'}" href="#/crm/segmen/${k}">${esc(l)}</a>`).join('')}</div>
      <p style="color:var(--teks-2);margin:0 0 10px">${esc(SEGMEN.find(s => s[0] === aktifAwal)[2])}</p>
      <div class="alat-tabel"><div class="cari">${ikon('cari')}<input class="input" placeholder="Saring nama / no. HP..." data-q></div><span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
      <div class="bungkus-tabel"><table class="tabel kartu-hp" data-tabel></table></div></div>`;
  let data = [], jeda;
  const muat = async () => {
    const t = el.querySelector('[data-tabel]');
    t.innerHTML = '<tbody><tr><td class="kosong">Memuat...</td></tr></tbody>';
    try { data = await rpc('crm_segmen', { p_segmen: aktifAwal, p_cari: el.querySelector('[data-q]').value.trim() || null }); }
    catch (e) { t.innerHTML = `<tbody><tr><td class="kosong">${esc(pesanGalat(e))}</td></tr></tbody>`; return; }
    const nom = data.some(r => r.total !== null);
    el.querySelector('[data-info]').textContent = `${angka(data.length)} pelanggan · ${angka(data.filter(r => r.wa).length)} setuju WA`;
    t.innerHTML = `<thead><tr><th>Pelanggan</th><th>No. HP</th>${aktifAwal === 'ultah' ? '<th>Ulang tahun</th>' : ''}<th class="angka">Kunjungan</th><th class="angka">30 hari</th>${nom ? '<th class="angka">Total belanja</th>' : ''}<th>Terakhir datang</th><th>Member</th><th>WA</th></tr></thead>
      <tbody>${data.length ? data.map(r => `<tr><td data-label="Pelanggan">${linkProfil(r.id, r.nama)}</td><td data-label="HP">${esc(r.telp || '-')}</td>
        ${aktifAwal === 'ultah' ? `<td data-label="Ulang tahun">${tanggal(r.tgl_lahir)} (${umur(r.tgl_lahir) + 1} th)</td>` : ''}
        <td data-label="Kunjungan" class="angka">${angka(r.kunjungan)}</td><td data-label="30 hari" class="angka">${angka(r.kunjungan_30)}</td>${nom ? `<td data-label="Total" class="angka">${rupiah(r.total)}</td>` : ''}
        <td data-label="Terakhir">${r.terakhir ? `${tanggal(r.terakhir)} <small style="color:var(--teks-2)">(${angka(r.hari_absen)} hari)</small>` : '-'}</td>
        <td data-label="Member">${r.member ? `${angka(r.stamp)} stamp` : '-'}</td><td data-label="WA">${chipWA(r)}</td></tr>`).join('') : '<tr><td class="kosong" colspan="9">Tidak ada pelanggan di segmen ini.</td></tr>'}</tbody>`;
  };
  el.querySelector('[data-q]').addEventListener('input', () => { clearTimeout(jeda); jeda = setTimeout(muat, 300); });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-csv]')) unduhCSV('segmen-' + aktifAwal, [{ label: 'Kode', nilai: r => r.kode || '' }, { label: 'Nama', nilai: r => r.nama }, { label: 'No HP', nilai: r => r.telp || '' },
      { label: 'Setuju WA', nilai: r => r.wa ? 'ya' : 'belum' }, { label: 'Tgl lahir', nilai: r => r.tgl_lahir || '' }, { label: 'Kunjungan', nilai: r => r.kunjungan }, { label: 'Kunjungan 30 hari', nilai: r => r.kunjungan_30 },
      ...(data.some(r => r.total !== null) ? [{ label: 'Total belanja', nilai: r => r.total }] : []), { label: 'Terakhir datang', nilai: r => r.terakhir || '' }, { label: 'Member', nilai: r => r.member ? 'ya' : '' }, { label: 'Stamp', nilai: r => r.stamp }], data);
    if (e.target.closest('[data-kirim-segmen]')) location.hash = `#/crm/kirim/${aktifAwal}`;
  });
  muat();
});

// ===================== Kirim WA (per segmen) =====================
rute('crm/kirim', async (el, [awal]) => {
  const tpl = await ambilTemplate().catch(e => { toast(pesanGalat(e), 'galat'); return []; });
  const seg = SEGMEN.some(s => s[0] === awal) ? awal : 'ultah';
  const tplAwal = tpl.find(t => t.jenis === TEMPLATE_SEGMEN[seg]) || tpl.find(t => t.jenis === 'umum') || tpl[0];
  el.innerHTML = judulHalaman('Kirim WA', 'CRM / Kirim WA') + `<div class="kartu"><div class="form-grid">
      <label class="isian"><span>Segmen pelanggan</span><select data-seg>${SEGMEN.map(([k, l]) => `<option value="${k}" ${k === seg ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="isian"><span>Template</span><select data-tpl>${tpl.filter(t => t.jenis !== 'refill').map(t => `<option value="${t.id}" ${t.id === tplAwal?.id ? 'selected' : ''}>${esc(t.nama)}</option>`).join('')}</select></label>
      <label class="isian lebar"><span>Isi pesan (boleh diubah; {nama}, {stamp}, {sisa_stamp}, {apotek} diisi otomatis per pelanggan)</span><textarea data-isi-pesan rows="5"></textarea></label></div>
      <p class="pesan" style="margin:8px 0 0">Pesan dikirim <b>satu per satu</b>: tekan <b>Buka WA</b> di tiap baris, lalu tekan kirim di WhatsApp. Hanya pelanggan yang <b>setuju menerima WhatsApp</b> yang bisa dikirimi. Kirim secukupnya (mis. ≤30 per hari) supaya nomor WA apotek tidak dianggap spam.</p></div>
    <div class="kartu"><div class="alat-tabel"><span data-info style="color:var(--teks-2)"></span></div>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Pelanggan</th><th>No. HP</th><th>Terakhir datang</th><th>Status</th><th></th></tr></thead><tbody data-isi></tbody></table></div></div>`;
  const isiTpl = () => { const t = tpl.find(x => String(x.id) === el.querySelector('[data-tpl]').value); el.querySelector('[data-isi-pesan]').value = t?.isi || ''; };
  isiTpl();
  let data = [];
  const terkirim = new Set();
  const muat = async () => {
    const isi = el.querySelector('[data-isi]');
    isi.innerHTML = '<tr><td class="kosong" colspan="5">Memuat...</td></tr>';
    try { data = (await rpc('crm_segmen', { p_segmen: el.querySelector('[data-seg]').value, p_cari: null })).filter(r => r.telp); }
    catch (e) { isi.innerHTML = `<tr><td class="kosong" colspan="5">${esc(pesanGalat(e))}</td></tr>`; return; }
    const bisaKirim = data.filter(r => r.wa);
    el.querySelector('[data-info]').textContent = `${angka(bisaKirim.length)} pelanggan bisa dikirimi · ${angka(data.length - bisaKirim.length)} belum setuju WA (tidak ditampilkan)`;
    isi.innerHTML = bisaKirim.length ? bisaKirim.map(r => `<tr><td data-label="Pelanggan">${linkProfil(r.id, r.nama)}</td><td data-label="HP">${esc(r.telp)}</td><td data-label="Terakhir">${r.terakhir ? tanggal(r.terakhir) : '-'}</td>
      <td data-label="Status" data-st="${r.id}">${terkirim.has(r.id) ? '<span class="chip hijau">Dibuka</span>' : '-'}</td><td><button class="tombol kecil ${terkirim.has(r.id) ? 'kedua' : ''}" data-buka-wa="${r.id}">Buka WA</button></td></tr>`).join('')
      : '<tr><td class="kosong" colspan="5">Tidak ada pelanggan yang setuju menerima WhatsApp di segmen ini.</td></tr>';
  };
  el.querySelector('[data-seg]').onchange = () => { const s = el.querySelector('[data-seg]').value, t = tpl.find(x => x.jenis === TEMPLATE_SEGMEN[s]); if (t) { el.querySelector('[data-tpl]').value = t.id; isiTpl(); } muat(); };
  el.querySelector('[data-tpl]').onchange = isiTpl;
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-buka-wa]'); if (!b) return;
    const id = Number(b.dataset.bukaWa), teks = el.querySelector('[data-isi-pesan]').value;
    if (!teks.trim()) return toast('Isi pesan masih kosong', 'galat');
    b.disabled = true;
    try {
      const h = await bukaWA({ p_pelanggan: id, p_template: Number(el.querySelector('[data-tpl]').value) || null, p_produk: null, p_teks: teks });
      if (h) { terkirim.add(id); el.querySelector(`[data-st="${id}"]`).innerHTML = '<span class="chip hijau">Dibuka</span>'; b.classList.add('kedua'); }
    } catch (er) { toast(pesanGalat(er), 'galat'); } finally { b.disabled = false; }
  });
  muat();
});

// ===================== Template Pesan =====================
rute('crm/template', halamanCrud({
  judul: 'Template Pesan', remah: 'CRM / Template Pesan', tabel: 'crm_template', satuan: 'Template', kunciTulis: ['crm.template'], urut: 'id',
  kolom: [
    { f: 'nama', label: 'Nama', wajib: true },
    { f: 'jenis', label: 'Jenis', tipe: 'pilih', opsi: JENIS_TEMPLATE, wajib: true },
    { f: 'isi', label: 'Isi pesan', tipe: 'area', wajib: true, lebar: true, tampil: r => `<span style="white-space:pre-line">${esc(r.isi.length > 140 ? r.isi.slice(0, 140) + '…' : r.isi)}</span>`,
      bantu: 'Isian otomatis: {nama}, {obat}, {tanggal} (perkiraan habis), {stamp}, {sisa_stamp}, {apotek}, {telp_apotek}. Nama obat keras/OKT otomatis disamarkan jadi "obat rutin".' },
    { f: 'aktif', label: 'Aktif', tipe: 'bool' },
  ],
  cari: ['nama', 'isi'], filterAktif: true, bawaan: { jenis: 'umum', aktif: true },
}));
