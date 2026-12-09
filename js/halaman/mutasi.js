// Multi Outlet: Permintaan Mutasi, Mutasi Keluar (kirim), Mutasi Masuk (terima).
// Alur: outlet peminta mengajukan permintaan -> outlet asal mengirim (stok keluar, "dalam perjalanan") -> outlet tujuan menerima (stok masuk).
import { rute, sb, S, bisa } from '../inti.js?v=1.40.0';
import { esc, angka, tanggal, waktu, toast, modal, konfirmasi, pesanGalat, judulHalaman } from '../ui.js?v=1.40.0';
import { rutekanDokumen, barisTotal, chipStatus, infoProduk, cetakDokumen } from '../dokumen.js?v=1.40.0';

const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const awalBulan = () => hariIni().slice(0, 8) + '01';
const outletLain = o => o.id !== S.pengguna.outlet_id && o.aktif !== false;
const kirimKe = (jenis, ruteTujuan, data) => { sessionStorage.setItem('prefill:' + jenis, JSON.stringify(data)); location.hash = `#/${ruteTujuan}/baru`; };
const ringkasQty = it => barisTotal([['Jenis barang', angka(new Set(it.map(r => r.produk_id)).size)], ['Total jumlah (satuan dasar)', angka(it.reduce((a, r) => a + Number(r.qty || 0), 0)), true]]);
const kolomSatuan = { f: 'satuan_dasar', label: 'Satuan', tipe: 'info', tampil: r => esc(r._p?.satuanDasar || '') };
const LABEL_MUTASI = { posting: ['Dalam perjalanan', 'oranye'], selesai: ['Diterima', 'hijau'] };

async function stokSaya(ids) {
  if (!ids.length) return {};
  const { data, error } = await sb.from('stok_produk').select('produk_id,qty').eq('outlet_id', S.pengguna.outlet_id).in('produk_id', [...new Set(ids)]);
  if (error) throw error;
  return Object.fromEntries((data || []).map(s => [s.produk_id, Number(s.qty || 0)]));
}

// ===================== Permintaan Mutasi (outlet peminta) =====================
rutekanDokumen({
  jenis: 'permintaan_mutasi', rute: 'outlet/permintaan', judul: 'Permintaan Mutasi', satuan: 'Permintaan Mutasi', judulCetak: 'PERMINTAAN MUTASI BARANG',
  remah: 'Multi Outlet / Permintaan Mutasi', tabel: 'permintaan_mutasi', tabelItem: 'permintaan_mutasi_item', fk: 'permintaan_id', kunci: 'outlet.permintaan',
  stok: false, tanpaBatch: true, cariSupplier: false,
  statusOpsi: ['draft', 'diajukan', 'diproses', 'selesai', 'ditolak', 'batal'], selectDaftar: '*, pemberi:outlet_pemberi_id(nama)',
  daftarKolom: [{ label: 'Diminta ke', nilai: r => esc(r.pemberi?.nama || '-') },
    { label: 'Keterangan', nilai: r => esc(r.status === 'ditolak' ? 'Ditolak: ' + (r.alasan_tolak || '') : r.catatan || '') }],
  header: [
    { f: 'tanggal', label: 'Tanggal', tipe: 'tanggal', wajib: true },
    { f: 'outlet_pemberi_id', label: 'Minta ke Outlet', tipe: 'ref', ref: 'outlet', refKolom: 'id,nama,aktif', saring: outletLain, wajib: true },
    { f: 'catatan', label: 'Catatan', tipe: 'area' },
  ],
  item: [{ f: 'produk', label: 'Produk', tipe: 'produk' }, { f: 'qty', label: 'Jumlah (satuan dasar)', tipe: 'angka' }, kolomSatuan, { f: 'catatan', label: 'Catatan', tipe: 'teks' }],
  itemBaru: () => ({ qty: 1 }), gabung: false, fokus: 'qty',
  validasi: (h, it) => it.some(r => !(r.qty > 0)) ? 'Jumlah setiap barang harus lebih dari 0.' : null,
  total: (h, it) => ringkasQty(it), ttdKiri: 'Peminta', ttdKanan: 'Apoteker Penanggung Jawab',
  infoHeader: async h => {
    if (!h.id) return '<p class="pesan" style="margin:12px 0 0">Simpan draft lalu tekan <b>Ajukan ke Outlet</b>. Outlet yang diminta akan melihatnya di menu Mutasi Keluar.</p>';
    let html = h.status === 'ditolak' ? `<div class="pesan galat" style="margin:12px 0 0">Ditolak: ${esc(h.alasan_tolak || '')}</div>` : '';
    const { data } = await sb.from('mutasi_outlet').select('id,no,status,diterima').eq('permintaan_id', h.id).order('id');
    if (data?.length) html += `<p style="margin:12px 0 0">Mutasi: ${data.map(m => `<b>${esc(m.no)}</b> ${chipStatus(m.status, { labelStatus: LABEL_MUTASI })}${m.status === 'posting' ? ` <a href="#/outlet/mutasi_masuk">terima di Mutasi Masuk</a>` : ''}`).join(' · ')}</p>`;
    return html;
  },
  aksiEkstra: [
    { teks: 'Ajukan ke Outlet', kelas: '', ikon: 'panah', jika: (st, b) => b && st.status === 'draft', fn: async (st, a) => {
      if (!st.items.length) throw new Error('Belum ada barang.');
      const id = await a.simpan();
      const { error } = await sb.rpc('ubah_status_dok', { p_jenis: 'permintaan_mutasi', p_id: id, p_status: 'diajukan' });
      if (error) { toast(pesanGalat(error), 'galat'); location.hash = `#/outlet/permintaan/${id}`; return; }
      toast('Permintaan diajukan', 'sukses');
      if (location.hash.endsWith('/' + id)) a.tampilUlang(); else location.hash = `#/outlet/permintaan/${id}`;
    } },
    { teks: 'Batalkan Permintaan', kelas: 'bahaya', jika: (st, b) => b && st.status === 'diajukan', fn: async (st, a) => {
      if (!await konfirmasi('Batalkan permintaan', `Batalkan <b>${esc(st.header.no)}</b>?`, 'Batalkan')) return;
      const { error } = await sb.rpc('batal_dok', { p_jenis: 'permintaan_mutasi', p_id: st.header.id }); if (error) throw error; toast('Dibatalkan'); a.tampilUlang();
    } },
  ],
});

