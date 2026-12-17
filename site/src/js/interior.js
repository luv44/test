import { $, $$, clamp } from './state.js';
export function initInterior() {
  const sec = $('#interior'); if (!sec) return;
  const beats = $$('.beat', sec); let cur = -1;
  const upd = () => {
    const r = sec.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const i = Math.min(beats.length - 1, Math.floor(p * beats.length));
    if (i === cur) return; cur = i;
    beats.forEach((b, k) => b.classList.toggle('is-active', k === i));
  };
  window.addEventListener('hr-scroll', upd); upd();
}
