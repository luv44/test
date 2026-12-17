import { gsap } from 'gsap';
import { $, $$, reduced } from './state.js';
export function initMenu() {
  const list = $('#menu-list'); if (!list) return;
  const items = $$('.item', list), chips = $$('.chip'), gf = $('#filter-gf'), v = $('#filter-v');
  const status = $('#menu-status'), empty = $('#menu-empty'), total = items.length;
  let cat = 'all', first = true;
  const label = { all: 'all', starters: 'starters', mains: 'mains', fire: 'from the fire', sides: 'sides', desserts: 'desserts', drinks: 'cocktails' };
  function apply() {
    const shown = [];
    items.forEach((it) => {
      const tags = (it.dataset.tags || '').split(/\s+/);
      const ok = (cat === 'all' || it.dataset.cat === cat) && (!gf.checked || tags.includes('gf')) && (!v.checked || tags.includes('v'));
      const wasHidden = it.hidden;
      it.hidden = !ok;
      if (ok) shown.push(it);
      if (ok && wasHidden && !first && !reduced()) gsap.fromTo(it, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out', clearProps: 'all' });
    });
    const n = shown.length;
    const extra = [gf.checked ? 'gluten-free' : '', v.checked ? 'vegetarian' : ''].filter(Boolean).join(', ');
    if (status) status.textContent = n === total ? `Showing all ${total} dishes` : `Showing ${n} of ${total} dishes` + (cat !== 'all' || extra ? ` (${[cat !== 'all' ? label[cat] : '', extra].filter(Boolean).join(', ')})` : '');
    if (empty) empty.hidden = n !== 0;
    first = false;
  }
  function pick(i, focus) {
    chips.forEach((c, k) => { c.setAttribute('aria-checked', String(k === i)); c.tabIndex = k === i ? 0 : -1; });
    cat = chips[i].dataset.filter; if (focus) chips[i].focus(); apply();
  }
  chips.forEach((c, i) => {
    c.tabIndex = c.getAttribute('aria-checked') === 'true' ? 0 : -1;
    c.addEventListener('click', () => pick(i, false));
    c.addEventListener('keydown', (e) => {
      let n = null; const L = chips.length;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % L;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + L) % L;
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = L - 1;
      if (n !== null) { e.preventDefault(); pick(n, true); }
    });
  });
  gf?.addEventListener('change', apply); v?.addEventListener('change', apply);
  apply();
}
