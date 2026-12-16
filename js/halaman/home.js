// Home: sapaan, ikon modul (HP), ringkasan, aktivitas terakhir, pembaruan aplikasi.
import { rute, sb, S, bisa, bisaSalahSatu } from '../inti.js?v=1.43.0';
import { MENU, ITEM, MODUL_HP, LABEL_HP, ikon, NAMA_TAHAP } from '../menu.js?v=1.43.0';
import { esc, angka, rupiah, waktu, toast, pesanGalat } from '../ui.js?v=1.43.0';
import { bisaPenuh, tandaiTombolPenuh } from '../fokus.js?v=1.43.0';

// K4: siapa yang melihat peringatan data tidak wajar (utang penitip minus / harga pokok tidak wajar)
export const AKSES_WAJAR = ['keuangan.utang', 'keuangan.konsinyasi', 'persediaan.opname', 'persediaan.penyesuaian', 'pembelian.faktur', 'konsinyasi.masuk', 'akses.setuju_selisih'];
export const hitungTidakWajar = () => sb.rpc('data_tidak_wajar').then(({ data }) => (data?.utang_minus?.length || 0) + (data?.hpp?.length || 0), () => 0);

export const PEMBARUAN = [
  ['2026-12-16', 'Barang titipan & data tidak wajar: input faktur, konsinyasi masuk, penyesuaian, dan stok opname kini memberi peringatan bila harga pokok tidak wajar (mis. harga sebotol diinput per kapsul). Tambah barang titipan atau selisih stok di atas Rp 1 juta perlu persetujuan Pemilik; kelebihan barang titipan tidak lagi mengurangi utang ke penitip. Home menampilkan Data tidak wajar, halaman Utang punya Riwayat per penitip (cetak rekap & bukti setor), dan Laporan Keuangan memberi tanda bila selisih opname besar.'],
  ['2026-12-14', 'Kasir: tombol pintas tanpa tombol F, untuk laptop yang harus menekan Fn. Alt+C ke kotak cari, Alt+R retur, Alt+B atau Ctrl+Enter bayar. F2, F4, F9 tetap bisa dipakai.'],
  ['2026-12-12', 'Semua tabel Laporan dan Analisis kini bisa difilter dan diurutkan per kolom (ketuk judul kolom, di HP lewat tombol di atas tabel) dan dicari. Analisis Harga: saran harga dibulatkan ke Rp 500, ada Margin saran, dan tombol Terapkan untuk memasang harga jual sesuai saran. Saran order: kolom Terjual/bln dan Pareto. Bandingkan harga supplier: harga asli sebelum diskon dan harga setelah diskon.'],
  ['2026-12-10', 'Defecta baru: daftar barang yang perlu dibelanjakan. Penjualan tertolak karena stok habis atau tidak dijual otomatis masuk Defecta, karyawan bisa mencatat dari HP (+ Catat defecta), dan tahapnya berubah sendiri: Perlu dipesan → Masuk rencana → Dipesan (SP) → Sudah datang. Monitor Belanja ikut mengingatkan defecta yang belum dipesan. Kepala HP lebih rapi dan tampilan tablet menyesuaikan otomatis. Sapaan di Home HP kini cukup satu (kartu sapaan bersama Si Lamlam), menu ikon ada di bawahnya, dan tulisan kartu sapaan lebih rapi.'],
  ['2026-12-10', 'Dashboard baru di Home (di bawah sapaan dan target): ringkasan penjualan berwarna, grafik periode ini vs sebelumnya, penjualan per kasir, produk terlaris, pelanggan terloyal, Cashflow, Beban SDM dengan peringatan batas ideal, dan Monitor Belanja (kemampuan belanja, hari stok, produk laris yang belum dipesan). Tiap bagian tampil sesuai centang sub menu Dashboard di Peran & Hak Akses. Tampilan HP baru (gaya Lembut) dan grafik Dashboard laptop berwarna.'],
  ['2026-12-10', 'Stok Opname: karyawan bisa memulai SO sendiri dari HP per rak. Pilih rak lalu tekan Mulai; kalau rak itu sudah di-SO teman, otomatis ikut sesi yang sama. Verifikasi tetap oleh admin.'],
  ['2026-12-09', 'Stok Opname baru: tim menghitung di HP per rak (scan barcode kamera, tombol −/+ per batch, tetap jalan saat sinyal hilang) tanpa melihat stok sistem. Admin di laptop memantau progres, minta hitung ulang, isi penyebab selisih, lalu Verifikasi (stok baru berubah di sini, bisa dibatalkan). Setiap hitungan tercatat atas nama petugas beserta ketelitiannya.'],
  ['2026-12-09', 'SOP Produk Tidak Bisa Dijual: kasir menolak produk dengan margin di bawah 5% (perlu izin Purchase / Pemilik), harga jual di bawah harga beli, harga jual/beli Rp 0, stok habis atau tinggal yang kedaluwarsa, serta produk nonaktif/diblok (recall). Tercatat otomatis di Penjualan Tertolak dan tampil di Home.'],
  ['2026-12-09', 'Usulan harga jual: bila harga beli dari faktur naik dan produk punya Margin Jual, muncul usulan di Home dan lonceng. Purchase / Pemilik memilih Pakai usulan, Ubah harga, atau Tidak. Harga jual tidak lagi naik otomatis.'],
  ['2026-12-09', 'Daftar Produk & Master Produk: filter dan urut di tiap judul kolom (ikon ▾), kolom Margin, harga beli Rp 0 ditandai oranye. Master Produk punya isian Margin Jual (%): harga jual dihitung otomatis, dibulatkan naik ke Rp 500.'],
  ['2026-12-09', 'Kasir: tombol + Member dan Jadikan member langsung dari kasir, kolom Kode voucher / promo tampil tanpa membuka Opsi tambahan. Tutup sesi menampilkan jumlah dan total QRIS. Pemilik mendapat peringatan di Home bila ada selisih kas saat kasir tutup sesi.'],
  ['2026-12-09', 'Kasir tampilan baru: otomatis layar penuh, kartu obat dengan tombol − / + besar, Total Bayar besar, Opsi tambahan, dan tombol BAYAR oranye. Tombol layar penuh ⛶ di bar atas dan tombol ‹ Kembali di judul halaman. Pemilik otomatis masuk tanpa shift.'],
  ['2026-11-26', 'Dashboard baru: pertumbuhan, karyawan, laris tapi stok tipis, belanja per PBF, produk laba terbesar, rasio keuangan, dan layar penuh.'],
  ['2026-11-25', 'Struk Nota (model, font, ukuran, pratinjau), tes print nota/etiket/barcode, Ekspor Data, dan unduh laporan Excel/PDF.'],
  ['2026-11-25', 'Beranda baru: target pekan/bulan/tahun, rencana kerja, motivasi, serta visi, misi, dan budaya S.A.L.A.M.'],
  ['2026-11-25', 'Program & MOU, filter dan total utang yang ditandai, nilai barang titipan, serta penanda internet.'],
  ['2026-11-25', 'Menu Panduan, shift Admin, dan pilihan menampilkan kata sandi di layar masuk.'],
  ['2026-11-25', 'Kasir: tombol Layar penuh (F11). Akun Kasir langsung ke halaman Kasir dalam layar penuh.'],
  ['2026-11-25', 'Logo Apotek Salam tanpa latar di ikon aplikasi, layar masuk, menu, kartu member, dan cetakan.'],
  ['2026-11-25', 'Cadangan Data: salinan database otomatis 5 kali sehari ke Google Drive, dengan status dan peringatan bila terlambat.'],
  ['2026-11-25', 'Kasir: obat keras tidak lagi wajib diisi dokter atau nomor resep. OKT, psikotropika, dan narkotika tetap wajib.'],
  ['2026-11-25', 'Integrasi Kinerja: nilai triwulan dan nilai ujian dari aplikasi Kinerja bisa dipakai sebagai parameter KPI.'],
  ['2026-11-25', 'Manajemen KPI: parameter dan bobot per jabatan, target karyawan, nilai otomatis dan manual, laporan, serta KPI Saya.'],
  ['2026-11-25', 'Gaji Karyawan: setting gaji, gaji pokok, tunjangan, potongan, kasbon, perhitungan dari presensi, pembayaran, dan slip gaji.'],
  ['2026-11-25', 'Laporan Penjualan per Shift, retur langsung dari layar Kasir, dan barcode nota di struk yang bisa di-scan untuk retur.'],
  ['2026-11-25', 'Data Karyawan, Jadwal Kerja (impor Excel), Riwayat & Laporan Presensi dari aplikasi Absensi, serta pengajuan Izin, Sakit & Cuti.'],
  ['2026-11-24', 'Impor Data dari Excel/CSV (produk, supplier, pelanggan, stok awal, utang, piutang) di Pengaturan → Impor Data.'],
  ['2026-11-24', 'Mode offline: kasir dan resep baru tetap jalan saat internet putus, lalu terkirim otomatis. Perangkat ditandai di Pengaturan → Mode Offline & Sinkron.'],
  ['2026-11-24', 'Tampilan baru HP & laptop, beranda berisi ringkasan hari ini, aplikasi lebih cepat dibuka, dan tanggal mulai pembukuan bisa diatur.'],
  ['2026-11-24', 'Tahap 5: Keuangan (akun kas, buku kas, utang, piutang & batas kredit), Akuntansi (jurnal otomatis, buku besar, aktiva tetap, kunci periode), Dashboard, Laporan, dan Analisis.'],
  ['2026-11-24', 'Cetak label barcode/harga produk dari Persediaan → Daftar Produk, langsung ke printer label.'],
  ['2026-11-24', 'Tahap 4: Pelayanan Apotek — resep (foto + ketik, skrining, racikan), tebus di kasir (jasa racik + %), etiket & copy resep, swamedikasi, HPC, PIO, MESO, konseling, catatan pengobatan. Agen Cetak: struk & etiket langsung ke printer.'],
  ['2026-11-23', 'QRIS BRI terpasang di kasir. Program member model stamp: kartu member digital + link, kirim WhatsApp, katalog hadiah, tukar stamp.'],
  ['2026-11-23', 'Tahap 3: Kasir dengan sesi (kas awal & tutup sesi), struk 58/80 mm, pembayaran campur & QRIS, pesanan, retur, penjualan tertolak, promo (diskon, paket, voucher, member/poin).'],
  ['2026-11-22', 'Login memilih Shift. Pemilik/Admin boleh masuk tanpa shift (diatur di Peran & Hak Akses).'],
  ['2026-11-22', 'PPN di faktur bisa dipilih (belum termasuk / sudah termasuk / tidak kena PPN) dengan tarif dari Master Pajak. Peringatan stok: hampir ED, berpotensi rugi, stok menipis/habis, belum ada harga jual.'],
  ['2026-11-22', 'Tahap 2: Persediaan (stok per batch & ED, kartu stok, defecta, opname, penyesuaian, pindah stok), Pembelian (rencana, SP, faktur, retur), Konsinyasi.'],
  ['2026-11-22', 'Tahap 1 (Fondasi): login & hak akses, Master Data, Kontak, Multi Outlet, Pengaturan, Log Aktivitas.'],
  ['2026-11-22', 'Aplikasi bisa dibuka di PC, Android, dan iPhone, dan bisa dipasang ke layar utama HP.'],
];

