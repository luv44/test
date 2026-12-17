import { gsap } from 'gsap';
import { state, $, $$, reduced, jumpTo, clamp } from './state.js';

export function initSignature() {
  const sec = $('#signature');
  if (!sec) return;
  const tabs = $$('[data-dish-tab]', sec), panels = $$('.dish', sec), idx = $('#dish-index');
  const N = tabs.length || 3;
  let cur = 0, lockUntil = 0;

  function show(i, { fromExp = false, focus = false } = {}) {
    i = (i + N) % N;
    if (i === cur && !panels[i].hidden) return;
    const prev = panels[cur], next = panels[i];
    cur = i;
    document.documentElement.dataset.dish = String(i);
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    if (focus) tabs[i].focus();
    if (idx) idx.textContent = String(i + 1).padStart(2, '0');
    const swap = () => { panels.forEach((p, k) => { p.hidden = k !== i; }); };
    if (reduced()) { swap(); }
    else {
      gsap.killTweensOf([prev, next]);
      gsap.to(prev, { autoAlpha: 0, y: -14, duration: 0.25, ease: 'power2.in', onComplete: () => {
        swap(); gsap.set(prev, { clearProps: 'all' });
        gsap.fromTo(next, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'all' });
      } });
    }
    if (!fromExp) state.exp?.selectDish?.(i, { immediate: reduced() });
  }
  // position in the pin that corresponds to dish i (middle of its third)
  function posFor(i) {
    const top = sec.getBoundingClientRect().top + window.scrollY;
    const total = sec.offsetHeight - window.innerHeight;
    return top + total * ((i + 0.5) / N);
  }
  function select(i, opts = {}) {
    i = (i + N) % N;
    show(i, opts);
    const r = sec.getBoundingClientRect();
    const inPin = r.top <= 0 && r.bottom >= window.innerHeight;
    if (inPin) {
      target = posFor(i); lockUntil = performance.now() + 1800;
      if (state.lenis && !reduced()) state.lenis.scrollTo(posFor(i), { duration: 1.1 });
      else window.scrollTo(0, posFor(i));
    }
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => select(i)));
  tabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
    const k = e.key; let n = null;
    if (k === 'ArrowRight' || k === 'ArrowDown') n = i + 1;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') n = i - 1;
    else if (k === 'Home') n = 0; else if (k === 'End') n = N - 1;
    if (n === null) return;
    e.preventDefault(); select(n, { focus: true });
  }));
  $('[data-dish-prev]', sec)?.addEventListener('click', () => select(cur - 1));
  $('[data-dish-next]', sec)?.addEventListener('click', () => select(cur + 1));

  ['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { lockUntil = 0; }, { passive: true }));
  // scroll-driven selection: scroll position wins (thirds), small hysteresis at the borders
  let target = null;
  window.addEventListener('hr-scroll', () => {
    if (lockUntil) {
      if (performance.now() < lockUntil && target !== null && Math.abs(window.scrollY - target) > 6 && state.lenis?.isScrolling) return;
      lockUntil = 0; target = null;
    }
    const r = sec.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) return;
    const raw = clamp(-r.top / Math.max(1, r.height - window.innerHeight)) * N, h = 0.05;
    if (raw >= cur - h && raw <= cur + 1 + h) return;
    const want = Math.min(N - 1, Math.max(0, Math.floor(raw)));
    if (want !== cur) show(want);
  });
  // 3D drag/other changes -> UI
  window.addEventListener('hr-exp', () => {
    const e = state.exp; if (!e) return;
    e.onDishChange?.((i) => { if (typeof i === 'number') show(i, { fromExp: true }); });
    e.selectDish?.(cur, { immediate: true });
  });
  document.documentElement.dataset.dish = '0';
  show(0);
  panels.forEach((p, k) => { p.hidden = k !== 0; });
}