// ===================== Mutasi Keluar (outlet asal) =====================
export const CFG_MUTASI = {
  jenis: 'mutasi', rute: 'outlet/mutasi', judul: 'Mutasi Keluar', satuan: 'Mutasi Antar Outlet', judulCetak: 'SURAT JALAN MUTASI BARANG', remah: 'Multi Outlet / Mutasi Keluar',
  tabel: 'mutasi_outlet', tabelItem: 'mutasi_outlet_item', fk: 'mutasi_id', kunci: 'outlet.mutasi', stok: true, cariSupplier: false, labelStatus: LABEL_MUTASI,
  labelPosting: 'Simpan & Kirim',
  pesanPosting: 'Setelah dikirim, stok outlet ini langsung berkurang dan barang berstatus <b>dalam perjalanan</b> sampai diterima outlet tujuan. Barang yang batch-nya otomatis dipilihkan dari ED terdekat yang belum kedaluwarsa. Lanjutkan?',
  statusOpsi: ['draft', 'posting', 'selesai', 'batal'], selectDaftar: '*, tujuan:outlet_tujuan_id(nama), permintaan:permintaan_id(no)',
  daftarKolom: [{ label: 'Ke Outlet', nilai: r => esc(r.tujuan?.nama || '-') }, { label: 'Permintaan', nilai: r => esc(r.permintaan?.no || '-') },
    { label: 'Diterima', nilai: r => r.diterima ? esc(`${waktu(r.diterima)} · ${r.diterima_nama || ''}`) : '-' }],
  header: [
    { f: 'tanggal', label: 'Tanggal', tipe: 'tanggal', wajib: true },
    { f: 'gudang_id', label: 'Dari Gudang', tipe: 'ref', ref: 'gudang', refKolom: 'id,nama,outlet_id', saring: o => o.outlet_id === S.pengguna.outlet_id, ubahBatch: true, bantu: 'Kosongkan untuk semua gudang outlet ini.' },
    { f: 'outlet_tujuan_id', label: 'Ke Outlet', tipe: 'ref', ref: 'outlet', refKolom: 'id,nama,aktif', saring: outletLain, wajib: true },
    { f: 'gudang_tujuan_id', label: 'Ke Gudang', tipe: 'ref', ref: 'gudang', refKolom: 'id,nama,outlet_id', saring: (o, h) => o.outlet_id === h.outlet_tujuan_id, bantu: 'Kosongkan untuk gudang utama outlet tujuan.' },
    { f: 'catatan', label: 'Catatan', tipe: 'area' },
  ],
  headerTambahan: ['permintaan_id'], filterBatch: h => ({ gudang_id: h.gudang_id || undefined }),
  item: [
    { f: 'produk', label: 'Produk', tipe: 'produk' }, { f: 'batch', label: 'Batch', tipe: 'batch', kosong: '— otomatis (ED terdekat) —' },
    { f: 'qty', label: 'Jumlah (satuan dasar)', tipe: 'angka' }, kolomSatuan,
    { f: 'qty_terima', label: 'Diterima', tipe: 'info', cetak: false, tampil: r => r.qty_terima == null ? '-' : `${angka(r.qty_terima)}${r.alasan_selisih ? `<br><small style="color:var(--merah,#c33)">${esc(r.alasan_selisih)}</small>` : ''}` },
  ],
  batchOtomatis: false, itemBaru: () => ({ qty: 1 }), gabung: false,
  validasi: (h, it) => it.some(r => !(r.qty > 0)) ? 'Jumlah setiap barang harus lebih dari 0.' : null,
  total: (h, it) => ringkasQty(it), ttdKiri: 'Pengirim', ttdKanan: 'Penerima',
  infoHeader: async h => {
    let html = '';
    if (h.permintaan_id) {
      const { data: p } = await sb.from('permintaan_mutasi').select('no,catatan').eq('id', h.permintaan_id).maybeSingle();
      if (p) html += `<p style="margin:12px 0 0">Dari permintaan <b>${esc(p.no)}</b>${p.catatan ? ' · ' + esc(p.catatan) : ''}</p>`;
    }
    if (h.status === 'posting') html += '<p class="pesan peringatan" style="margin:12px 0 0">Barang dalam perjalanan. Stok baru masuk ke outlet tujuan setelah mereka menekan <b>Terima</b> di menu Mutasi Masuk.</p>';
    if (h.status === 'selesai') html += `<p class="pesan sukses" style="margin:12px 0 0">Diterima ${esc(waktu(h.diterima))} oleh ${esc(h.diterima_nama || '')}${h.catatan_terima ? ' · ' + esc(h.catatan_terima) : ''}</p>`;
    return html;
  },
  atasDaftar: permintaanMasuk,
};
rutekanDokumen(CFG_MUTASI);

