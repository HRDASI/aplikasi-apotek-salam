// Jualan Online: Katalog Online (memilih produk yang tampil di website, foto, deskripsi).
// Obat keras/OKT/psikotropika/narkotika & wajib resep tidak bisa ditampilkan (dijaga server: boleh_online).
import { rute, sb, bisa, ambilRef } from '../inti.js?v=1.29.0';
import { ikon } from '../menu.js?v=1.29.0';
import { esc, angka, rupiah, toast, modal, pesanGalat, judulHalaman } from '../ui.js?v=1.29.0';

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
