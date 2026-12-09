// Layar penuh Kasir: menu & bar disembunyikan, lalu layar penuh browser (bila didukung) pada sentuhan pertama.
// Semua akun: menyala tiap kali halaman Kasir dibuka. Bila dimatikan, tetap mati sampai meninggalkan halaman Kasir.
import { S } from './inti.js?v=1.34.1';
import { toast } from './ui.js?v=1.34.1';

const KUNCI = 'apotek-fokus', akar = document.documentElement;
const diKasir = () => location.hash.startsWith('#/penjualan/kasir');
let dimatikan = false;   // dimatikan sementara selama masih di halaman Kasir
export const peranKasir = () => (S.peran?.nama || '').trim().toLowerCase() === 'kasir';
export const aktif = () => !!S.pengguna && !dimatikan;
const penuhAsli = () => !!document.fullscreenElement;
const penuhF11 = () => !penuhAsli() && matchMedia('(display-mode: fullscreen)').matches;
let kunciEsc = false, cetakPada = 0;

async function masukPenuh() {
  if (penuhAsli() || penuhF11() || !akar.requestFullscreen) return;
  try { await akar.requestFullscreen({ navigationUI: 'hide' }); } catch { return; }
  try { await navigator.keyboard.lock(['Escape']); kunciEsc = true; } catch { kunciEsc = false; }      // Esc tetap dipakai menutup jendela
}
function keluarPenuh() { if (penuhAsli()) document.exitFullscreen().catch(() => {}); }

export function terapkan() {
  if (!diKasir()) dimatikan = false;
  const ya = aktif() && diKasir();
  document.body.classList.toggle('fokus-kasir', ya);
  document.querySelectorAll('.keluar-fokus').forEach(x => x.remove());
  if (!ya) keluarPenuh();
  // formulir buka sesi belum punya tombolnya
  else if (!document.querySelector('.kasir [data-fokus]')) document.querySelector('[data-konten]')?.insertAdjacentHTML('beforeend', '<button class="tombol kedua kecil keluar-fokus" data-fokus>Keluar layar penuh (Esc)</button>');
  document.querySelectorAll('.kasir [data-fokus]').forEach(b => {
    const t = b.querySelector('[data-fokus-teks]');
    if (t) { t.textContent = ya ? 'Keluar' : 'Layar penuh'; b.classList.toggle('nyala', ya); }
    else b.textContent = ya ? '⛶ Keluar layar penuh' : '⛶ Layar penuh';
    b.title = ya ? 'Keluar layar penuh (Esc)' : 'Layar penuh (F11)';
  });
}
export function atur(v) {
  dimatikan = !v;
  if (!v && penuhF11()) toast('Tekan F11 untuk menampilkan kembali taskbar.');
  terapkan();
  if (v) masukPenuh();
}
export function lupakan() { dimatikan = false; try { localStorage.removeItem(KUNCI); } catch { /* abaikan */ } document.body.classList.remove('fokus-kasir'); keluarPenuh(); }

const menyala = () => document.body.classList.contains('fokus-kasir');
document.addEventListener('click', e => { if (e.target.closest('[data-fokus]')) { e.preventDefault(); atur(!menyala()); } });
// layar penuh browser hanya boleh diminta setelah ada klik / tombol
addEventListener('pointerup', e => { if (menyala() && !e.target.closest?.('[data-fokus],a')) masukPenuh(); }, true);
document.addEventListener('keydown', e => {
  if (!S.pengguna || !diKasir()) return;
  if (e.key === 'F11') {
    if (penuhF11()) { if (menyala()) atur(false); return; }      // dibiarkan: Chrome sendiri yang keluar
    e.preventDefault(); return atur(!menyala());
  }
  if (!menyala()) return;
  if (e.key !== 'Escape') return void (e.key.length === 1 || e.key === 'Enter' ? masukPenuh() : 0);
  if (document.querySelector('.latar-modal') || document.querySelector('.konten .hasil-cari:not(.sembunyi)') || (e.target.matches?.('input,textarea') && e.target.value && e.target.matches('[data-cari],[data-cari-pelanggan]'))) return;
  atur(false);
}, true);
// Tombol layar penuh umum (bagian atas aplikasi & menu Lainnya di HP): hanya layar penuh browser, menu tetap tampil.
export const bisaPenuh = () => !!akar.requestFullscreen && document.fullscreenEnabled !== false;
export const sedangPenuh = () => penuhAsli() || penuhF11();
async function alihPenuh() {
  if (penuhAsli()) return document.exitFullscreen().catch(() => {});
  if (penuhF11()) return toast('Tekan F11 untuk keluar dari layar penuh.');
  try { await akar.requestFullscreen({ navigationUI: 'hide' }); } catch { toast('Layar penuh tidak didukung di perangkat ini.', 'galat'); }
}
export function tandaiTombolPenuh() {
  const ya = sedangPenuh();
  document.querySelectorAll('[data-layar-penuh]').forEach(b => {
    b.title = ya ? 'Keluar layar penuh (Esc)' : 'Layar penuh';
    const ik = b.querySelector('[data-ikon-penuh]'), t = b.querySelector('[data-teks-penuh]');
    if (ik) ik.innerHTML = ya ? '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>' : '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>';
    if (t) t.textContent = ya ? 'Keluar Layar Penuh' : 'Layar Penuh';
  });
}
document.addEventListener('click', e => { if (e.target.closest('[data-layar-penuh]')) { e.preventDefault(); alihPenuh(); } });
document.addEventListener('fullscreenchange', tandaiTombolPenuh);
matchMedia('(display-mode: fullscreen)').addEventListener?.('change', tandaiTombolPenuh);

addEventListener('beforeprint', () => { cetakPada = Date.now(); });
addEventListener('afterprint', () => { cetakPada = Date.now(); });
// browser tanpa kunci Esc: keluar lewat Esc berarti keluar dari mode ini, kecuali sedang mencetak atau ada jendela
document.addEventListener('fullscreenchange', () => {
  if (penuhAsli()) return;
  const terkunci = kunciEsc; kunciEsc = false;
  if (menyala() && !terkunci && Date.now() - cetakPada > 4000 && !document.querySelector('.latar-modal') && !document.hidden) atur(false);
});