// Permintaan dari outlet lain yang ditujukan ke outlet ini (tampil di atas daftar Mutasi Keluar)
async function permintaanMasuk(w) {
  const { data, error } = await sb.from('permintaan_mutasi').select('id,no,tanggal,status,catatan,outlet_id,peminta:outlet_id(nama),item:permintaan_mutasi_item(produk_id,qty,catatan)')
    .eq('outlet_pemberi_id', S.pengguna.outlet_id).in('status', ['diajukan', 'diproses']).order('tanggal').order('id');
  if (error) throw error;
  if (!data.length) { w.innerHTML = ''; return; }
  const boleh = bisa('outlet.mutasi');
  w.innerHTML = `<div class="pesan peringatan" style="margin:0 0 12px"><b>Permintaan masuk (${data.length})</b>
    <div class="bungkus-tabel" style="margin-top:8px"><table class="tabel kartu-hp"><thead><tr><th>Nomor</th><th>Tanggal</th><th>Dari Outlet</th><th class="angka">Barang</th><th>Status</th><th></th></tr></thead><tbody>
    ${data.map((p, i) => `<tr><td data-label="Nomor"><b>${esc(p.no)}</b></td><td data-label="Tanggal">${tanggal(p.tanggal)}</td><td data-label="Dari">${esc(p.peminta?.nama || '')}</td>
      <td data-label="Barang" class="angka">${angka(p.item.length)}</td><td data-label="Status">${chipStatus(p.status)}</td>
      <td style="white-space:nowrap"><button class="tombol kedua kecil" data-lihat="${i}">Lihat</button>${boleh ? ` <button class="tombol kecil" data-buat="${i}">Buat Mutasi</button>${p.status === 'diajukan' ? ` <button class="tombol bahaya kecil" data-tolak="${i}">Tolak</button>` : ''}` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  w.onclick = async e => {
    const b = e.target.closest('[data-lihat],[data-buat],[data-tolak]'); if (!b) return;
    const p = data[b.dataset.lihat ?? b.dataset.buat ?? b.dataset.tolak];
    try {
      if (b.dataset.buat !== undefined) return kirimKe('mutasi', 'outlet/mutasi', { header: { outlet_tujuan_id: p.outlet_id, permintaan_id: p.id, catatan: `Permintaan ${p.no}` }, items: p.item.map(r => ({ produk_id: r.produk_id, qty: Number(r.qty) })) });
      if (b.dataset.tolak !== undefined) {
        return modal({ judul: 'Tolak ' + p.no, ukuran: 'kecil', isi: `<label class="isian"><span>Alasan penolakan <i>*</i></span><textarea rows="3" data-alasan></textarea></label>`,
          tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Tolak Permintaan', kelas: 'bahaya', aksi: async m => {
            const alasan = m.querySelector('[data-alasan]').value.trim(); if (!alasan) throw new Error('Isi alasan penolakan.');
            const { error: er } = await sb.rpc('tolak_permintaan', { p_id: p.id, p_alasan: alasan }); if (er) throw er;
            toast('Permintaan ditolak'); permintaanMasuk(w);
          } }] });
      }
      const [info, stok] = await Promise.all([infoProduk(p.item.map(r => r.produk_id)), stokSaya(p.item.map(r => r.produk_id))]);
      modal({ judul: `Permintaan ${p.no}`, ukuran: 'besar', isi: `<p style="margin-top:0">Dari <b>${esc(p.peminta?.nama || '')}</b> · ${tanggal(p.tanggal)}${p.catatan ? ' · ' + esc(p.catatan) : ''}</p>
        <div class="bungkus-tabel"><table class="tabel"><thead><tr><th>Produk</th><th class="angka">Diminta</th><th class="angka">Stok di outlet ini</th><th>Catatan</th></tr></thead><tbody>
        ${p.item.map(r => { const s = stok[r.produk_id] || 0; return `<tr><td><b>${esc(info[r.produk_id]?.nama || '')}</b></td><td class="angka">${angka(r.qty)} ${esc(info[r.produk_id]?.satuanDasar || '')}</td>
          <td class="angka">${s < r.qty ? `<span class="chip merah">${angka(s)}</span>` : angka(s)}</td><td>${esc(r.catatan || '')}</td></tr>`; }).join('')}</tbody></table></div>`,
        tombol: [{ teks: 'Tutup', kelas: 'kedua' }] });
    } catch (er) { toast(pesanGalat(er), 'galat'); }
  };
}

