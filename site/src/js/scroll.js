import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { state, html, $, reduced, clamp } from './state.js';

const root = document.documentElement.style;
let header, bar, lastY = 0;
const secs = {};

function prog(el) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  const total = Math.max(1, r.height - window.innerHeight);
  return clamp(-r.top / total);
}
function heroProg(el) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height));
}
export function updateVars() {
  const y = window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  root.setProperty('--scroll', clamp(y / max).toFixed(4));
  root.setProperty('--hero-p', heroProg(secs.hero).toFixed(4));
  root.setProperty('--dish-p', prog(secs.dish).toFixed(4));
  root.setProperty('--interior-p', prog(secs.interior).toFixed(4));
  if (header) {
    header.classList.toggle('is-scrolled', y > 40);
    const dy = y - lastY;
    const navOpen = document.body.classList.contains('nav-open');
    if (Math.abs(dy) > 6) header.classList.toggle('is-hidden', dy > 0 && y > 400 && !navOpen);
    if (y < 200 || navOpen) header.classList.remove('is-hidden');
    lastY = y;
  }
}
export function initScroll() {
  gsap.registerPlugin(ScrollTrigger);
  header = $('#site-header');
  secs.hero = $('#top'); secs.dish = $('#signature'); secs.interior = $('#interior');
  bar = $('#scroll-progress span');
  const apply = () => {
    if (!reduced() && !state.lenis) {
      state.lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
      state.lenis.on('scroll', ScrollTrigger.update);
    } else if (reduced() && state.lenis) {
      state.lenis.destroy(); state.lenis = null;
    }
  };
  apply();
  window.addEventListener('motionchange', apply);
  gsap.ticker.add((t) => {
    state.lenis?.raf(t * 1000);
    state.exp?.update?.(t * 1000);
  });
  gsap.ticker.lagSmoothing(0);
  const onScroll = () => {
    updateVars();
    if (bar) bar.style.transform = `scaleX(${getComputedStyle(document.documentElement).getPropertyValue('--scroll') || 0})`;
    window.dispatchEvent(new CustomEvent('hr-scroll'));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();
}
