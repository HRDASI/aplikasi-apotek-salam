// Jualan Online: Katalog Online (memilih produk yang tampil di website, foto, deskripsi).
// Obat keras/OKT/psikotropika/narkotika & wajib resep tidak bisa ditampilkan (dijaga server: boleh_online).
import { rute, sb, bisa, ambilRef } from '../inti.js?v=1.34.1';
import { ikon } from '../menu.js?v=1.34.1';
import { esc, angka, rupiah, toast, modal, pesanGalat, judulHalaman } from '../ui.js?v=1.34.1';

const PER = 50;
const FILTER = [['belum', 'Belum tampil'], ['tampil', 'Sudah tampil'], ['dilarang', 'Tidak boleh online'], ['semua', 'Semua']];
const NAMA_GOL = { bebas: 'Bebas', bebas_terbatas: 'Bebas terbatas', keras: 'Keras', okt: 'OKT', psikotropika: 'Psikotropika', narkotika: 'Narkotika', jamu: 'Jamu/Herbal', alkes: 'Alkes', kosmetik: 'Kosmetik', suplemen: 'Suplemen', lainnya: 'Lainnya' };
export const urlFoto = p => p ? sb.storage.from('katalog').getPublicUrl(p).data.publicUrl : '';
const kotakFoto = (p, uk = 44) => p ? `<img src="${esc(urlFoto(p))}" alt="" loading="lazy" style="width:${uk}px;height:${uk}px;object-fit:cover;border-radius:8px;border:1px solid var(--garis,#e5e7eb)">`
  : `<span style="display:inline-grid;place-items:center;width:${uk}px;height:${uk}px;border-radius:8px;background:var(--latar-2,#f1f5f9);color:var(--teks-2);font-size:10px">foto</span>`;

async function rpc(nama, arg) { const { data, error } = await sb.rpc(nama, arg); if (error) throw error; return data; }

// Foto dikecilkan ke maks 800 px, JPEG, supaya cepat dibuka di HP
function kecilkan(file, maks = 800) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? res(b) : rej(new Error('Gagal memproses foto')), 'image/jpeg', 0.85); URL.revokeObjectURL(img.src);
    };
    img.onerror = () => rej(new Error('File bukan gambar'));
    img.src = URL.createObjectURL(file);
  });
}

