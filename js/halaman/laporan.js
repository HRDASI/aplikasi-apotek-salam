// Laporan (penjualan, pembelian, persediaan), Analisis (pareto, pembelian, harga).
import { rute, S, bisa } from '../inti.js?v=1.43.0';
import { ikon } from '../menu.js?v=1.43.0';
import { esc, angka, rupiah, tanggal, pesanGalat, judulHalaman, konfirmasi, toast } from '../ui.js?v=1.43.0';
import { rpc, hariIni, geserHari, barPeriode, tabelHtml, halamanLaporan, grafikBatang, grafikGaris, isiHari } from '../tabel.js?v=1.43.0';
import { GOLONGAN } from './master.js?v=1.43.0';
import { labaRugi } from './akuntansi.js?v=1.43.0';
import { ambilKonfig } from './pengaturan.js?v=1.43.0';

const laba = () => bisa('keuangan.laba');
const jml = (a, f) => a.reduce((x, r) => x + Number(r[f] || 0), 0);
const namaGol = g => (GOLONGAN.find(x => x[0] === g) || [, g])[1];
const kLaba = () => laba() ? [{ l: 'HPP', n: r => r.hpp, t: 'uang', jml: true }, { l: 'Laba Kotor', n: r => r.laba, t: 'uang', jml: true }, { l: 'Margin', n: r => Number(r.netto) ? Math.round(r.laba / r.netto * 1000) / 10 : null, t: 'persen' }] : [];

// ================= Laporan Penjualan =================
const KEL = [['hari', 'Per hari', 'Tanggal'], ['bulan', 'Per bulan', 'Bulan'], ['jam', 'Per jam', 'Jam'], ['kasir', 'Per kasir', 'Kasir'], ['shift', 'Per shift', 'Shift'], ['pelanggan', 'Per pelanggan', 'Pelanggan'], ['dokter', 'Per dokter', 'Dokter'], ['sales', 'Per sales/pelayan', 'Sales'], ['pelayanan', 'Per jenis pelayanan', 'Pelayanan']];
const ITEM = [['produk', 'Per produk', 'Produk'], ['kategori', 'Per kategori', 'Kategori'], ['golongan', 'Per golongan', 'Golongan']];
const jual = k => p => rpc('lap_penjualan', { ...p, p_kelompok: k });
const label = (k, v) => k === 'hari' ? tanggal(v) : k === 'golongan' ? namaGol(v) : v;
rute('laporan/penjualan', halamanLaporan({ judul: 'Laporan Penjualan', remah: 'Laporan / Laporan Penjualan', tab: [
  ...KEL.map(([k, l, h]) => ({ k, l, muat: jual(k), kolom: () => [{ l: h, n: r => label(k, r.label) }, { l: 'Transaksi', n: r => r.trx, t: 'angka', jml: true }, { l: 'Penjualan', n: r => r.bruto, t: 'uang', jml: true }, { l: 'Retur', n: r => r.retur, t: 'uang', jml: true }, { l: 'Netto', n: r => r.netto, t: 'uang', jml: true }, ...kLaba()],
    grafik: (g, d) => ['hari', 'bulan', 'jam'].includes(k) ? grafikGaris(g, d.map(r => ({ label: label(k, r.label), nilai: Number(r.netto) }))) : grafikBatang(g, [...d].sort((a, b) => b.netto - a.netto).map(r => ({ label: r.label, nilai: Number(r.netto) }))) })),
  ...ITEM.map(([k, l, h]) => ({ k, l, muat: jual(k), ket: 'Setelah diskon dan retur; belum termasuk jasa dan pembulatan.', kolom: () => [...(k === 'produk' ? [{ l: 'Kode', n: r => r.kode }] : []), { l: h, n: r => label(k, r.label) }, { l: 'Transaksi', n: r => r.trx, t: 'angka' }, { l: 'Jumlah', n: r => r.qty, t: 'angka' }, { l: 'Netto', n: r => r.netto, t: 'uang', jml: true }, ...kLaba()],
    grafik: (g, d) => grafikBatang(g, d.map(r => ({ label: label(k, r.label), nilai: Number(r.netto) }))) })),
  { k: 'metode', l: 'Per metode bayar', muat: jual('metode'), ket: 'Uang diterima saat transaksi, sebelum retur.', kolom: [{ l: 'Metode', n: r => r.label }, { l: 'Transaksi', n: r => r.trx, t: 'angka' }, { l: 'Jumlah', n: r => r.netto, t: 'uang', jml: true }], grafik: (g, d) => grafikBatang(g, d.map(r => ({ label: r.label, nilai: Number(r.netto) }))) },
] }));

