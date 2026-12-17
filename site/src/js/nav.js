import { gsap } from 'gsap';
import { state, html, $, $$, reduced, jumpTo, stopScroll, startScroll } from './state.js';

let curtain, busy = false;
function targetY(el) {
  return el.getBoundingClientRect().top + window.scrollY;
}
function focusHeading(sec) {
  const h = sec.querySelector('h1,h2') || sec;
  if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
}
function go(id, push = true) {
  const sec = id === 'top' ? $('#top') : document.getElementById(id);
  if (!sec || busy) return;
  busy = true;
  const done = () => {
    focusHeading(sec);
    if (push) history.replaceState(null, '', '#' + id);
    busy = false;
  };
  const jump = () => {
    // pinned sections: land at the start of the pin
    jumpTo(id === 'top' ? 0 : targetY(sec), true);
  };
  if (reduced() || !curtain) { jump(); done(); return; }
  curtain.classList.add('is-active');
  const tl = gsap.timeline({ onComplete: () => { curtain.classList.remove('is-active'); gsap.set(curtain, { clearProps: 'transform,transformOrigin' }); done(); } });
  tl.set(curtain, { transformOrigin: 'bottom', scaleY: 0 })
    .to(curtain, { scaleY: 1, duration: 0.5, ease: 'expo.inOut' })
    .add(jump)
    .set(curtain, { transformOrigin: 'top' })
    .to(curtain, { scaleY: 0, duration: 0.55, ease: 'expo.inOut' }, '+=0.05');
}
export function initNav() {
  curtain = $('#curtain');
  const toggle = $('#nav-toggle'), nav = $('#site-nav');
  const isHome = !!$('#main #top');

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav], a.brand[href^="#"]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href[0] !== '#' || !isHome) return;
    e.preventDefault();
    closeDrawer(false);
    go(href.slice(1));
  });

  // Deep link on load (e.g. /#menu or coming from legal page)
  if (isHome && location.hash.length > 1) {
    window.addEventListener('hr-ready', () => {
      const sec = document.getElementById(location.hash.slice(1));
      if (sec) setTimeout(() => jumpTo(targetY(sec), true), 50);
    }, { once: true });
  }

  // Active link tracking
  const links = $$('#site-header a[data-nav]');
  if ('IntersectionObserver' in window && links.length) {
    const map = new Map();
    links.forEach((l) => { const s = document.getElementById(l.getAttribute('href').slice(1)); if (s) map.set(s, l); });
    const vis = new Map();
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => vis.set(en.target, en.isIntersecting ? en.intersectionRatio : 0));
      let best = null, bv = 0;
      vis.forEach((v, k) => { if (v > bv) { bv = v; best = k; } });
      links.forEach((l) => l.removeAttribute('aria-current'));
      if (best && map.get(best)) map.get(best).setAttribute('aria-current', 'true');
    }, { rootMargin: '-35% 0px -45% 0px', threshold: [0, 0.01, 0.1, 0.5, 1] });
    map.forEach((_, s) => io.observe(s));
  }

  // Mobile drawer
  if (!toggle || !nav) return;
  const outside = () => $$('main, footer, .scroll-progress, #scene-fallback, .skip-link');
  function setInert(on) { outside().forEach((el) => { if (on) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); } else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); } }); }
  function openDrawer() {
    toggle.setAttribute('aria-expanded', 'true');
    nav.classList.add('is-open'); document.body.classList.add('nav-open');
    stopScroll();
    setInert(true);
    nav.querySelector('a')?.focus();
  }
  function closeDrawer(refocus = true) {
    if (!nav.classList.contains('is-open')) return;
    toggle.setAttribute('aria-expanded', 'false');
    nav.classList.remove('is-open'); document.body.classList.remove('nav-open');
    startScroll(); setInert(false);
    if (refocus) toggle.focus();
  }
  toggle.addEventListener('click', () => (nav.classList.contains('is-open') ? closeDrawer() : openDrawer()));
  document.addEventListener('keydown', (e) => {
    if (!nav.classList.contains('is-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
    if (e.key === 'Tab') {
      const f = $$('#site-header a[href], #site-header button').filter((x) => x.offsetParent !== null);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', () => { if (innerWidth > 900) closeDrawer(false); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a') && !e.target.closest('a[data-nav]')) closeDrawer(false); });
}