rute('online/katalog', async el => {
  const kategori = await ambilRef('kategori').catch(() => []);
  const st = { filter: 'belum', q: '', kat: '', stok: true, hal: 0, data: [], total: 0, pilih: new Set() };
  el.innerHTML = judulHalaman('Katalog Online', 'Jualan Online / Katalog Online') +
    `<div data-ringkas></div>
    <div class="kartu"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${FILTER.map(([k, l]) => `<button class="tombol kecil ${k === st.filter ? '' : 'kedua'}" data-filter="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="alat-tabel">
        <div class="cari">${ikon('cari')}<input class="input" placeholder="Cari nama, kode, zat aktif, barcode..." data-q></div>
        <select class="input" style="width:auto" data-kat><option value="">Semua kategori</option>${kategori.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('')}</select>
        <label class="cek" style="margin:0"><input type="checkbox" data-stok checked> Hanya yang ada stok</label>
        <span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
      <div data-massal style="display:none;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><b data-jml-pilih></b>
        <button class="tombol kecil" data-massal-tampil>Tampilkan di website</button><button class="tombol kedua kecil" data-massal-sembunyi>Sembunyikan</button>
        <button class="tombol kedua kecil" data-batal-pilih>Batal pilih</button></div>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th style="width:30px"><input type="checkbox" data-pilih-semua title="Pilih semua di halaman ini"></th><th>Foto</th><th>Produk</th><th>Golongan</th><th class="angka">Harga</th><th class="angka">Stok</th><th>Website</th><th></th></tr></thead><tbody data-isi></tbody></table></div>
      <div class="paging" data-paging style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"></div></div>`;

  async function ringkas() {
    const r = await rpc('katalog_ringkas').catch(() => null); if (!r) return;
    el.querySelector('[data-ringkas]').innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">${[['Tampil di website', r.tampil, 'hijau'], ['Boleh, belum tampil', r.belum, ''], ['Tampil tanpa foto', r.tanpa_foto, r.tanpa_foto ? 'oranye' : ''], ['Tidak boleh online', r.dilarang, 'merah']]
      .map(([l, v, w]) => `<div class="kartu" style="margin:0;padding:10px 14px;flex:1;min-width:140px"><small style="color:var(--teks-2)">${l}</small><div style="font-size:20px;font-weight:800"><span class="chip ${w}" style="font-size:18px">${angka(v)}</span></div></div>`).join('')}</div>
      <p class="pesan" style="margin:0 0 14px">Obat keras, OKT, psikotropika, narkotika, dan produk <b>wajib resep</b> otomatis tidak bisa tampil di website. Stok tidak ditampilkan dalam angka, hanya "Tersedia" / "Habis".</p>`;
  }
  async function muat() {
    const isi = el.querySelector('[data-isi]');
    isi.innerHTML = '<tr><td class="kosong" colspan="8">Memuat...</td></tr>';
    try { st.data = await rpc('katalog_admin', { p_cari: st.q || null, p_filter: st.filter, p_kategori: st.kat ? Number(st.kat) : null, p_stok: st.stok, p_batas: PER, p_mulai: st.hal * PER }); }
    catch (e) { isi.innerHTML = `<tr><td class="kosong" colspan="8">${esc(pesanGalat(e))}</td></tr>`; return; }
    st.total = Number(st.data[0]?.total || 0);
    el.querySelector('[data-info]').textContent = `${angka(st.total)} produk`;
    const boleh = bisa('online.katalog');
    isi.innerHTML = st.data.length ? st.data.map((r, i) => `<tr><td>${r.boleh && boleh ? `<input type="checkbox" data-pilih="${r.id}" ${st.pilih.has(r.id) ? 'checked' : ''}>` : ''}</td>
      <td data-label="Foto">${kotakFoto(r.foto_path)}</td>
      <td data-label="Produk"><b>${esc(r.nama)}</b><br><small style="color:var(--teks-2)">${esc([r.kode, r.kategori].filter(Boolean).join(' · '))}</small>${r.deskripsi ? `<br><small>${esc(r.deskripsi.slice(0, 80))}${r.deskripsi.length > 80 ? '…' : ''}</small>` : ''}</td>
      <td data-label="Golongan">${esc(NAMA_GOL[r.golongan] || r.golongan)}${r.boleh ? '' : '<br><span class="chip merah">Tidak boleh online</span>'}</td>
      <td data-label="Harga" class="angka">${rupiah(r.harga_jual)}<small style="color:var(--teks-2)">/${esc(r.satuan || '')}</small></td>
      <td data-label="Stok" class="angka">${Number(r.stok) > 0 ? angka(r.stok) : '<span class="chip">Habis</span>'}</td>
      <td data-label="Website">${r.boleh ? `<label class="cek" style="margin:0"><input type="checkbox" data-tampil="${i}" ${r.tampil ? 'checked' : ''} ${boleh ? '' : 'disabled'}> ${r.tampil ? 'Tampil' : 'Tidak'}</label>` : '-'}</td>
      <td>${r.boleh && boleh ? `<button class="tombol kedua kecil" data-ubah="${i}">Foto & deskripsi</button>` : ''}</td></tr>`).join('')
      : '<tr><td class="kosong" colspan="8">Tidak ada produk pada pilihan ini.</td></tr>';
    const hal = Math.ceil(st.total / PER);
    el.querySelector('[data-paging]').innerHTML = hal > 1 ? `<button class="tombol kedua kecil" data-hal="-1" ${st.hal ? '' : 'disabled'}>‹ Sebelumnya</button><span style="align-self:center">Hal ${st.hal + 1} / ${hal}</span><button class="tombol kedua kecil" data-hal="1" ${st.hal + 1 < hal ? '' : 'disabled'}>Berikutnya ›</button>` : '';
    el.querySelector('[data-pilih-semua]').checked = false;
    gambarMassal();
  }
  function gambarMassal() {
    const m = el.querySelector('[data-massal]'); m.style.display = st.pilih.size ? 'flex' : 'none';
    el.querySelector('[data-jml-pilih]').textContent = `${angka(st.pilih.size)} produk dipilih`;
  }
  const muatUlang = () => { st.hal = 0; muat(); };
  async function massal(tampil) {
    try { const n = await rpc('atur_tampil_katalog', { p_ids: [...st.pilih], p_tampil: tampil }); toast(`${angka(n)} produk ${tampil ? 'ditampilkan' : 'disembunyikan'}`, 'sukses'); st.pilih.clear(); muat(); ringkas(); }
    catch (e) { toast(pesanGalat(e), 'galat'); }
  }

  let jeda;
  el.querySelector('[data-q]').addEventListener('input', e => { clearTimeout(jeda); jeda = setTimeout(() => { st.q = e.target.value.trim(); muatUlang(); }, 300); });
  el.addEventListener('change', async e => {
    const t = e.target;
    if (t.matches('[data-kat]')) { st.kat = t.value; muatUlang(); }
    else if (t.matches('[data-stok]')) { st.stok = t.checked; muatUlang(); }
    else if (t.matches('[data-pilih]')) { t.checked ? st.pilih.add(Number(t.dataset.pilih)) : st.pilih.delete(Number(t.dataset.pilih)); gambarMassal(); }
    else if (t.matches('[data-pilih-semua]')) { el.querySelectorAll('[data-pilih]').forEach(c => { c.checked = t.checked; t.checked ? st.pilih.add(Number(c.dataset.pilih)) : st.pilih.delete(Number(c.dataset.pilih)); }); gambarMassal(); }
    else if (t.matches('[data-tampil]')) {
      const r = st.data[t.dataset.tampil];
      try { await rpc('simpan_katalog', { p_produk: r.id, p_tampil: t.checked, p_deskripsi: r.deskripsi, p_foto_path: r.foto_path }); r.tampil = t.checked; t.nextSibling.textContent = t.checked ? ' Tampil' : ' Tidak'; ringkas(); }
      catch (er) { t.checked = !t.checked; toast(pesanGalat(er), 'galat'); }
    }
  });
  el.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]');
    if (f) { st.filter = f.dataset.filter; st.pilih.clear(); el.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('kedua', b !== f)); return muatUlang(); }
    const h = e.target.closest('[data-hal]'); if (h) { st.hal += Number(h.dataset.hal); return muat(); }
    if (e.target.closest('[data-massal-tampil]')) return massal(true);
    if (e.target.closest('[data-massal-sembunyi]')) return massal(false);
    if (e.target.closest('[data-batal-pilih]')) { st.pilih.clear(); el.querySelectorAll('[data-pilih]').forEach(c => { c.checked = false; }); return gambarMassal(); }
    const u = e.target.closest('[data-ubah]'); if (u) ubah(st.data[u.dataset.ubah]);
  });

  function ubah(r) {
    let foto = r.foto_path, baru = null;
    modal({ judul: r.nama, isi: `<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">
        <div data-pratinjau>${kotakFoto(foto, 140)}</div>
        <div style="flex:1;min-width:200px"><label class="isian"><span>Foto produk</span><input type="file" accept="image/*" data-file></label>
          <small style="color:var(--teks-2)">Foto dikecilkan otomatis (maks 800 px). Pakai foto kemasan yang jelas, latar polos.</small>
          ${foto ? '<p style="margin:8px 0 0"><button class="tombol kedua kecil" data-hapus-foto>Hapus foto</button></p>' : ''}</div></div>
      <label class="isian" style="margin-top:12px"><span>Deskripsi singkat (tampil di website)</span><textarea rows="4" maxlength="1000" data-desk placeholder="mis. Madu murni untuk membantu menjaga daya tahan tubuh. Isi 250 ml.">${esc(r.deskripsi || '')}</textarea></label>
      <small style="color:var(--teks-2)">Tulis kegunaan umum & isi kemasan. Hindari klaim menyembuhkan penyakit.</small>
      <label class="cek" style="margin-top:10px"><input type="checkbox" data-tampil-m ${r.tampil ? 'checked' : ''}> Tampilkan di website</label>`,
      saatBuka: m => {
        m.querySelector('[data-file]').onchange = async ev => {
          const f = ev.target.files[0]; if (!f) return;
          try { baru = await kecilkan(f); m.querySelector('[data-pratinjau]').innerHTML = `<img src="${URL.createObjectURL(baru)}" style="width:140px;height:140px;object-fit:cover;border-radius:8px">`; }
          catch (er) { toast(pesanGalat(er), 'galat'); }
        };
        m.querySelector('[data-hapus-foto]')?.addEventListener('click', () => { foto = null; baru = null; m.querySelector('[data-pratinjau]').innerHTML = kotakFoto(null, 140); });
      },
      tombol: [{ teks: 'Batal', kelas: 'kedua' }, { teks: 'Simpan', aksi: async m => {
        const lama = r.foto_path;
        if (baru) {
          const path = `produk/${r.id}-${Date.now()}.jpg`;
          const { error } = await sb.storage.from('katalog').upload(path, baru, { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (error) throw error;
          foto = path;
        }
        await rpc('simpan_katalog', { p_produk: r.id, p_tampil: m.querySelector('[data-tampil-m]').checked, p_deskripsi: m.querySelector('[data-desk]').value, p_foto_path: foto });
        if (lama && lama !== foto) sb.storage.from('katalog').remove([lama]);
        toast('Tersimpan', 'sukses'); muat(); ringkas();
      } }] });
  }

  ringkas(); muat();
});

// ===================== Pesanan Online =====================
const ST_PO = { baru: ['Baru', 'oranye'], diproses: ['Diproses', 'teal'], siap: ['Siap diambil/diantar', 'teal'], selesai: ['Selesai', 'hijau'], batal: ['Batal', 'merah'] };
const chipPO = s => `<span class="chip ${ST_PO[s]?.[1] || ''}">${esc(ST_PO[s]?.[0] || s)}</span>`;
const noWA = t => { const n = String(t || '').replace(/\D/g, ''); return n.startsWith('0') ? '62' + n.slice(1) : n.startsWith('8') ? '62' + n : n; };
const jamTgl = v => v ? new Date(v).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

export async function hitungPesananBaru() {
  if (!bisa('online.pesanan') && !bisa('penjualan.kasir')) return 0;
  const { count } = await sb.from('pesanan_online').select('id', { count: 'exact', head: true }).eq('status', 'baru');
  return count || 0;
}

rute('online/pesanan', async el => {
  el.innerHTML = judulHalaman('Pesanan Online', 'Jualan Online / Pesanan Online') + `<div class="kartu"><div class="alat-tabel">
      <select class="input" style="width:auto" data-st><option value="aktif">Perlu diproses</option><option value="selesai">Selesai</option><option value="batal">Batal</option><option value="">Semua</option></select>
      <span style="margin-left:auto;color:var(--teks-2)" data-info></span></div>
      <p style="color:var(--teks-2);margin:0 0 10px">Pesanan dari website. Hubungi pemesan lewat WA untuk konfirmasi (stok, ongkir bila diantar), lalu <b>Proses di Kasir</b> saat barang diambil/dibayar.</p>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Nomor</th><th>Waktu</th><th>Pemesan</th><th>Cara</th><th class="angka">Perkiraan</th><th>Status</th></tr></thead><tbody data-isi></tbody></table></div></div>`;
  let data = [];
  const muat = async () => {
    const st = el.querySelector('[data-st]').value, isi = el.querySelector('[data-isi]');
    isi.innerHTML = '<tr><td class="kosong" colspan="6">Memuat...</td></tr>';
    let q = sb.from('pesanan_online').select('*, item:pesanan_online_item(*)').order('waktu', { ascending: st === 'aktif' }).limit(200);
    q = st === 'aktif' ? q.in('status', ['baru', 'diproses', 'siap']) : st ? q.eq('status', st) : q;
    const { data: d, error } = await q;
    if (error) { isi.innerHTML = `<tr><td class="kosong" colspan="6">${esc(pesanGalat(error))}</td></tr>`; return; }
    data = d;
    el.querySelector('[data-info]').textContent = `${angka(d.length)} pesanan`;
    isi.innerHTML = d.length ? d.map((p, i) => `<tr style="cursor:pointer" data-buka="${i}"><td data-label="Nomor"><b>${esc(p.no)}</b></td><td data-label="Waktu">${jamTgl(p.waktu)}</td>
      <td data-label="Pemesan">${esc(p.nama)}<br><small style="color:var(--teks-2)">${esc(p.telp)}</small></td><td data-label="Cara">${p.cara === 'antar' ? '🛵 Antar' : '🏪 Ambil'}</td>
      <td data-label="Perkiraan" class="angka">${rupiah(p.total)}</td><td data-label="Status">${chipPO(p.status)}</td></tr>`).join('')
      : `<tr><td class="kosong" colspan="6">${st === 'aktif' ? 'Tidak ada pesanan yang perlu diproses. 👍' : 'Belum ada pesanan.'}</td></tr>`;
  };
  const ubahStatus = async (p, s, alasan = null) => { const { error } = await sb.rpc('ubah_pesanan_online', { p_id: p.id, p_status: s, p_alasan: alasan, p_penjualan: null }); if (error) throw error; toast('Status diperbarui', 'sukses'); muat(); };
  function buka(p) {
    const aktif = !['selesai', 'batal'].includes(p.status);
    const teksWA = `Assalamu'alaikum ${p.nama}, kami dari Apotek Salam. Pesanan ${p.no} sudah kami terima` + (p.cara === 'antar' ? '. Untuk pengantaran, ongkirnya Rp ... Mohon konfirmasinya.' : ' dan sedang kami siapkan. Kami kabari bila sudah siap diambil.');
    const tombol = [{ teks: 'Tutup', kelas: 'kedua' }];
    if (aktif) {
      tombol.push({ teks: 'Batalkan', kelas: 'bahaya', aksi: async () => {
        modal({ judul: 'Batalkan ' + p.no, ukuran: 'kecil', isi: '<label class="isian"><span>Alasan</span><input data-alasan placeholder="mis. stok habis, pemesan membatalkan"></label>',
          tombol: [{ teks: 'Kembali', kelas: 'kedua' }, { teks: 'Batalkan Pesanan', kelas: 'bahaya', aksi: async m => { await ubahStatus(p, 'batal', m.querySelector('[data-alasan]').value); } }] });
      } });
      if (p.status === 'baru') tombol.push({ teks: 'Tandai Diproses', kelas: 'kedua', aksi: () => ubahStatus(p, 'diproses') });
      if (['baru', 'diproses'].includes(p.status)) tombol.push({ teks: 'Siap diambil/diantar', kelas: 'kedua', aksi: () => ubahStatus(p, 'siap') });
      if (bisa('penjualan.kasir')) tombol.push({ teks: 'Proses di Kasir', aksi: async () => {
        sessionStorage.setItem('online-ke-kasir', JSON.stringify({ id: p.id, no: p.no, nama: p.nama, items: p.item.filter(i => i.produk_id).map(i => ({ produk_id: i.produk_id, qty: Number(i.qty) })) }));
        if (p.status === 'baru') await sb.rpc('ubah_pesanan_online', { p_id: p.id, p_status: 'diproses', p_alasan: null, p_penjualan: null });
        location.hash = '#/penjualan/kasir';
      } });
    }
    modal({ judul: 'Pesanan ' + p.no, ukuran: 'besar', isi: `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${chipPO(p.status)}<span>${jamTgl(p.waktu)}</span><span>${p.cara === 'antar' ? '🛵 Diantar' : '🏪 Diambil di apotek'}</span></div>
        <p style="margin:0 0 6px"><b>${esc(p.nama)}</b> · ${esc(p.telp)} <a class="tombol kedua kecil" target="_blank" rel="noopener" href="https://wa.me/${noWA(p.telp)}?text=${encodeURIComponent(teksWA)}">WA pemesan</a></p>
        ${p.alamat ? `<p style="margin:0 0 6px">Alamat: ${esc(p.alamat)}</p>` : ''}${p.catatan ? `<p style="margin:0 0 6px">Catatan: ${esc(p.catatan)}</p>` : ''}
        ${p.alasan_batal ? `<p class="pesan galat">Dibatalkan: ${esc(p.alasan_batal)}</p>` : ''}
        <div class="bungkus-tabel"><table class="tabel"><thead><tr><th>Barang</th><th class="angka">Jumlah</th><th class="angka">Harga</th><th class="angka">Subtotal</th></tr></thead><tbody>
        ${p.item.map(i => `<tr><td>${esc(i.nama)}</td><td class="angka">${angka(i.qty)} ${esc(i.satuan || '')}</td><td class="angka">${rupiah(i.harga)}</td><td class="angka">${rupiah(i.subtotal)}</td></tr>`).join('')}
        <tr><td colspan="3" style="text-align:right"><b>Perkiraan total</b></td><td class="angka"><b>${rupiah(p.total)}</b></td></tr></tbody></table></div>
        <small style="color:var(--teks-2)">Harga mengikuti harga jual saat dipesan. Harga akhir, diskon, dan ongkir dihitung di Kasir.</small>
        ${p.diubah ? `<p style="color:var(--teks-2);margin:8px 0 0">Terakhir diubah ${jamTgl(p.diubah)} oleh ${esc(p.diubah_oleh || '')}</p>` : ''}`, tombol });
  }
  el.querySelector('[data-st]').onchange = muat;
  el.addEventListener('click', e => { const tr = e.target.closest('[data-buka]'); if (tr) buka(data[tr.dataset.buka]); });
  muat();
});