// ================= Laporan Pembelian =================
const beli = k => p => rpc('lap_pembelian', { ...p, p_kelompok: k });
const kBeli = h => [{ l: h, n: r => r.label }, { l: 'Faktur', n: r => r.faktur, t: 'angka', jml: true }, { l: 'Pembelian', n: r => r.total, t: 'uang', jml: true }, { l: 'PPN', n: r => r.ppn, t: 'uang', jml: true }, { l: 'Retur', n: r => r.retur, t: 'uang', jml: true }, { l: 'Netto', n: r => r.netto, t: 'uang', jml: true }];
rute('laporan/pembelian', halamanLaporan({ judul: 'Laporan Pembelian', remah: 'Laporan / Laporan Pembelian', tab: [
  ...[['supplier', 'Per supplier', 'Supplier'], ['hari', 'Per tanggal faktur', 'Tanggal'], ['bulan', 'Per bulan', 'Bulan'], ['faktur', 'Per faktur', 'No. Faktur']].map(([k, l, h]) => ({ k, l, muat: beli(k), kolom: kBeli(h).map((c, i) => i || k !== 'hari' ? c : { ...c, n: r => tanggal(r.label) }), grafik: k === 'supplier' ? (g, d) => grafikBatang(g, [...d].sort((a, b) => b.netto - a.netto).map(r => ({ label: r.label, nilai: Number(r.netto) }))) : null })),
  { k: 'produk', l: 'Per produk', muat: beli('produk'), ket: 'Nilai = HPP termasuk PPN.', kolom: [{ l: 'Produk', n: r => r.label }, { l: 'Faktur', n: r => r.faktur, t: 'angka' }, { l: 'Jumlah', n: r => r.qty, t: 'angka' }, { l: 'Nilai', n: r => r.total, t: 'uang', jml: true }, { l: 'HPP terakhir', n: r => r.terakhir, t: 'uang' }] },
] }));

// ================= Laporan Persediaan =================
const stok = p => rpc('lap_persediaan', p);
const kStok = [{ l: 'Kode', n: r => r.kode }, { l: 'Produk', n: r => r.label }, { l: 'Kategori', n: r => r.kategori }];
rute('laporan/persediaan', halamanLaporan({ judul: 'Laporan Persediaan', remah: 'Laporan / Laporan Persediaan', tab: [
  { k: 'nilai', l: 'Nilai stok saat ini', muat: async p => (await stok(p)).filter(r => Number(r.stok) !== 0), ket: 'Posisi sekarang. Barang titipan tidak dihitung nilainya.', kolom: [...kStok, { l: 'Stok', n: r => r.stok, t: 'angka' }, { l: 'Satuan', n: r => r.satuan }, { l: 'Titipan', n: r => r.titipan, t: 'angka' }, { l: 'Nilai (HPP)', n: r => r.nilai, t: 'uang', jml: true }] },
  { k: 'mutasi', l: 'Mutasi stok periode', muat: async p => (await stok(p)).filter(r => Number(r.awal) || Number(r.masuk) || Number(r.keluar)), kolom: [...kStok, { l: 'Awal', n: r => r.awal, t: 'angka' }, { l: 'Masuk', n: r => r.masuk, t: 'angka' }, { l: 'Keluar', n: r => r.keluar, t: 'angka' }, { l: 'Akhir', n: r => r.akhir, t: 'angka' }, { l: 'Satuan', n: r => r.satuan }] },
  { k: 'ed', l: 'Urut kedaluwarsa', muat: async p => (await stok(p)).filter(r => r.ed && Number(r.stok) > 0).sort((a, b) => a.ed < b.ed ? -1 : 1), kolom: [...kStok, { l: 'ED terdekat', n: r => r.ed, t: 'tgl' }, { l: 'Stok', n: r => r.stok, t: 'angka' }, { l: 'Nilai', n: r => r.nilai, t: 'uang', jml: true }] },
  { k: 'mati', l: 'Tidak terjual di periode', muat: async p => (await stok(p)).filter(r => Number(r.stok) > 0 && Number(r.terjual) <= 0).sort((a, b) => b.nilai - a.nilai), kolom: [...kStok, { l: 'Stok', n: r => r.stok, t: 'angka' }, { l: 'Nilai', n: r => r.nilai, t: 'uang', jml: true }, { l: 'Terakhir terjual', n: r => r.jual_akhir ? tanggal(r.jual_akhir) : 'Belum pernah' }] },
] }));