const JENIS = [['ed', 'Hampir / sudah ED', 'merah'], ['rugi', 'Berpotensi rugi', 'merah'], ['menipis', 'Stok menipis', 'oranye'], ['habis', 'Stok habis', 'oranye'], ['harga', 'Belum ada harga jual', 'oranye']];
const salam = () => { const j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; };
const tglLokal = n => { const d = new Date(Date.now() - n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const CEPAT = [['penjualan.kasir', 'kasir', 'Buka Kasir'], ['pelayanan.penerimaan_resep', 'pelayanan', 'Terima Resep'], ['pembelian.faktur', 'pembelian', 'Input Faktur'], ['persediaan.produk', 'produk', 'Cek Stok'], ['persediaan.defecta', 'persediaan', 'Defecta'], ['keuangan.buku_kas', 'keuangan', 'Buku Kas'], ['dashboard.penjualan', 'dashboard', 'Dashboard']];

rute('home', async el => {
  const modul = MODUL_HP.map(k => MENU.find(m => m.k === k)).filter(g => g && ITEM.some(i => i.url.startsWith(`#/${g.k}/`) && bisaSalahSatu(i.akses)));
  const lihatJual = bisaSalahSatu(['laporan.penjualan', 'dashboard.umum', 'dashboard.penjualan', 'keuangan.laba']), lihatStok = bisaSalahSatu(['persediaan.peringatan', 'persediaan.lihat']);
  const cepat = CEPAT.map(([k, i, t]) => [ITEM.find(x => x.kunci === k), i, t]).filter(([x]) => x && bisaSalahSatu(x.akses)).slice(0, 6);
  const baru = PEMBARUAN.map(([t, x]) => `<li><time>${t.split('-').reverse().join('-')}</time><span>${esc(x)}</span></li>`);
  el.innerHTML = `
    <div class="menu-hp hanya-hp"><div class="ikon-modul hanya-hp${modul.length > 10 ? ' ringkas' : ''}">${modul.map(g => `<a href="#/modul/${g.k}"><span class="kotak">${ikon(g.i)}</span>${esc(LABEL_HP[g.k] || g.t)}</a>`).join('')}</div>
    ${modul.length > 10 ? '<button class="ikon-semua hanya-hp" data-ikon-semua><span>Lihat semua menu</span></button>' : ''}</div>
    <div data-beranda><div class="kerangka-muat"><i></i><i></i><i></i></div></div>
    <div data-selisih-kas></div><div data-tidak-wajar></div><div data-usulan-harga></div><div data-tertahan></div><div data-cadangan></div><div data-program></div><div data-dashboard-home></div>
    ${lihatJual ? '<div class="kartu blok"><div class="kepala-blok"><h3>Penjualan hari ini</h3><a href="#/dashboard/penjualan">Lihat dashboard</a></div><div class="angka-utama" data-hari><div class="kerangka-muat"><i></i></div><div class="kerangka-muat"><i></i></div><div class="kerangka-muat"><i></i></div></div></div>' : ''}
    ${lihatStok ? `<div class="kartu blok"><div class="kepala-blok"><h3>Perlu perhatian</h3><a href="#/persediaan/peringatan">Lihat semua</a></div><div class="perhatian" data-perhatian>${JENIS.map(() => '<div class="kerangka-muat"><i></i></div>').join('')}</div></div>` : ''}
    <div class="grid-2 blok">
      <div class="kartu"><div class="kepala-blok"><h3>Aktivitas terakhir Anda</h3><a href="#/pengguna/log">Semua</a></div><ul class="daftar-akt" data-akt><li class="kerangka-muat"><i></i></li><li class="kerangka-muat"><i></i></li></ul></div>
      <div class="kartu" style="margin:0"><div class="kepala-blok"><h3>Data apotek</h3></div><div class="grid-data" data-ringkas><div class="kerangka-muat"><i></i></div></div>
        <div class="kepala-blok" style="margin-top:18px"><h3>Yang baru</h3></div><ul class="daftar-update">${baru.slice(0, 2).join('')}</ul><details><summary>Pembaruan sebelumnya</summary><ul class="daftar-update">${baru.slice(2).join('')}</ul></details>
        <p style="color:var(--teks-2);font-size:12.5px;margin:12px 0 0">Berikutnya: Tahap 6 – ${esc(NAMA_TAHAP[6])}.</p></div>
    </div>`;
  const isi = (s, f) => { const x = el.querySelector(s); if (x) f(x); };
  el.querySelector('[data-ikon-semua]')?.addEventListener('click', e => { const b = e.currentTarget; b.previousElementSibling.classList.toggle('ringkas'); b.classList.toggle('buka'); b.querySelector('span').textContent = b.classList.contains('buka') ? 'Ringkas menu' : 'Lihat semua menu'; });
  import('./monitor.js?v=1.43.0').then(m => isi('[data-dashboard-home]', x => m.pasangDashboard(x, { kondisi: !lihatStok }))).catch(() => {});

  if (bisaSalahSatu(['pembelian.program', 'akses.program_ubah', 'akses.program_nominal'])) sb.rpc('ringkas_program').then(({ data: p }) => {
    const k = p ? [[p.segera, 'segera berakhir', 'oranye'], [p.target, 'target belum tercapai', 'oranye'], [p.perlu_cek, 'perlu dicek masih berlaku', 'oranye'], [p.lewat, 'insentif lewat tempo', 'merah'], [p.insentif - p.lewat, 'insentif belum diterima', '']].filter(x => x[0] > 0) : [];
    if (k.length) isi('[data-program]', x => { x.innerHTML = `<div class="kartu blok"><div class="kepala-blok"><h3>Program & MOU (${angka(p.berjalan)} berjalan)</h3><a href="#/pembelian/program">Lihat</a></div><p style="margin:0;display:flex;gap:6px;flex-wrap:wrap">${k.map(y => `<span class="chip ${y[2]}">${angka(y[0])} ${y[1]}</span>`).join('')}</p></div>`; });
  });
  // Selisih kas saat kasir tutup sesi (hanya pemilik / akses pengguna.sesi). Hilang setelah ditandai "Sudah dicek".
  const muatSelisih = () => sb.rpc('selisih_kas_baru').then(({ data }) => isi('[data-selisih-kas]', x => {
    x.innerHTML = !data?.length ? '' : `<div class="kartu blok selisih-kas"><div class="kepala-blok"><h3>⚠️ Selisih kas kasir (${angka(data.length)})</h3><a href="#/pengguna/sesi">Riwayat sesi</a></div>
      ${data.map(r => `<div class="selisih-baris"><div><b>${esc(r.pengguna_nama || '-')}</b>${r.shift_nama ? ' · ' + esc(r.shift_nama) : ''} <small>${esc(r.kode)} · ditutup ${waktu(r.ditutup)}</small>
        <small>Seharusnya ${rupiah(r.kas_sistem)} · di laci ${rupiah(r.kas_fisik)}${r.catatan ? ' · catatan: ' + esc(r.catatan) : ''}</small></div>
        <b class="${r.selisih < 0 ? 'kurang' : 'lebih'}">${r.selisih < 0 ? 'Kurang ' : 'Lebih '}${rupiah(Math.abs(r.selisih))}</b>
        <button class="tombol kecil kedua" data-cek-selisih="${r.id}">Sudah dicek</button></div>`).join('')}</div>`;
  }));
  if (bisa('pengguna.sesi')) {
    muatSelisih();
    el.addEventListener('click', async e => { const b = e.target.closest('[data-cek-selisih]'); if (!b) return; b.disabled = true;
      const { error } = await sb.rpc('tandai_selisih_dicek', { p_id: Number(b.dataset.cekSelisih) });
      if (error) { b.disabled = false; return toast(pesanGalat(error), 'galat'); }
      toast('Ditandai sudah dicek', 'sukses'); muatSelisih(); });
  }
  // K4: data tidak wajar (kasus Omega-3 75'S): utang ke penitip minus & harga pokok jauh di atas harga jual
  if (bisaSalahSatu(AKSES_WAJAR)) sb.rpc('data_tidak_wajar').then(({ data: d }) => isi('[data-tidak-wajar]', x => {
    const um = d?.utang_minus || [], hp = d?.hpp || [];
    if (!um.length && !hp.length) return;
    const lihatUtang = bisaSalahSatu(['keuangan.utang', 'keuangan.konsinyasi']);
    x.innerHTML = `<div class="kartu blok selisih-kas"><div class="kepala-blok"><h3>⚠️ Data tidak wajar (${angka(um.length + hp.length)})</h3>${lihatUtang ? '<a href="#/keuangan/utang">Utang &amp; titipan</a>' : ''}</div>
      <p class="usulan-ket">Biasanya karena salah satuan/isi atau harga sebotol diinput sebagai harga per tablet/kapsul. Laporan laba dan utang ikut salah sampai diperbaiki.</p>
      ${um.map(r => `<div class="selisih-baris"><div><b>${esc(r.supplier || '-')}</b><small>Utang ke penitip <b>minus</b>: sistem menganggap apotek sudah membayar lebih dari barang yang laku. Biasanya karena opname/penyesuaian barang titipan.</small></div>
        <b class="kurang">${rupiah(r.sisa)}</b></div>`).join('')}
      ${hp.slice(0, 10).map(r => `<div class="selisih-baris"><div><b>${esc(r.produk)}</b> <small>${esc(r.kode || '')} · batch ${esc(r.no_batch || '-')}${r.konsinyasi ? ' · titipan ' + esc(r.penitip || '') : ''}</small>
        <small>Harga pokok ${rupiah(r.hpp)} per ${esc(r.satuan || 'satuan')} · harga jual ${rupiah(r.harga_jual)} · ${esc(r.alasan)} · stok ${angka(r.qty)}</small></div>
        <b class="kurang">${rupiah(r.nilai)}</b></div>`).join('')}
      ${hp.length > 10 ? `<p class="usulan-ket">... dan ${angka(hp.length - 10)} batch lainnya.</p>` : ''}</div>`;
  })).catch(() => {});
  // Usulan harga jual saat harga beli naik (lihat: Team Entry/Purchase/Pemilik; putus: Purchase/Pemilik)
  const muatUsulan = () => sb.rpc('usulan_harga_baru').then(({ data }) => isi('[data-usulan-harga]', x => {
    const putus = data?.some(r => r.boleh_putus);
    x.innerHTML = !data?.length ? '' : `<div class="kartu blok usulan-harga"><div class="kepala-blok"><h3>💰 Usulan harga jual (${angka(data.length)})</h3>
        ${putus && data.length > 1 ? '<button class="tombol kecil" data-usulan-semua style="margin-left:auto">Setujui semua</button>' : '<a href="#/master/produk">Master Produk</a>'}</div>
      <p class="usulan-ket">Harga beli naik dari faktur. Harga jual <b>belum</b> diubah sampai disetujui${putus ? '' : ' oleh Purchase / Pemilik'}.</p>
      ${data.map(r => `<div class="usulan-baris" data-usulan-baris="${r.id}"><div><b>${esc(r.nama)}</b> <small>${esc(r.kode || '')}</small>
          <small>Harga beli ${rupiah(r.beli_lama)} → <b>${rupiah(r.beli_baru)}</b> · margin ${angka(r.margin)}%</small></div>
        <div class="usulan-harga-angka"><small>Harga jual</small>${rupiah(r.jual_sekarang)} → <b>${rupiah(r.jual_usulan)}</b></div>
        ${r.boleh_putus ? `<div class="usulan-tombol"><button class="tombol kecil" data-usulan-ya="${r.id}">Pakai usulan</button>
          <button class="tombol kecil kedua" data-usulan-ubah="${r.id}" data-harga="${r.jual_usulan}">Ubah harga</button>
          <button class="tombol kecil kedua" data-usulan-tidak="${r.id}">Tidak</button></div>` : '<span class="chip oranye">Menunggu persetujuan</span>'}</div>`).join('')}</div>`;
  }));
  if (bisa('akses.harga_usulan') || bisa('akses.harga_setuju')) {
    muatUsulan();
    const putuskan = async (id, setuju, harga = null) => {
      const { error } = await sb.rpc('putuskan_usulan_harga', { p_id: id, p_setuju: setuju, p_harga: harga });
      if (error) throw error;
    };
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-usulan-ya],[data-usulan-tidak],[data-usulan-ubah],[data-usulan-semua],[data-usulan-simpan]'); if (!b) return;
      try {
        if (b.dataset.usulanUbah) {
          const baris = b.closest('[data-usulan-baris]');
          baris.querySelector('.usulan-tombol').innerHTML = `<input type="number" min="1" step="100" value="${Number(b.dataset.harga)}" data-usulan-input style="width:110px">
            <button class="tombol kecil" data-usulan-simpan="${b.dataset.usulanUbah}">Simpan</button>`;
          baris.querySelector('[data-usulan-input]').select(); return;
        }
        b.disabled = true;
        if (b.dataset.usulanSemua !== undefined) {
          const { data } = await sb.rpc('usulan_harga_baru');
          for (const r of data || []) if (r.boleh_putus) await putuskan(r.id, true);
          toast(`${angka(data?.length || 0)} harga jual diperbarui`, 'sukses');
        } else if (b.dataset.usulanSimpan) {
          const h = Number(b.closest('[data-usulan-baris]').querySelector('[data-usulan-input]').value);
          if (!(h > 0)) { b.disabled = false; return toast('Isi harga jual', 'galat'); }
          await putuskan(Number(b.dataset.usulanSimpan), true, h); toast('Harga jual disimpan', 'sukses');
        } else if (b.dataset.usulanYa) { await putuskan(Number(b.dataset.usulanYa), true); toast('Harga jual diperbarui', 'sukses'); }
        else { await putuskan(Number(b.dataset.usulanTidak), false); toast('Harga jual tetap', 'sukses'); }
        muatUsulan();
      } catch (err) { b.disabled = false; toast(pesanGalat(err), 'galat'); }
    });
    // SOP produk tidak bisa dijual: produk yang ditahan di kasir
    const PERBAIKI = { margin: 'Izinkan jual atau ubah harga jual', rugi: 'Ubah harga jual', harga0: 'Isi harga di Master Produk', diblok: 'Cek status di Master Produk',
      nonaktif: 'Cek status di Master Produk', ed: 'Pisahkan stok ED, retur / musnahkan', stok: 'Cek fisik, stok opname / input faktur' };
    const muatTertahan = () => sb.rpc('produk_tertahan_baru').then(({ data }) => isi('[data-tertahan]', x => {
      x.innerHTML = !data?.length ? '' : `<div class="kartu blok usulan-harga"><div class="kepala-blok"><h3>🚫 Produk tertahan di kasir (${angka(data.length)})</h3><a href="#/penjualan/tertolak">Penjualan Tertolak</a></div>
        <p class="usulan-ket">Produk ini tidak bisa dijual sesuai SOP. Setelah diperbaiki, otomatis hilang dari daftar.</p>
        ${data.map(r => `<div class="usulan-baris"><div><b>${esc(r.nama)}</b> <small>${esc(r.kode_produk || '')}</small>
            <small>${esc(r.teks)} · dicoba ${angka(r.jumlah)}× · terakhir ${waktu(r.terakhir)}${r.kasir ? ' oleh ' + esc(r.kasir) : ''}</small></div>
          <div class="usulan-harga-angka"><small>Beli / jual</small>${rupiah(r.harga_beli)} / <b>${rupiah(r.harga_jual)}</b></div>
          ${r.perlu_izin && r.boleh_putus ? `<div class="usulan-tombol"><button class="tombol kecil" data-izin-jual="${r.produk_id}">Izinkan jual</button>
            <button class="tombol kecil kedua" data-tolak-jual="${r.produk_id}">Tolak</button></div>`
          : `<span class="chip ${r.perlu_izin ? 'oranye' : 'merah'}">${esc(r.perlu_izin ? 'Menunggu persetujuan' : PERBAIKI[r.kode] || 'Perbaiki data')}</span>`}</div>`).join('')}</div>`;
    }));
    muatTertahan();
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-izin-jual],[data-tolak-jual]'); if (!b) return;
      b.disabled = true;
      const izin = !!b.dataset.izinJual;
      const { error } = await sb.rpc('putuskan_jual', { p_produk: Number(b.dataset.izinJual || b.dataset.tolakJual), p_izin: izin });
      if (error) { b.disabled = false; return toast(pesanGalat(error), 'galat'); }
      toast(izin ? 'Diizinkan, kasir sudah bisa menjual' : 'Ditolak, produk tetap tidak bisa dijual', 'sukses'); muatTertahan();
    });
  }
  if (bisa('pengaturan.cadangan')) sb.rpc('status_cadangan').then(({ data }) => { if (data?.terlambat) isi('[data-cadangan]', x => { x.innerHTML = '<p class="pesan galat">Cadangan data belum berjalan lebih dari 14 jam. <a href="#/pengaturan/cadangan">Periksa</a></p>'; }); });
  import('../beranda.js?v=1.43.0').then(m => { const w = el.querySelector('[data-beranda]'); if (w) return m.pasangBeranda(w).then(() => { const h = w.querySelector('.brd-hero'), mn = el.querySelector('.menu-hp'); if (h && mn) { h.after(mn); el.classList.add('menu-bawah'); } }); }).catch(() => isi('[data-beranda]', w => { w.innerHTML = ''; }));
  // tiap blok dimuat sendiri-sendiri; yang lambat/gagal tidak menahan yang lain
  if (lihatJual) (async () => {
    const ambil = async t => { const { data, error } = await sb.rpc('lap_penjualan', { p_dari: t, p_sampai: t, p_kelompok: 'total', p_outlet: null }); if (error) throw error; return data[0] || { trx: 0, netto: 0, laba: 0 }; };
    const [h, k] = await Promise.all([ambil(tglLokal(0)), ambil(tglLokal(1))]), beda = Number(h.netto) - Number(k.netto);
    isi('[data-hari]', x => { x.innerHTML = `<div><small>Omzet bersih</small><b>${rupiah(h.netto)}</b><span class="${beda < 0 ? 'turun' : 'naik'}">${!beda && Number(k.netto) ? 'Sama dengan kemarin' : Number(k.netto) ? (beda < 0 ? '▼ ' : '▲ ') + rupiah(Math.abs(beda)) + ' dari kemarin' : 'Kemarin belum ada penjualan'}</span></div>
      <div><small>Transaksi</small><b>${angka(h.trx)}</b><span>kemarin ${angka(k.trx)}</span></div>
      ${bisa('keuangan.laba') ? `<div><small>Laba kotor</small><b>${rupiah(h.laba)}</b><span>kemarin ${rupiah(k.laba)}</span></div>` : `<div><small>Rata-rata per nota</small><b>${rupiah(Number(h.trx) ? h.netto / h.trx : 0)}</b><span>&nbsp;</span></div>`}`; });
  })().catch(() => isi('[data-hari]', x => { x.innerHTML = '<p class="kosong">Ringkasan belum bisa dimuat.</p>'; }));
  if (lihatStok) import('./persediaan.js?v=1.43.0').then(m => m.hitungPeringatan()).then(j => isi('[data-perhatian]', x => {
    x.innerHTML = Object.values(j).some(Boolean) ? JENIS.map(([k, l, w]) => `<a href="#/persediaan/peringatan/${k}" class="statistik ${j[k] ? w : 'aman'}"><small>${esc(l)}</small><b>${j[k] ? angka(j[k]) : '✓'}</b></a>`).join('') : '<p class="aman-semua">✓ Semua stok aman, tidak ada yang perlu ditindaklanjuti.</p>';
  })).catch(() => isi('[data-perhatian]', x => { x.textContent = 'Peringatan belum bisa dimuat.'; }));
  sb.from('log_aktivitas').select('waktu,keterangan,aksi').eq('pengguna_id', S.pengguna.id).order('waktu', { ascending: false }).limit(5).then(({ data }) => isi('[data-akt]', x => {
    x.innerHTML = (data || []).length ? data.map(r => `<li><span>${esc(r.keterangan || r.aksi)}</span><time>${waktu(r.waktu)}</time></li>`).join('') : '<li class="kosong">Belum ada aktivitas.</li>';
  }));
  Promise.all([['produk', 'Produk', '#/persediaan/produk'], ['pelanggan', 'Pelanggan', '#/kontak/pelanggan'], ['supplier', 'Supplier', '#/kontak/supplier'], ['pengguna', 'Pengguna', '#/pengguna/daftar']].map(async ([t, l, u]) => {
    const { count } = await sb.from(t).select('id', { count: 'exact', head: true }); return `<a href="${u}" class="statistik"><small>${l}</small><b>${angka(count ?? 0)}</b></a>`;
  })).then(h => isi('[data-ringkas]', x => { x.innerHTML = h.join(''); })).catch(() => {});
});