// ===================== Mutasi Masuk (outlet tujuan) =====================
rute('outlet/mutasi_masuk', async el => {
  el.innerHTML = judulHalaman('Mutasi Masuk', 'Multi Outlet / Mutasi Masuk') +
    `<div class="kartu"><div class="alat-tabel">
      <select class="input" style="width:auto" data-status><option value="posting">Dalam perjalanan</option><option value="selesai">Sudah diterima</option><option value="batal">Dibatalkan pengirim</option><option value="">Semua</option></select>
      <label>Dari <input type="date" class="input" style="width:auto" data-dari value="${awalBulan()}"></label>
      <label>Sampai <input type="date" class="input" style="width:auto" data-sampai value="${hariIni()}"></label>
      <span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
      <p style="color:var(--teks-2);margin:0 0 10px" data-ket></p>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Nomor</th><th>Tanggal Kirim</th><th>Dari Outlet</th><th>Permintaan</th><th>Diterima</th><th>Status</th></tr></thead><tbody data-isi></tbody></table></div></div>`;
  let data = [];
  async function muat() {
    const isi = el.querySelector('[data-isi]'), st = el.querySelector('[data-status]').value;
    const tunggu = st === 'posting';
    el.querySelector('[data-dari]').parentElement.style.display = el.querySelector('[data-sampai]').parentElement.style.display = tunggu ? 'none' : '';
    el.querySelector('[data-ket]').textContent = tunggu ? 'Barang yang sudah dikirim outlet lain ke outlet ini. Cek barangnya, lalu buka dan tekan Terima supaya stok masuk.' : '';
    isi.innerHTML = '<tr><td class="kosong" colspan="6">Memuat...</td></tr>';
    let q = sb.from('mutasi_outlet').select('*, asal:outlet_id(nama), permintaan:permintaan_id(no)').eq('outlet_tujuan_id', S.pengguna.outlet_id).neq('status', 'draft')
      .order('tanggal', { ascending: false }).order('id', { ascending: false }).limit(300);
    if (st) q = q.eq('status', st);
    if (!tunggu) q = q.gte('tanggal', el.querySelector('[data-dari]').value).lte('tanggal', el.querySelector('[data-sampai]').value);
    const { data: d, error } = await q;
    if (error) { isi.innerHTML = `<tr><td class="kosong" colspan="6">${esc(pesanGalat(error))}</td></tr>`; return; }
    data = d;
    el.querySelector('[data-info]').textContent = `${angka(d.length)} mutasi`;
    isi.innerHTML = d.length ? d.map((r, i) => `<tr style="cursor:pointer" data-buka="${i}"><td data-label="Nomor"><b>${esc(r.no)}</b></td><td data-label="Tanggal">${tanggal(r.tanggal)}</td>
      <td data-label="Dari">${esc(r.asal?.nama || '')}</td><td data-label="Permintaan">${esc(r.permintaan?.no || '-')}</td>
      <td data-label="Diterima">${r.diterima ? esc(`${waktu(r.diterima)} · ${r.diterima_nama || ''}`) : '-'}</td><td data-label="Status">${chipStatus(r.status, { labelStatus: LABEL_MUTASI })}</td></tr>`).join('')
      : `<tr><td class="kosong" colspan="6">${tunggu ? 'Tidak ada barang dalam perjalanan ke outlet ini.' : 'Tidak ada mutasi pada rentang ini.'}</td></tr>`;
  }
  el.addEventListener('change', e => { if (e.target.matches('[data-status],[data-dari],[data-sampai]')) muat(); });
  el.addEventListener('click', e => { const tr = e.target.closest('[data-buka]'); if (tr) bukaMasuk(data[tr.dataset.buka], muat).catch(er => toast(pesanGalat(er), 'galat')); });
  muat();
});

