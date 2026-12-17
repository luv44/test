import { html, $, state } from './state.js';
import { gsap } from 'gsap';
const KEY = 'hr-reduce-motion';
const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
let manual = null;
try { manual = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }

function apply() {
  const on = manual === '1' || (manual !== '0' && mq.matches);
  const was = html.classList.contains('reduced-motion');
  html.classList.toggle('reduced-motion', on);
  gsap.globalTimeline.timeScale(on ? 1000 : 1); // finish tweens instantly
  const btn = $('#motion-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Motion reduced' : 'Reduce motion';
  }
  if (was !== on) window.dispatchEvent(new CustomEvent('motionchange', { detail: { reduced: on } }));
}
export function initA11y() {
  apply();
  mq.addEventListener?.('change', () => { if (manual === null) apply(); });
  $('#motion-toggle')?.addEventListener('click', () => {
    const now = html.classList.contains('reduced-motion');
    manual = now ? '0' : '1';
    try { localStorage.setItem(KEY, manual); } catch (e) { /* ignore */ }
    apply();
  });
  // skip link: focus main reliably
  $('.skip-link')?.addEventListener('click', (e) => {
    const m = $('#main'); if (!m) return;
    e.preventDefault(); m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true });
    m.scrollIntoView({ behavior: 'auto', block: 'start' });
  });
}
