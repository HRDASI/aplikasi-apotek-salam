// Dashboard monitor: ringkasan di Home (di bawah isi beranda) + blok Cashflow, Beban SDM, Monitor Belanja
// yang juga dipakai halaman Dashboard laptop. Tiap bagian tampil sesuai sub menu Dashboard di hak akses.
import { bisa, bisaSalahSatu } from '../inti.js?v=1.41.1';
import { esc, angka, rupiah, toast, pesanGalat } from '../ui.js?v=1.41.1';
import { rpc, PERIODE } from '../tabel.js?v=1.41.1';
import { grafikSeri, grafikKolom, grafikDonat, meter, WARNA } from '../grafik.js?v=1.41.1';

const bln = b => new Date(b + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
const blnPanjang = b => new Date(b + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const persen = (a, b) => b ? Math.round((a - b) / Math.abs(b) * 1000) / 10 : null;
const naik = (p, balik = false) => p === null ? '' : `<i class="${(p >= 0) !== balik ? 'naik' : 'turun'}">${p >= 0 ? '▲' : '▼'} ${angka(Math.abs(p))}%</i>`;
const ubin = (w, l, v, ket = '', url = '') => `<${url ? `a href="${url}"` : 'div'} class="bd-ubin ${w}"><small>${esc(l)}</small><b>${v}</b>${ket ? `<span>${ket}</span>` : ''}</${url ? 'a' : 'div'}>`;
const kartu = (judul, isi, url = '', ket = '') => `<div class="kartu bd-grafik"><div class="bd-judul"><span>${esc(judul)}</span>${url ? `<a href="${url}" aria-label="Buka ${esc(judul)}">›</a>` : ''}</div>${ket ? `<p class="bd-ket">${ket}</p>` : ''}<div class="bd-isi">${isi}</div></div>`;
const pesan = (w, t) => `<p class="bd-peringatan ${w}">${w === 'merah' ? '⚠️' : w === 'oranye' ? '⚡' : '✓'} ${t}</p>`;
export const AKSES = () => ({
  ringkas: bisaSalahSatu(['dashboard.umum', 'dashboard.penjualan']), jual: bisa('dashboard.penjualan'), kasir: bisa('dashboard.karyawan'), sedia: bisa('dashboard.persediaan'),
  kas: bisa('dashboard.keuangan') && bisa('keuangan.laba'), sdm: bisa('keuangan.laba') && bisaSalahSatu(['dashboard.keuangan', 'dashboard.karyawan']), beli: bisa('dashboard.pembelian'),
});

// ---------- Cashflow ----------
export function blokKas(d, g) {
  const b = d.bulanan || [], ini = b[b.length - 1] || { masuk: 0, keluar: 0 }, bersih = Number(ini.masuk) - Number(ini.keluar), saldo = Number(d.saldo), u14 = Number(d.utang_14);
  const per = [];
  if (u14 > 0 && saldo < u14) per.push(pesan('merah', `Saldo kas & bank ${rupiah(saldo)} <b>kurang ${rupiah(u14 - saldo)}</b> untuk membayar utang yang jatuh tempo 14 hari ke depan (${rupiah(u14)}).`));
  if (Number(d.utang_lewat) > 0) per.push(pesan('merah', `Ada utang lewat jatuh tempo ${rupiah(d.utang_lewat)}. <a href="#/keuangan/utang">Lihat utang</a>`));
  if (bersih < 0) per.push(pesan('oranye', `Bulan ini uang keluar lebih besar ${rupiah(-bersih)} daripada uang masuk.`));
  if (!per.length) per.push(pesan('hijau', 'Arus kas aman: saldo cukup untuk utang 14 hari ke depan.'));
  return `<div class="bd-strip empat">${ubin('biru', 'Saldo kas & bank', rupiah(saldo), '', '#/keuangan/akun_kas')}${ubin('hijau', 'Masuk bulan ini', rupiah(ini.masuk))}${ubin('merah', 'Keluar bulan ini', rupiah(ini.keluar))}${ubin('oranye', 'Utang jatuh tempo ≤ 14 hari', rupiah(u14), '', '#/keuangan/utang')}</div>${per.join('')}
    <div class="bd-dua">${kartu('Arus kas 12 bulan', g(x => grafikKolom(x, b.map(r => bln(r.bulan)), [{ nama: 'Masuk', warna: WARNA.hijau, data: b.map(r => Number(r.masuk)) }, { nama: 'Keluar', warna: WARNA.merah, data: b.map(r => Number(r.keluar)) }], rupiah, { garis: [{ nama: 'Saldo akhir', warna: WARNA.biru, data: b.map(r => Number(r.saldo)) }] })), '#/dashboard/keuangan')}
    ${kartu('Uang keluar bulan ini', g(x => grafikDonat(x, d.keluar_kat || [], rupiah, { tengah: 'Keluar' })), '#/keuangan/buku_kas')}</div>`;
}

// ---------- Beban SDM ----------
export function blokSdm(d, g) {
  const b = (d.bulanan || []).map(r => ({ ...r, po: Number(r.omzet) > 0 && r.sdm ? Number(r.sdm) / Number(r.omzet) * 100 : null, pl: Number(r.laba) > 0 && r.sdm ? Number(r.sdm) / Number(r.laba) * 100 : null }));
  const ada = b.filter(r => Number(r.sdm) > 0), akhir = ada[ada.length - 1], bo = Number(d.batas_omzet), bl = Number(d.batas_laba);
  if (!akhir) return pesan('oranye', 'Belum ada data gaji. Setelah gaji dihitung di menu <a href="#/gaji/hitung">Gaji Karyawan</a>, beban SDM tampil di sini.');
  const st = (v, bt) => v === null ? '' : v > bt ? 'merah' : v >= bt * .9 ? 'oranye' : 'hijau', per = [];
  if (akhir.po !== null && akhir.po > bo) per.push(pesan('merah', `Beban SDM ${blnPanjang(akhir.bulan)} <b>${angka(Math.round(akhir.po * 10) / 10)}% dari omzet</b>, di atas batas ideal ${angka(bo)}%.`));
  else if (akhir.po !== null && akhir.po >= bo * .9) per.push(pesan('oranye', `Beban SDM ${blnPanjang(akhir.bulan)} ${angka(Math.round(akhir.po * 10) / 10)}% dari omzet, mendekati batas ${angka(bo)}%.`));
  if (akhir.pl !== null && akhir.pl > bl) per.push(pesan('merah', `Beban SDM <b>${angka(Math.round(akhir.pl * 10) / 10)}% dari laba kotor</b>, di atas batas ideal ${angka(bl)}%.`));
  else if (akhir.pl !== null && akhir.pl >= bl * .9) per.push(pesan('oranye', `Beban SDM ${angka(Math.round(akhir.pl * 10) / 10)}% dari laba kotor, mendekati batas ${angka(bl)}%.`));
  if (!per.length) per.push(pesan('hijau', `Beban SDM ${blnPanjang(akhir.bulan)} masih di bawah batas ideal.`));
  const ps = v => v === null ? '-' : angka(Math.round(v * 10) / 10) + '%';
  return `<div class="bd-strip empat">${ubin('biru', `Gaji kotor ${bln(akhir.bulan)}`, rupiah(akhir.sdm), `${angka(akhir.orang)} orang${akhir.status === 'draf' ? ' · masih draf' : ''}`, '#/gaji/hitung')}${ubin(st(akhir.po, bo) || 'hijau', 'Dari omzet', ps(akhir.po), `batas ${angka(bo)}%`)}${ubin(st(akhir.pl, bl) || 'hijau', 'Dari laba kotor', ps(akhir.pl), `batas ${angka(bl)}%`)}${ubin('ungu', `Omzet ${bln(akhir.bulan)}`, rupiah(akhir.omzet))}</div>${per.join('')}
    ${kartu('Beban SDM 12 bulan (% omzet dan % laba kotor)', g(x => grafikSeri(x, b.map(r => bln(r.bulan)), [{ nama: '% omzet', warna: WARNA.teal, data: b.map(r => r.po === null ? null : Math.round(r.po * 10) / 10) }, { nama: '% laba kotor', warna: WARNA.oranye, data: b.map(r => r.pl === null ? null : Math.round(r.pl * 10) / 10) }], v => angka(v) + '%', { batas: [{ nilai: bo, nama: `Batas ${angka(bo)}% omzet`, warna: '#0e7d78' }, { nilai: bl, nama: `Batas ${angka(bl)}% laba`, warna: '#c97a00' }], sumbu: v => angka(v) + '%' })), '', 'Gaji kotor = gaji pokok + tunjangan dari menu Gaji. Batas ideal bisa diubah di Pengaturan → Konfigurasi.')}`;
}

// ---------- Monitor belanja ----------
const KELAS = { A: ['Kelas A (laris)', '#16ada6'], B: ['Kelas B (sedang)', '#4f9de0'], C: ['Kelas C (lambat)', '#f5a01a'], D: ['Tidak laku 90 hr', '#e5484d'] };
export let terlewatAkhir = [];
export function blokBelanja(d, g) {
  terlewatAkhir = d.terlewat || [];
  const bel = Number(d.belanja), modal = d.modal === null ? null : Number(d.modal), mampu = modal === null ? null : Math.round(modal * (1 + Number(d.toleransi) / 100)), hs = d.hari_stok === null ? null : Number(d.hari_stok), th = Number(d.target_hari), per = [];
  const kom = d.komposisi || [], totK = kom.reduce((a, r) => a + Number(r.nilai), 0), lambat = kom.filter(r => r.label === 'C' || r.label === 'D').reduce((a, r) => a + Number(r.nilai), 0);
  if (mampu !== null && bel > mampu) per.push(pesan('merah', `Belanja bulan ini <b>${rupiah(bel)}</b> sudah di atas kemampuan ${rupiah(mampu)} (modal terjual ${rupiah(modal)} + ${angka(d.toleransi)}%). Tahan belanja selain produk kelas A.`));
  else if (mampu !== null && mampu > 0 && bel >= mampu * .9) per.push(pesan('oranye', `Belanja bulan ini sudah ${angka(Math.round(bel / mampu * 100))}% dari kemampuan. Sisa ${rupiah(mampu - bel)}.`));
  if (hs !== null && hs > th) per.push(pesan('oranye', `Stok cukup untuk <b>${angka(hs)} hari</b>, di atas target ${angka(th)} hari. Kurangi belanja produk lambat (kelas C / tidak laku).`));
  if (totK > 0 && lambat / totK > .2) per.push(pesan('oranye', `${angka(Math.round(lambat / totK * 100))}% belanja bulan ini untuk produk lambat atau tidak laku 90 hari. Pastikan memang perlu.`));
  if (terlewatAkhir.length) per.push(pesan('merah', `<b>${angka(terlewatAkhir.length)} produk laris</b> stoknya habis ≤ 7 hari tetapi belum masuk Rencana / Pesanan Pembelian.`));
  const df = d.defecta;
  if (df && Number(df.jumlah) > 0) per.push(pesan('merah', `<b>${angka(df.jumlah)} barang di Defecta</b> belum dipesan${Number(df.tolak) ? `, ${angka(df.tolak)}× pelanggan ditolak` : ''}. <a href="#/persediaan/defecta">Buka Defecta</a>`));
  if (!per.length) per.push(pesan('hijau', 'Belanja tepat sasaran: masih dalam kemampuan dan produk laris tidak ada yang terlewat.'));
  const b = d.bulanan || [];
  return `<div class="bd-strip empat">${ubin('biru', 'Belanja bulan ini', rupiah(bel), '', '#/pembelian/faktur')}${ubin('hijau', 'Kemampuan belanja', mampu === null ? '-' : rupiah(mampu), mampu === null ? 'butuh data laba' : `modal terjual + ${angka(d.toleransi)}%`)}${ubin(hs !== null && hs > th ? 'oranye' : 'ungu', 'Stok cukup untuk', hs === null ? '-' : angka(hs) + ' hari', `target ≤ ${angka(th)} hari`)}${ubin(terlewatAkhir.length ? 'merah' : 'hijau', 'Laris belum dipesan', angka(terlewatAkhir.length), 'habis ≤ 7 hari')}</div>
    ${mampu !== null && mampu > 0 ? meter(bel, mampu, `belanja ${rupiah(bel)} dari kemampuan ${rupiah(mampu)}`) : ''}${per.join('')}
    <div class="bd-dua">${kartu('Belanja vs kemampuan, 12 bulan', g(x => grafikKolom(x, b.map(r => bln(r.bulan)), [{ nama: 'Belanja', warna: WARNA.biru, data: b.map(r => Number(r.belanja)) }], rupiah, { garis: [{ nama: 'Kemampuan', warna: WARNA.oranye, putus: true, data: b.map(r => r.modal === null ? 0 : Math.round(Number(r.modal) * (1 + Number(d.toleransi) / 100))) }] })), '#/dashboard/pembelian')}
    ${kartu('Belanja bulan ini per kelas produk', g(x => grafikDonat(x, kom.map(r => ({ label: KELAS[r.label]?.[0] || r.label, nilai: r.nilai, warna: KELAS[r.label]?.[1] })), rupiah, { tengah: 'Belanja' })), '', 'Kelas dari omzet 90 hari terakhir (Pareto): A = produk penyumbang 80% omzet, B = 15% berikutnya, C = sisanya. Tidak laku = tidak terjual 90 hari atau produk baru.')}</div>
    ${kartu(`Produk laris belum dipesan (${angka(terlewatAkhir.length)})`, terlewatAkhir.length ? `<ul class="bd-daftar">${terlewatAkhir.slice(0, 10).map((r, i) => `<li><span><em>${i + 1}</em>${esc(r.label)}<small>${angka(r.per_hari)}/hari · stok ${angka(r.stok)} ${esc(r.satuan || '')} · saran ${angka(r.saran)}</small></span><b class="chip ${r.habis <= 2 ? 'merah' : 'oranye'}">${Number(r.stok) <= 0 ? 'Habis' : r.habis === 0 ? 'Hari ini' : `± ${r.habis} hari`}</b></li>`).join('')}</ul>${bisa('pembelian.rencana') ? '<div class="bd-aksi"><button class="tombol kecil" data-bd-rencana>Masukkan semua ke Rencana Pembelian</button></div>' : ''}` : '<p class="kosong">Tidak ada. Semua produk laris sudah cukup atau sudah dipesan.</p>', '#/dashboard/persediaan')}
    ${df && Number(df.jumlah) > 0 ? kartu(`Defecta belum dipesan (${angka(df.jumlah)})`, `<ul class="bd-daftar">${df.daftar.map((r, i) => `<li><span><em>${i + 1}</em>${esc(r.nama)}<small>perlu ${angka(r.qty)}${r.sumber === 'tertolak' ? ' · dari pelanggan ditolak' : ''}</small></span>${Number(r.tolak) ? `<b class="chip merah">${angka(r.tolak)}× ditolak</b>` : ''}</li>`).join('')}</ul>`, '#/persediaan/defecta') : ''}
    ${(d.pemasok || []).length ? kartu('Pemasok terbesar bulan ini', `<ul class="bd-daftar">${d.pemasok.map((r, i) => `<li><span><em>${i + 1}</em>${esc(r.label)}</span><b>${rupiah(r.nilai)}</b></li>`).join('')}</ul>`, '#/dashboard/pembelian') : ''}`;
}
export function klikBelanja(e) {
  if (!e.target.closest('[data-bd-rencana]')) return;
  if (!terlewatAkhir.length) return;
  import('./persediaan.js?v=1.41.1').then(m => m.kirimRencana(terlewatAkhir.map(r => ({ produk_id: r.produk_id, qty: Number(r.saran) })))).catch(x => toast(pesanGalat(x), 'galat'));
}

// ---------- Ringkasan penjualan (Home) ----------
function blokJual(d, g) {
  const L = d.laba, k = d.kini || {}, l = d.lalu || {}, gr = d.grafik || [];
  const strip = d.kini ? `<div class="bd-strip">${ubin('biru', 'Penjualan', rupiah(k.netto), naik(persen(Number(k.netto), Number(l.netto))), '#/dashboard/penjualan')}${ubin('hijau', 'Transaksi', angka(k.trx), naik(persen(Number(k.trx), Number(l.trx))))}${ubin('merah', 'Retur', rupiah(d.retur?.nilai || 0), `${angka(d.retur?.jumlah || 0)} nota`, '#/penjualan/retur')}${L ? ubin('oranye', 'Keuntungan', k.laba === null || k.laba === undefined ? '-' : rupiah(k.laba), naik(persen(Number(k.laba), Number(l.laba)))) : ubin('oranye', 'Rata-rata per nota', rupiah(Number(k.trx) ? k.netto / k.trx : 0))}</div>` : '';
  const grafik = gr.length > 1 ? kartu('Grafik Penjualan', g(x => grafikSeri(x, gr.map(r => r.tgl ? r.tgl.slice(8) + '/' + r.tgl.slice(5, 7) : bln(r.bulan)), [{ nama: 'Periode ini', warna: WARNA.teal, data: gr.map(r => Number(r.kini)) }, { nama: 'Periode sebelumnya', warna: WARNA.oranye, data: gr.map(r => Number(r.lalu)) }])), '#/dashboard/penjualan') : '';
  const kasir = d.kasir ? kartu('Penjualan per Kasir', g(x => grafikDonat(x, d.kasir, rupiah)), '#/dashboard/karyawan') : '';
  const laris = d.terlaris ? kartu('Produk Terlaris', d.terlaris.length ? `<ul class="bd-daftar">${d.terlaris.map((r, i) => `<li><span><em>${i + 1}</em>${esc(r.label)}<small>${angka(r.qty)} ${esc(r.satuan || '')}</small></span><b>${rupiah(r.nilai)}</b></li>`).join('')}</ul>` : '<p class="kosong">Belum ada penjualan.</p>', '#/dashboard/penjualan') : '';
  const pel = d.pelanggan ? kartu('Pelanggan Terloyal', d.pelanggan.length ? `<ul class="bd-daftar">${d.pelanggan.map((r, i) => `<li><span><em>${i + 1}</em>${esc(r.label)}<small>${angka(r.trx)} nota</small></span><b>${rupiah(r.nilai)}</b></li>`).join('')}</ul>` : '<p class="kosong">Belum ada pelanggan terdaftar yang belanja.</p>', '#/kontak/pelanggan') : '';
  return strip + grafik + `<div class="bd-dua">${kasir}${laris}${pel}</div>`;
}

const PER = [['hari', 'Hari ini'], ['7', '7 hari'], ['bulan', 'Bulan ini'], ['tahun', 'Tahun ini']];
export function pasangDashboard(wadah, { kondisi = true } = {}) {
  const A = AKSES();
  if (!A.ringkas && !A.jual && !A.kasir && !A.kas && !A.sdm && !A.beli && !(A.sedia && kondisi)) return;
  let per = localStorage.getItem('bd-periode') || 'bulan', ke = 0;
  wadah.innerHTML = `<section class="beranda-dsb"><div class="bd-kepala"><h3>Dashboard</h3>${A.ringkas || A.jual || A.kasir ? `<select class="bd-periode" data-bd-per aria-label="Periode">${PER.map(([k, l]) => `<option value="${k}" ${k === per ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>
    <div data-bd-jual></div>${A.sedia && kondisi ? '<div data-bd-kondisi></div>' : ''}
    ${A.kas ? '<h4 class="bd-sub">Cashflow</h4><div data-bd-kas></div>' : ''}${A.sdm ? '<h4 class="bd-sub">Beban SDM</h4><div data-bd-sdm></div>' : ''}${A.beli ? '<h4 class="bd-sub">Monitor Belanja</h4><div data-bd-beli></div>' : ''}</section>`;
  const tunggu = '<div class="kerangka-muat"><i></i><i></i><i></i></div>';
  const isi = async (s, muat, buat) => {
    const x = wadah.querySelector(s); if (!x) return; x.innerHTML = tunggu;
    try { const d = await muat(), gr = [], g = f => { gr.push(f); return `<div data-g="${gr.length - 1}"></div>`; }; x.innerHTML = buat(d, g); gr.forEach((f, i) => { const y = x.querySelector(`[data-g="${i}"]`); if (y) f(y); }); }
    catch (e) { x.innerHTML = `<p class="kosong">Belum bisa dimuat: ${esc(pesanGalat(e))}</p>`; }
  };
  const muatJual = () => { const ini = ++ke, [a, b] = PERIODE[per][1](); return isi('[data-bd-jual]', async () => { const d = await rpc('dash_beranda', { p_dari: a, p_sampai: b, p_outlet: null }); if (ini !== ke) throw new Error('batal'); return d; }, blokJual); };
  if (A.ringkas || A.jual || A.kasir) muatJual();
  wadah.querySelector('[data-bd-per]')?.addEventListener('change', e => { per = e.target.value; localStorage.setItem('bd-periode', per); muatJual(); });
  if (A.sedia && kondisi) isi('[data-bd-kondisi]', () => import('./persediaan.js?v=1.41.1').then(m => m.hitungPeringatan()), j => `<h4 class="bd-sub">Kondisi Produk</h4><div class="bd-kondisi">${[['ed', 'Hampir / sudah ED', 'merah'], ['rugi', 'Berpotensi rugi', 'merah'], ['menipis', 'Stok menipis', 'oranye'], ['habis', 'Stok habis', 'oranye']].map(([k, l, w]) => `<a class="kartu ${j[k] ? w : 'aman'}" href="#/persediaan/peringatan/${k}"><span>${l} ›</span><b>${j[k] ? angka(j[k]) : '✓'}</b><small>produk</small></a>`).join('')}</div>`);
  if (A.kas) isi('[data-bd-kas]', () => rpc('dash_cashflow', { p_outlet: null }), blokKas);
  if (A.sdm) isi('[data-bd-sdm]', () => rpc('dash_sdm', { p_outlet: null }), blokSdm);
  if (A.beli) isi('[data-bd-beli]', () => Promise.all([rpc('dash_belanja', { p_outlet: null }), rpc('dash_defecta', { p_outlet: null }).catch(() => null)]).then(([b, df]) => ({ ...b, defecta: df })), blokBelanja);
  wadah.addEventListener('click', klikBelanja);
}