async function bukaMasuk(d, muatUlang) {
  const { data: items, error } = await sb.from('mutasi_outlet_item').select('*').eq('mutasi_id', d.id).order('id');
  if (error) throw error;
  const info = await infoProduk(items.map(r => r.produk_id));
  for (const r of items) { r._p = info[r.produk_id]; r.batch = { no_batch: r.no_batch, ed: r.ed }; }
  const terima = d.status === 'posting' && bisa('outlet.mutasi_masuk');
  const sat = r => esc(r._p?.satuanDasar || '');
  const isi = `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${chipStatus(d.status, { labelStatus: LABEL_MUTASI })}
      <span>Dari <b>${esc(d.asal?.nama || '')}</b></span><span>Dikirim ${esc(waktu(d.diposting))}</span>${d.permintaan?.no ? `<span>Permintaan ${esc(d.permintaan.no)}</span>` : ''}</div>
    ${d.catatan ? `<p style="margin:0 0 10px">Catatan pengirim: ${esc(d.catatan)}</p>` : ''}
    ${terima ? '<p class="pesan" style="margin:0 0 10px">Cek fisik barang. Kalau ada yang kurang/pecah/rusak, ubah <b>Jumlah Diterima</b> dan isi alasannya. Selisihnya dicatat sebagai barang hilang/rusak.</p>' : ''}
    <div class="bungkus-tabel"><table class="tabel"><thead><tr><th>Produk</th><th>Batch / ED</th><th class="angka">Dikirim</th><th class="angka">Diterima</th>${terima ? '<th>Alasan selisih</th>' : '<th>Keterangan</th>'}</tr></thead><tbody>
    ${items.map((r, i) => `<tr><td><b>${esc(r._p?.nama || '')}</b></td><td>${esc(r.no_batch || '-')}${r.ed ? ' · ' + tanggal(r.ed) : ''}${r.konsinyasi ? ' <span class="chip">titipan</span>' : ''}</td>
      <td class="angka">${angka(r.qty)} ${sat(r)}</td>
      ${terima ? `<td class="angka"><input type="number" class="input" style="width:90px;text-align:right" min="0" max="${r.qty}" step="any" value="${r.qty}" data-qty="${i}"></td>
        <td><input class="input" style="min-width:160px" placeholder="mis. pecah, kurang" data-alasan="${i}"></td>`
      : `<td class="angka">${r.qty_terima == null ? '-' : angka(r.qty_terima)}</td><td>${esc(r.alasan_selisih || '')}</td>`}</tr>`).join('')}</tbody></table></div>
    ${terima ? '<label class="isian" style="margin-top:12px"><span>Catatan penerimaan</span><input class="input" data-catatan placeholder="opsional"></label>'
      : d.diterima ? `<p style="margin:12px 0 0">Diterima ${esc(waktu(d.diterima))} oleh ${esc(d.diterima_nama || '')}${d.catatan_terima ? ' · ' + esc(d.catatan_terima) : ''}</p>` : ''}`;
  const tombol = [{ teks: 'Tutup', kelas: 'kedua' }, { teks: 'Cetak', kelas: 'kedua', aksi: async () => { await cetakDokumen(CFG_MUTASI, { header: d, items }); return false; } }];
  if (terima) tombol.push({ teks: 'Terima Barang', aksi: async m => {
    const p = items.map((r, i) => {
      const q = Number(m.querySelector(`[data-qty="${i}"]`).value), al = m.querySelector(`[data-alasan="${i}"]`).value.trim();
      if (!(q >= 0) || q > Number(r.qty)) throw new Error(`Jumlah diterima ${r._p?.nama || ''} harus antara 0 dan ${angka(r.qty)}.`);
      if (q < Number(r.qty) && !al) throw new Error(`Isi alasan selisih untuk ${r._p?.nama || ''}.`);
      return { id: r.id, qty_terima: q, alasan_selisih: al || null };
    });
    const kurang = p.filter((x, i) => x.qty_terima < Number(items[i].qty)).length;
    if (!await konfirmasi('Terima barang', `Terima <b>${esc(d.no)}</b>? Stok outlet ini akan bertambah${kurang ? `, dan selisih ${kurang} barang dicatat hilang/rusak` : ''}. Tidak bisa diubah lagi.`, 'Ya, terima', '')) return false;
    const { error: er } = await sb.rpc('terima_mutasi', { p_id: d.id, p_item: p, p_catatan: m.querySelector('[data-catatan]').value.trim() || null });
    if (er) throw er;
    toast('Barang diterima, stok sudah masuk', 'sukses'); hapusCacheTunggu(); muatUlang();
  } });
  modal({ judul: 'Mutasi ' + d.no, ukuran: 'besar', isi, tombol });
}