// ================= Analisis =================
// Kelas ABC: A = penyumbang 80% pertama, B = 15% berikutnya, C = sisanya (dipakai Pareto & Saran order)
function hitungPareto(rows, f = 'netto') {
  const d = rows.filter(r => Number(r[f]) > 0).sort((a, b) => b[f] - a[f]), t = jml(d, f); let k = 0;
  return d.map(r => { const sebelum = k / t; k += Number(r[f]); return { ...r, porsi: Math.round(r[f] / t * 1000) / 10, kum: Math.round(k / t * 1000) / 10, kelas: sebelum < .8 ? 'A' : sebelum < .95 ? 'B' : 'C' }; });
}
const chipKelas = k => k ? `<span class="chip ${{ A: 'hijau', B: 'oranye', C: '' }[k]}">${k}</span>` : '<span style="color:var(--teks-2)">–</span>';
rute('analisis/pareto', halamanLaporan({ judul: 'Analisis Pareto (ABC)', remah: 'Analisis / Pareto', periode: '90', tab: [['netto', 'Berdasarkan omzet'], ['qty', 'Berdasarkan jumlah'], ...[['laba', 'Berdasarkan laba']]].map(([f, l]) => ({ k: f, l, ket: 'A = penyumbang 80% pertama, B = 15% berikutnya, C = sisanya.', muat: async p => {
  if (f === 'laba' && !laba()) throw new Error('Analisis laba perlu akses Laba & HPP');
  return hitungPareto(await rpc('lap_penjualan', { ...p, p_kelompok: 'produk' }), f);
}, kolom: [{ l: 'Kelas', n: r => r.kelas, h: r => chipKelas(r.kelas) }, { l: 'Produk', n: r => r.label }, { l: 'Jumlah', n: r => r.qty, t: 'angka' }, { l: f === 'laba' ? 'Laba' : 'Omzet', n: r => r[f === 'laba' ? 'laba' : 'netto'], t: 'uang', jml: true }, { l: 'Porsi', n: r => r.porsi, t: 'persen' }, { l: 'Kumulatif', n: r => r.kum, t: 'persen' }] })) }));

