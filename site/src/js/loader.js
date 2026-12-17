import { gsap } from 'gsap';
import { html, $, $$, reduced } from './state.js';

let pct = 0, shown = 0, done = false, finish;
const parts = { fonts: 0, gl: 0 };
export const loaderProgress = {
  set(key, v) { parts[key] = Math.max(parts[key], Math.min(1, v)); },
};
export function initLoader() {
  const loader = $('#loader'), pctEl = $('#loader-pct'), status = $('#loader-status');
  const flame = $('.loader__flame');
  if (!loader) { html.classList.add('is-ready'); document.body.classList.remove('is-loading'); return Promise.resolve(); }
  let len = 200;
  try { len = flame.getTotalLength(); } catch (e) { /* ignore */ }
  loader.style.setProperty('--p', '0');
  const min = reduced() ? 200 : 1200, max = 8000, t0 = performance.now();
  const hasGL = () => html.classList.contains('has-webgl');
  return new Promise((resolve) => {
    finish = () => {
      if (done) return; done = true;
      if (pctEl) pctEl.textContent = '100';
      loader.style.setProperty('--p', '1');
      if (status) status.textContent = 'Ready';
      document.body.classList.remove('is-loading');
      html.classList.add('is-ready');
      loader.classList.add('is-done');
      const hide = () => { loader.style.display = 'none'; };
      if (reduced()) hide(); else setTimeout(hide, 900);
      intro();
      resolve();
    };
    const tick = () => {
      if (done) return;
      const now = performance.now() - t0;
      const real = 0.5 * parts.fonts + 0.5 * parts.gl;
      const timeP = Math.min(1, now / min);
      const target = Math.min(real, timeP);
      shown += (target - shown) * 0.18;
      pct = Math.round(shown * 100);
      if (pctEl) pctEl.textContent = String(Math.min(99, pct));
      loader.style.setProperty('--p', shown.toFixed(3));
      if ((real >= 1 && now >= min) || now >= max) return finish();
      requestAnimationFrame(tick);
    };
    document.fonts?.ready ? document.fonts.ready.then(() => loaderProgress.set('fonts', 1)) : loaderProgress.set('fonts', 1);
    setTimeout(() => loaderProgress.set('fonts', 1), 2500);
    // if no 3D will ever load (no #scene) count it as complete
    if (!$('#scene')) loaderProgress.set('gl', 1);
    requestAnimationFrame(tick);
    setTimeout(finish, max + 200);
  });
}
function intro() {
  const lines = $$('.hero__title .line__in'), rev = $$('.hero .reveal');
  if (reduced() || !lines.length) { rev.forEach((e) => e.classList.add('is-in')); gsap.set(lines, { yPercent: 0, clearProps: 'all' }); return; }
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.25 });
  tl.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 1.4, stagger: 0.14 })
    .add(() => rev.forEach((e, i) => setTimeout(() => e.classList.add('is-in'), i * 120)), 0.5);
}
export const loaderFinish = () => finish?.();
