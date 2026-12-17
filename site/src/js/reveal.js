import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { $$ } from './state.js';
export function initReveal() {
  const els = $$('.reveal');
  const all = () => els.forEach((e) => e.classList.add('is-in'));
  // Safety nets: content must never stay hidden if JS fails or scroll triggers do not fire.
  window.addEventListener('error', () => { if (!document.documentElement.classList.contains('is-ready')) all(); });
  setTimeout(() => { // after 4s reveal whatever is already on screen
    els.forEach((e) => { const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) e.classList.add('is-in'); });
  }, 4000);
  if (!('IntersectionObserver' in window)) return all();
  try {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.batch(els.filter((e) => !e.closest('.hero')), {
      start: 'top 92%', once: true,
      onEnter: (b) => b.forEach((e, i) => setTimeout(() => e.classList.add('is-in'), i * 90)),
    });
  } catch (e) { all(); }
  window.addEventListener('motionchange', (ev) => { if (ev.detail.reduced) all(); });
  if (document.documentElement.classList.contains('reduced-motion')) all();
}