rute('analisis/pembelian', halamanLaporan({ judul: 'Analisis Pembelian', remah: 'Analisis / Pembelian', periode: '90', tab: [
  { k: 'saran', l: 'Saran order', ket: 'Kebutuhan 30 hari dari rata-rata penjualan di periode, dikurangi stok (atau sampai stok maksimum bila diisi). Terjual/bln = rata-rata per hari × 30. Pareto = kelas omzet di periode yang sama (A 80% pertama, B 15% berikutnya, C sisanya).', muat: async p => {
    const hari = Math.round((new Date(p.p_sampai) - new Date(p.p_dari)) / 864e5) + 1;
    const [st, jl] = await Promise.all([stok(p), rpc('lap_penjualan', { ...p, p_kelompok: 'produk' }).catch(() => null)]);
    const kelas = {}; if (jl) for (const r of hitungPareto(jl.filter(x => x.produk_id))) kelas[r.produk_id] = r.kelas;
    return st.map(r => { const rata = Math.max(0, r.terjual) / hari, target = Number(r.stok_maks) > 0 ? Number(r.stok_maks) : Math.max(rata * 30, Number(r.stok_min)); return { ...r, rata: Math.round(rata * 100) / 100, bulan: Math.round(rata * 30 * 10) / 10, kelas: jl ? kelas[r.produk_id] || null : null, cukup: rata > 0 ? Math.floor(Math.max(0, r.stok) / rata) : null, saran: Math.ceil(Math.max(0, target - r.stok)) }; })
      .filter(r => r.saran > 0 && (r.rata > 0 || Number(r.stok_min) > 0) && (r.stok <= r.stok_min || (r.cukup !== null && r.cukup < 14))).sort((a, b) => (a.cukup ?? 999) - (b.cukup ?? 999));
  }, kolom: [...kStok.slice(0, 2), { l: 'Stok', n: r => r.stok, t: 'angka' }, { l: 'Terjual/hari', n: r => r.rata, t: 'angka' }, { l: 'Terjual/bln', n: r => r.bulan, t: 'angka' }, { l: 'Pareto', n: r => r.kelas, h: r => chipKelas(r.kelas) }, { l: 'Cukup (hari)', n: r => r.cukup, t: 'angka' }, { l: 'Saran order', n: r => r.saran, t: 'angka' }, { l: 'Satuan', n: r => r.satuan }] },
  { k: 'harga', l: 'Bandingkan harga supplier', muat: async p => { const d = await rpc('lap_pembelian', { ...p, p_kelompok: 'harga' }), m = {}; for (const r of d) m[r.produk_id] = Math.min(m[r.produk_id] ?? Infinity, r.terakhir); return d.map(r => ({ ...r, murah: Number(r.terakhir) === m[r.produk_id] })); }, ket: 'Semua per satuan dasar, dari faktur terakhir. Harga asli = harga faktur sebelum diskon. Setelah diskon = dikurangi diskon barang dan diskon faktur (belum PPN). Harga terakhir = HPP termasuk PPN, diskon, dan bonus.',
    kolom: [{ l: 'Produk', n: r => r.label }, { l: 'Supplier', n: r => r.supplier }, { l: 'Harga asli/satuan', n: r => r.asli, t: 'uang' }, { l: 'Harga setelah diskon', n: r => r.jadi, t: 'uang' }, { l: 'Harga terakhir', n: r => r.terakhir, t: 'uang' }, { l: '', n: r => r.murah ? 'Termurah' : '', h: r => r.murah ? '<span class="chip hijau">✓ Termurah</span>' : '' }, { l: 'Termurah', n: r => r.termurah, t: 'uang' }, { l: 'Termahal', n: r => r.termahal, t: 'uang' }, { l: 'Beli terakhir', n: r => r.tgl, t: 'tgl' }, { l: 'Jumlah', n: r => r.qty, t: 'angka' }] },
] }));

