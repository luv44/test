import { $, $$, state, stopScroll, startScroll } from './state.js';
export function initGallery() {
  const dlg = $('#lightbox'); if (!dlg) return;
  const btns = $$('.g__btn'), img = $('#lightbox-img'), cap = $('#lightbox-cap');
  let cur = 0, opener = null;
  const srcOf = (b) => {
    const i = b.querySelector('img'); return { src: (i.currentSrc || i.src).replace(/-\d+\.(webp|avif|jpg|png)/, '-1600.webp'), alt: i.alt, fallback: i.src };
  };
  const preload = (i) => { const s = srcOf(btns[(i + btns.length) % btns.length]); const im = new Image(); im.src = s.src; };
  function render(i) {
    cur = (i + btns.length) % btns.length;
    const s = srcOf(btns[cur]);
    img.onerror = () => { img.onerror = null; img.src = s.fallback; };
    img.src = s.src; img.alt = s.alt;
    cap.textContent = `${s.alt} (${cur + 1} / ${btns.length})`;
    preload(cur + 1); preload(cur - 1);
  }
  function open(i, b) {
    opener = b; render(i);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    stopScroll(); document.documentElement.style.overflow = 'hidden';
    $('[data-lb-close]', dlg).focus();
  }
  function close() { if (dlg.open) dlg.close?.(); }
  dlg.addEventListener('close', () => {
    startScroll(); document.documentElement.style.overflow = '';
    opener?.focus({ preventScroll: true });
  });
  btns.forEach((b, i) => b.addEventListener('click', () => open(i, b)));
  $('[data-lb-close]', dlg).addEventListener('click', close);
  $('[data-lb-prev]', dlg).addEventListener('click', () => render(cur - 1));
  $('[data-lb-next]', dlg).addEventListener('click', () => render(cur + 1));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); render(cur - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); render(cur + 1); }
  });
  let sx = null;
  dlg.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', (e) => {
    if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 50) render(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
}