// Halaman daftar submenu satu modul (untuk HP)
rute('modul', async (el, [k]) => {
  const g = MENU.find(m => m.k === k);
  if (!g) { location.hash = '#/home'; return; }
  const item = ITEM.filter(i => i.url.startsWith(`#/${k}/`) && bisaSalahSatu(i.akses));
  el.innerHTML = `<div class="kartu" style="padding:6px 0">${item.map(i => `<a href="${i.url}" style="display:flex;align-items:center;gap:12px;padding:14px 18px;text-decoration:none;color:var(--teks);border-bottom:1px solid var(--garis)">
    <span>${esc(i.judul)}</span>${i.tahap > 1 ? `<span class="chip oranye" style="margin-left:auto">Tahap ${i.tahap}</span>` : `<span style="margin-left:auto;color:var(--teks-2)">${ikon('panah')}</span>`}</a>`).join('')}</div>`;
  return g.t;
});

// Semua menu (tombol "Lainnya" di HP)
rute('lainnya', async el => {
  const grup = MENU.filter(g => g.anak && g.anak.some(([a]) => bisaSalahSatu(ITEM.find(i => i.kunci === `${g.k}.${a}`).akses)));
  el.innerHTML = `<div class="ikon-modul" style="margin-top:-14px">${grup.map(g => `<a href="#/modul/${g.k}"><span class="kotak">${ikon(g.i)}</span>${esc(LABEL_HP[g.k] || g.t)}</a>`).join('')}</div>
    <div class="kartu" style="padding:6px 0">
      <a href="#/panduan" style="display:flex;gap:12px;padding:14px 18px;text-decoration:none;color:var(--teks);border-bottom:1px solid var(--garis)">${ikon('info')} Panduan</a>
      <a href="#/akun" style="display:flex;gap:12px;padding:14px 18px;text-decoration:none;color:var(--teks);border-bottom:1px solid var(--garis)">${ikon('kunci')} Ganti Kata Sandi</a>
      ${bisaPenuh() ? `<button data-layar-penuh style="display:flex;gap:12px;width:100%;padding:14px 18px;border:0;background:none;font:inherit;text-align:left;cursor:pointer;color:var(--teks);border-bottom:1px solid var(--garis)"><svg class="ik" viewBox="0 0 24 24" data-ikon-penuh></svg><span data-teks-penuh>Layar Penuh</span></button>` : ''}
      <a href="#/ganti-shift" style="display:flex;gap:12px;padding:14px 18px;text-decoration:none;color:var(--teks);border-bottom:1px solid var(--garis)">${ikon('muat')} Ganti Shift <small style="margin-left:auto;color:var(--teks-2)">${esc(S.shift?.nama || '')}</small></a>
      <a href="#/keluar" style="display:flex;gap:12px;padding:14px 18px;text-decoration:none;color:var(--merah)">${ikon('keluar')} Keluar</a></div>`;
  tandaiTombolPenuh();
  return 'Menu Lainnya';
});

// Halaman untuk menu yang dibuat di tahap berikutnya
export function halamanSegera(item) {
  return el => {
    el.innerHTML = `<div class="kartu segera"><div class="ikon-besar">${ikon(item.ikon)}</div>
      <h3>${esc(item.judul)}</h3>
      <p>Menu ini dibuat di <b>Tahap ${item.tahap}: ${esc(NAMA_TAHAP[item.tahap])}</b>. Saat ini sudah selesai sampai Tahap 5.</p></div>`;
  };
}