// ===================== Jumlah yang menunggu (untuk lonceng & peringatan) =====================
let tunggu = null, tungguWaktu = 0, tungguOutlet = null;
export const bolehLihatMutasi = () => bisa('outlet.mutasi') || bisa('outlet.mutasi_masuk');
const hapusCacheTunggu = () => { tunggu = null; };
export function hitungMutasiTunggu() {
  if (tunggu && tungguOutlet === S.pengguna.outlet_id && Date.now() - tungguWaktu < 60000) return tunggu;
  tungguWaktu = Date.now(); tungguOutlet = S.pengguna.outlet_id;
  tunggu = (async () => {
    const o = S.pengguna.outlet_id;
    const [m, p] = await Promise.all([
      bisa('outlet.mutasi_masuk') ? sb.from('mutasi_outlet').select('id', { count: 'exact', head: true }).eq('outlet_tujuan_id', o).eq('status', 'posting') : { count: 0 },
      bisa('outlet.mutasi') ? sb.from('permintaan_mutasi').select('id', { count: 'exact', head: true }).eq('outlet_pemberi_id', o).eq('status', 'diajukan') : { count: 0 },
    ]);
    if (m.error || p.error) throw m.error || p.error;
    return { masuk: m.count || 0, permintaan: p.count || 0 };
  })();
  tunggu.catch(() => { tunggu = null; });
  return tunggu;
}
export async function bannerMutasi() {
  if (!bolehLihatMutasi()) return '';
  const j = await hitungMutasiTunggu().catch(() => null);
  if (!j || !(j.masuk || j.permintaan)) return '';
  return `<div class="pesan peringatan" style="margin:0 0 12px">${[
    j.masuk ? `<a href="#/outlet/mutasi_masuk"><b>${j.masuk} mutasi masuk</b></a> menunggu diterima` : '',
    j.permintaan ? `<a href="#/outlet/mutasi"><b>${j.permintaan} permintaan mutasi</b></a> dari outlet lain belum diproses` : ''].filter(Boolean).join(' · ')}</div>`;
}