// ===================== Pengaturan Website =====================
rute('online/pengaturan', async el => {
  const [{ data: k }, { data: outlet }] = await Promise.all([sb.from('konfigurasi').select('nilai').eq('kunci', 'online').maybeSingle(), sb.from('outlet').select('id,nama,alamat,telp').eq('aktif', true).order('id')]);
  const v = k?.nilai || {}, boleh = bisa('online.pengaturan');
  const layanan = (v.layanan || []).join('\n');
  el.innerHTML = judulHalaman('Pengaturan Website', 'Jualan Online / Pengaturan Website') + `<form class="kartu" data-f onsubmit="return false">
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px">
      <label class="cek" style="margin:0"><input type="checkbox" name="aktif" ${v.aktif ? 'checked' : ''}> <b>Website aktif</b> (katalog tampil untuk umum)</label>
      <label class="cek" style="margin:0"><input type="checkbox" name="pesan_aktif" ${v.pesan_aktif !== false ? 'checked' : ''}> Terima pesanan online</label>
      <label class="cek" style="margin:0"><input type="checkbox" name="antar" ${v.antar ? 'checked' : ''}> Layanan antar</label></div>
    <div class="form-grid">
      <label class="isian"><span>Outlet untuk stok & pesanan</span><select name="outlet_id">${(outlet || []).map(o => `<option value="${o.id}" ${Number(v.outlet_id) === o.id ? 'selected' : ''}>${esc(o.nama)}</option>`).join('')}</select></label>
      <label class="isian"><span>Nomor WhatsApp pesanan</span><input name="wa" value="${esc(v.wa || '')}" placeholder="kosong = nomor di Profil Bisnis"></label>
      <label class="isian"><span>Judul website</span><input name="judul" value="${esc(v.judul || 'Apotek Salam')}"></label>
      <label class="isian"><span>Slogan singkat</span><input name="tagline" value="${esc(v.tagline || '')}"></label>
      <label class="isian lebar"><span>Tentang apotek</span><textarea name="tentang" rows="3">${esc(v.tentang || '')}</textarea></label>
      <label class="isian lebar"><span>Jam buka</span><textarea name="jam" rows="2" placeholder="mis. Setiap hari 07.00–22.00">${esc(v.jam || '')}</textarea></label>
      <label class="isian lebar"><span>Alamat (kosong = alamat outlet)</span><input name="alamat" value="${esc(v.alamat || '')}"></label>
      <label class="isian lebar"><span>Link Google Maps</span><input name="maps" value="${esc(v.maps || '')}" placeholder="https://maps.app.goo.gl/..."></label>
      <label class="isian lebar"><span>Layanan (satu per baris)</span><textarea name="layanan" rows="5" placeholder="Tebus resep dokter\nKonsultasi obat dengan apoteker">${esc(layanan)}</textarea></label>
      <label class="isian lebar"><span>Keterangan layanan antar</span><input name="catatan_antar" value="${esc(v.catatan_antar || '')}"></label>
    </div>
    ${boleh ? '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="tombol" data-simpan>Simpan</button></div>' : ''}</form>
    <p class="pesan" style="margin-top:0">Semua teks di sini tampil untuk umum di website. Pastikan benar sebelum mengaktifkan.</p>`;
  if (!boleh) el.querySelectorAll('[data-f] input,[data-f] select,[data-f] textarea').forEach(i => { i.disabled = true; });
  el.querySelector('[data-simpan]')?.addEventListener('click', async () => {
    const f = el.querySelector('[data-f]');
    const p = { aktif: f.aktif.checked, pesan_aktif: f.pesan_aktif.checked, antar: f.antar.checked, outlet_id: Number(f.outlet_id.value) || null,
      wa: f.wa.value.trim(), judul: f.judul.value.trim(), tagline: f.tagline.value.trim(), tentang: f.tentang.value.trim(), jam: f.jam.value.trim(), alamat: f.alamat.value.trim(),
      maps: f.maps.value.trim(), layanan: f.layanan.value.split('\n').map(x => x.trim()).filter(Boolean), catatan_antar: f.catatan_antar.value.trim() };
    if (p.maps && !/^https:\/\//.test(p.maps)) return toast('Link Maps harus diawali https://', 'galat');
    const { error } = await sb.rpc('simpan_info_toko', { p });
    if (error) return toast(pesanGalat(error), 'galat');
    toast('Tersimpan', 'sukses');
  });
});

// ===================== Tanya AI (Claude) =====================
rute('online/ai', async el => {
  let d;
  try { const r = await sb.rpc('ai_ringkas'); if (r.error) throw r.error; d = r.data; } catch (e) { el.innerHTML = `<div class="pesan galat">${esc(pesanGalat(e))}</div>`; return; }
  const c = d.cfg || {}, batas = Number(c.batas_bulanan_rp || 100000), pakai = Number(d.bulan_rp || 0), persen = batas ? Math.min(100, Math.round(pakai / batas * 100)) : 0;
  const kotak = (l, v, w = '') => `<div class="kartu" style="margin:0;padding:10px 14px;flex:1;min-width:150px"><small style="color:var(--teks-2)">${l}</small><div style="font-size:20px;font-weight:800"><span class="chip ${w}" style="font-size:18px">${v}</span></div></div>`;
  el.innerHTML = judulHalaman('Tanya AI', 'Jualan Online / Tanya AI') +
    `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">${kotak('Biaya bulan ini', rupiah(pakai), persen >= 90 ? 'merah' : persen >= 70 ? 'oranye' : 'hijau')}${kotak('Terpakai dari batas', persen + '%')}${kotak('Pertanyaan bulan ini', angka(d.bulan_tanya))}${kotak('Pertanyaan hari ini', angka(d.hari_tanya))}</div>
    <form class="kartu" data-f onsubmit="return false"><h3 style="margin-top:0">Pengaturan AI pelanggan (Si Lamlam di website)</h3>
      <label class="cek"><input type="checkbox" name="aktif" ${c.aktif ? 'checked' : ''}> <b>Tanya Asisten aktif</b> di website (tampil bila website juga aktif)</label>
      <div class="form-grid" style="margin-top:10px">
        <label class="isian"><span>Batas biaya per bulan (Rp)</span><input type="number" name="batas_bulanan_rp" min="0" max="2000000" step="1000" value="${batas}"></label>
        <label class="isian"><span>Maks. pertanyaan per pengunjung per hari</span><input type="number" name="per_pengunjung_harian" min="1" max="100" value="${Number(c.per_pengunjung_harian || 15)}"></label>
        <label class="isian"><span>Maks. pertanyaan per hari (semua)</span><input type="number" name="per_hari" min="1" max="10000" value="${Number(c.per_hari || 800)}"></label>
        <label class="isian"><span>Kurs US$ → Rp</span><input type="number" name="kurs" min="10000" max="30000" value="${Number(c.kurs || 16500)}"></label>
      </div>
      <p style="color:var(--teks-2);margin:8px 0 0">Model: Claude Haiku 5.5. Bila batas bulanan tercapai, chat otomatis berhenti dan pengunjung diarahkan ke WhatsApp. Biaya dihitung dari jumlah token yang dilaporkan Claude.</p>
      ${bisa('online.ai') ? '<div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="tombol" data-simpan>Simpan</button></div>' : ''}</form>
    <div class="kartu"><h3 style="margin-top:0">50 pertanyaan terakhir</h3><p style="color:var(--teks-2);margin:0 0 10px">Untuk evaluasi jawaban. Bila ada jawaban yang keliru, catat dan sampaikan agar aturannya diperbaiki. Riwayat disimpan 180 hari.</p>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Waktu</th><th>Pertanyaan</th><th>Jawaban</th><th class="angka">Biaya</th></tr></thead><tbody>
      ${(d.terakhir || []).length ? d.terakhir.map(x => `<tr><td data-label="Waktu">${jamTgl(x.waktu)}${x.status !== 'ok' ? `<br><span class="chip oranye">${esc(x.status)}</span>` : ''}</td><td data-label="Pertanyaan">${esc(x.pertanyaan || '')}</td>
        <td data-label="Jawaban" style="white-space:pre-line;max-width:460px">${esc(x.jawaban || '')}</td><td data-label="Biaya" class="angka">Rp ${angka(x.biaya_rp)}</td></tr>`).join('') : '<tr><td class="kosong" colspan="4">Belum ada pertanyaan.</td></tr>'}</tbody></table></div></div>`;
  aiTim(el);
  el.querySelector('[data-simpan]')?.addEventListener('click', async () => {
    const f = el.querySelector('[data-f]');
    const p = { aktif: f.aktif.checked, batas_bulanan_rp: Number(f.batas_bulanan_rp.value), per_pengunjung_harian: Number(f.per_pengunjung_harian.value), per_hari: Number(f.per_hari.value), kurs: Number(f.kurs.value) };
    const { error } = await sb.rpc('simpan_ai', { p });
    if (error) return toast(pesanGalat(error), 'galat');
    toast('Tersimpan', 'sukses');
  });
});

// ----- Asisten Apoteker AI (tim): ringkasan & pengaturan, tampil di halaman Tanya AI -----
async function aiTim(el) {
  const w = document.createElement('div'); el.append(w);
  const { data: d, error } = await sb.rpc('ai_tim_ringkas');
  if (error) { w.innerHTML = `<div class="pesan galat">${esc(pesanGalat(error))}</div>`; return; }
  const c = d.cfg || {}, batas = Number(c.batas_bulanan_rp || 150000), pakai = Number(d.bulan_rp || 0), persen = batas ? Math.min(100, Math.round(pakai / batas * 100)) : 0;
  w.innerHTML = `<h2 style="margin:24px 0 12px">Asisten Apoteker AI (tim)</h2>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">
      <div class="kartu" style="margin:0;padding:10px 14px;flex:1;min-width:150px"><small style="color:var(--teks-2)">Biaya bulan ini</small><div style="font-size:20px;font-weight:800"><span class="chip ${persen >= 90 ? 'merah' : persen >= 70 ? 'oranye' : 'hijau'}" style="font-size:18px">${rupiah(pakai)}</span></div></div>
      <div class="kartu" style="margin:0;padding:10px 14px;flex:1;min-width:150px"><small style="color:var(--teks-2)">Terpakai dari batas</small><div style="font-size:20px;font-weight:800">${persen}%</div></div>
      <div class="kartu" style="margin:0;padding:10px 14px;flex:1;min-width:150px"><small style="color:var(--teks-2)">Pertanyaan bulan ini</small><div style="font-size:20px;font-weight:800">${angka(d.bulan_tanya)}</div></div></div>
    <form class="kartu" data-ft onsubmit="return false"><h3 style="margin-top:0">Pengaturan AI tim</h3>
      <label class="cek"><input type="checkbox" name="aktif" ${c.aktif ? 'checked' : ''}> <b>Asisten Apoteker AI aktif</b> (menu Pelayanan Apotek → Asisten Apoteker AI)</label>
      <div class="form-grid" style="margin-top:10px">
        <label class="isian"><span>Batas biaya per bulan (Rp)</span><input type="number" name="batas_bulanan_rp" min="0" max="2000000" step="1000" value="${batas}"></label>
        <label class="isian"><span>Maks. pertanyaan per karyawan per hari</span><input type="number" name="per_orang_harian" min="1" max="200" value="${Number(c.per_orang_harian || 40)}"></label></div>
      <p style="color:var(--teks-2);margin:8px 0 0">Model: Claude Haiku 5.5. Hanya karyawan dengan akses <b>Pelayanan Apotek → Asisten Apoteker AI</b> di Peran yang bisa memakai. AI hanya bisa membaca produk & stok, tanpa data pasien.</p>
      ${bisa('online.ai') ? '<div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="tombol" data-simpan-tim>Simpan</button></div>' : ''}</form>
    <div class="kartu"><h3 style="margin-top:0">Pemakaian per karyawan (bulan ini)</h3>
      ${(d.per_orang || []).length ? `<div class="bungkus-tabel"><table class="tabel"><thead><tr><th>Karyawan</th><th class="angka">Pertanyaan</th><th class="angka">Biaya</th></tr></thead><tbody>${d.per_orang.map(x => `<tr><td>${esc(x.nama || '-')}</td><td class="angka">${angka(x.tanya)}</td><td class="angka">${rupiah(x.biaya_rp)}</td></tr>`).join('')}</tbody></table></div>` : '<p style="color:var(--teks-2);margin:0">Belum ada pemakaian.</p>'}</div>
    <div class="kartu"><h3 style="margin-top:0">50 pertanyaan terakhir (tim)</h3>
      <div class="bungkus-tabel"><table class="tabel kartu-hp"><thead><tr><th>Waktu</th><th>Karyawan</th><th>Pertanyaan</th><th>Jawaban</th></tr></thead><tbody>
      ${(d.terakhir || []).length ? d.terakhir.map(x => `<tr><td data-label="Waktu">${jamTgl(x.waktu)}${x.status !== 'ok' ? `<br><span class="chip oranye">${esc(x.status)}</span>` : ''}</td><td data-label="Karyawan">${esc(x.pengguna_nama || '')}</td>
        <td data-label="Pertanyaan">${esc(x.pertanyaan || '')}</td><td data-label="Jawaban" style="white-space:pre-line;max-width:460px">${esc(x.jawaban || '')}</td></tr>`).join('') : '<tr><td class="kosong" colspan="4">Belum ada pertanyaan.</td></tr>'}</tbody></table></div></div>`;
  w.querySelector('[data-simpan-tim]')?.addEventListener('click', async () => {
    const f = w.querySelector('[data-ft]');
    const { error: e2 } = await sb.rpc('simpan_ai_tim', { p: { aktif: f.aktif.checked, batas_bulanan_rp: Number(f.batas_bulanan_rp.value), per_orang_harian: Number(f.per_orang_harian.value) } });
    if (e2) return toast(pesanGalat(e2), 'galat');
    toast('Tersimpan', 'sukses');
  });
}
