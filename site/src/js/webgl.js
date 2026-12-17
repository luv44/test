import { html, $, state } from './state.js';
import { loaderProgress } from './loader.js';

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
}
function fallback(reason) {
  html.classList.remove('has-webgl'); html.classList.add('no-webgl');
  const hh = document.getElementById('hero-hint'); if (hh) hh.textContent = 'Scroll to explore';
  state.exp?.setPaused?.(true);
  loaderProgress.set('gl', 1);
  if (reason) console.info('[3D] fallback:', reason);
}
export function initWebGL(getReduced) {
  const canvas = $('#scene');
  if (!canvas) return;
  const saveData = navigator.connection?.saveData;
  if (!supportsWebGL() || saveData) { fallback(saveData ? 'save-data' : 'no webgl'); return; }
  const start = async () => {
    try {
      const mod = await import('../three/index.js');
      const exp = await mod.createExperience({
        canvas, reducedMotion: getReduced(),
        onProgress: (p) => loaderProgress.set('gl', typeof p === 'number' ? (p > 1 ? p / 100 : p) : 0),
      });
      state.exp = exp;
      exp.onContextLost?.(() => fallback('context lost'));
      canvas.addEventListener('webglcontextrestored', () => { html.classList.add('has-webgl'); html.classList.remove('no-webgl'); exp.setPaused?.(false); exp.resize?.(); });
      // has-webgl only once the first frame has been rendered
      await Promise.race([exp.ready, new Promise((r) => setTimeout(r, 4000))]);
      loaderProgress.set('gl', 1);
      if (html.classList.contains('no-webgl')) return;
      html.classList.add('has-webgl');
      window.dispatchEvent(new CustomEvent('hr-exp'));
      wire(exp, canvas);
    } catch (err) { fallback(err && err.message); }
  };
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 150));
  // after first paint so LCP is the h1 text
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(idle, 0)));
}
function wire(exp, canvas) {
  const stages = Array.from(document.querySelectorAll('[data-stage]'));
  const vis = new Set();
  const sync = () => exp.setPaused?.(document.hidden || (stages.length > 0 && vis.size === 0));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target))); sync(); });
    stages.forEach((s) => io.observe(s));
  }
  document.addEventListener('visibilitychange', sync); sync();
  let t;
  const rs = () => { clearTimeout(t); t = setTimeout(() => exp.resize?.(), 150); };
  window.addEventListener('resize', rs); window.addEventListener('orientationchange', rs);
  const hover = window.matchMedia('(hover: hover)');
  window.addEventListener('pointermove', (e) => {
    if (!hover.matches || html.classList.contains('reduced-motion') || e.pointerType === 'touch') return;
    exp.setPointer?.((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
  window.addEventListener('hr-ready', () => exp.resize?.(), { once: true });
  document.fonts?.ready?.then(() => exp.resize?.());
}