// Saran harga = harga beli × (1 + margin saran), dibulatkan naik ke Rp 500. Terapkan: Purchase / Pemilik (akses.harga_setuju).
const bulat500 = v => Math.ceil(Math.round(v * 100) / 100 / 500) * 500;
const bolehHarga = () => bisa('akses.harga_setuju');
const pilihHarga = new Set();
async function terapkanHarga(rows, ctx) {
  rows = rows.filter(r => r.beda);
  if (!rows.length) return toast('Tidak ada harga yang perlu diubah', 'galat');
  const daftar = rows.slice(0, 8).map(r => `<li><b>${esc(r.label)}</b>: ${rupiah(r.harga_jual)} → <b>${rupiah(r.saran)}</b> <small>(margin ${angka(r.margin_saran)}%)</small></li>`).join('');
  if (!await konfirmasi('Terapkan harga jual', `Harga jual ${rows.length} produk akan diganti sesuai saran:<ul style="margin:8px 0;padding-left:18px">${daftar}${rows.length > 8 ? `<li>… dan ${rows.length - 8} produk lain</li>` : ''}</ul>Perubahan tercatat di Log Aktivitas.`, 'Terapkan', '')) return;
  try {
    const n = await rpc('terapkan_harga_jual', { p_items: rows.map(r => ({ produk_id: r.produk_id, harga: r.saran })) });
    toast(`Harga jual ${n} produk diperbarui`);
    for (const r of rows) pilihHarga.delete(r.produk_id);
    ctx.muat();
  } catch (e) { toast(pesanGalat(e), 'galat'); }
}
const nPilih = ctx => { const b = ctx.el.querySelector('[data-n-pilih]'); if (b) b.textContent = pilihHarga.size; const t = ctx.el.querySelector('[data-terapkan-pilih]'); if (t) t.disabled = !pilihHarga.size; };
rute('analisis/harga', halamanLaporan({ judul: 'Analisis Harga', remah: 'Analisis / Harga', tab: [
  { k: 'margin', l: 'Margin terendah', ket: 'Margin = (jual - beli) / beli, beli sudah termasuk PPN. Saran harga dibulatkan naik ke Rp 500. Posisi sekarang, tanggal tidak berpengaruh.' }, { k: 'naik', l: 'Harga beli naik', ket: 'Dibanding pembelian sebelumnya. Saran harga dibulatkan naik ke Rp 500.' }].map(t => ({ ...t, muat: async p => {
    const [d, k] = await Promise.all([rpc('analisis_harga', { p_outlet: p.p_outlet }), ambilKonfig()]), s = Number(k.persediaan.margin_saran_persen || 20);
    pilihHarga.clear();
    const r = d.map(x => { const saran = x.harga_beli > 0 ? bulat500(x.harga_beli * (1 + s / 100)) : null; return { ...x, saran, margin_saran: saran ? Math.round((saran - x.harga_beli) / x.harga_beli * 1000) / 10 : null, beda: saran !== null && Number(saran) !== Number(x.harga_jual) }; });
    return t.k === 'naik' ? r.filter(x => Number(x.naik) > 0).sort((a, b) => b.naik - a.naik) : r.filter(x => x.margin !== null);
  },
  kolom: () => [
    ...(bolehHarga() ? [{ l: '', th: '<input type="checkbox" data-pilih-semua aria-label="Pilih semua">', hanyaLayar: true, h: r => r.beda ? `<input type="checkbox" data-pilih-harga="${r.produk_id}" aria-label="Pilih ${esc(r.label)}">` : '' }] : []),
    { l: 'Kode', n: r => r.kode }, { l: 'Produk', n: r => r.label }, ...(t.k === 'naik' ? [{ l: 'Beli sebelumnya', n: r => r.beli_lalu, t: 'uang' }] : []), { l: 'Harga beli', n: r => r.harga_beli, t: 'uang' }, ...(t.k === 'naik' ? [{ l: 'Naik', n: r => r.naik, t: 'persen' }] : []),
    { l: 'Harga jual', n: r => r.harga_jual, t: 'uang' }, { l: 'Margin', n: r => r.margin, t: 'persen' }, { l: 'Saran harga', n: r => r.saran, t: 'uang' }, { l: 'Margin saran', n: r => r.margin_saran, t: 'persen' },
    ...(bolehHarga() ? [{ l: '', th: 'Aksi', hanyaLayar: true, h: r => r.beda ? `<button type="button" class="tombol kecil" data-terapkan="${r.produk_id}">Terapkan</button>` : '<span class="chip hijau">Sesuai</span>' }] : [])],
  alat: () => bolehHarga() ? `<button type="button" class="tombol kecil" data-terapkan-pilih disabled>Terapkan terpilih (<b data-n-pilih>0</b>)</button>` : '',
  setelah: ctx => { const ada = new Set(ctx.data.filter(r => r.beda).map(r => r.produk_id)); for (const id of [...pilihHarga]) if (!ada.has(id)) pilihHarga.delete(id); ctx.el.querySelectorAll('[data-pilih-harga]').forEach(c => { c.checked = pilihHarga.has(Number(c.dataset.pilihHarga)); }); nPilih(ctx); },
  ubah: (e, ctx) => {
    if (e.target.matches('[data-pilih-harga]')) { const id = Number(e.target.dataset.pilihHarga); e.target.checked ? pilihHarga.add(id) : pilihHarga.delete(id); nPilih(ctx); }
    if (e.target.matches('[data-pilih-semua]')) { ctx.el.querySelectorAll('[data-pilih-harga]').forEach(c => { c.checked = e.target.checked; const id = Number(c.dataset.pilihHarga); c.checked ? pilihHarga.add(id) : pilihHarga.delete(id); }); nPilih(ctx); }
  },
  klik: (e, ctx) => {
    const b = e.target.closest('[data-terapkan]'); if (b) return terapkanHarga(ctx.data.filter(r => r.produk_id === Number(b.dataset.terapkan)), ctx);
    if (e.target.closest('[data-terapkan-pilih]')) terapkanHarga(ctx.data.filter(r => pilihHarga.has(r.produk_id)), ctx);
  } })) }));
