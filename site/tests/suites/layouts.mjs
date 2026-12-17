import { check, assert, openPage, ready, jump, frames, settleScroll, imgDiff, imgStats, docHeight, shotDir, VIEWS, ctx, Warn, record } from '../lib.mjs';
import { writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
const S = 'layouts';
const RUNS = [
  ['desktop', VIEWS.d1440, false, 'd1440'], ['desktop', VIEWS.d1920, false, 'd1920'],
  ['tablet', VIEWS.t820, false, 't820'], ['tablet', VIEWS.t1024, false, 't1024'],
  ['mobile', VIEWS.m390, false, 'm390'], ['reduced', VIEWS.d1440, true, 'd1440-reduced'], ['reduced', VIEWS.m390, true, 'm390-reduced'],
];
export const shotIndex = {};
export default async function run(browser, glBrowser) {
  const base = ctx.base;
  for (const [dir, view, reduced, tag] of RUNS) {
    const out = shotDir(dir); const o = await openPage(glBrowser, base, '/', { view, reduced }); const p = o.page;
    const ok = await ready(p, 40000);
    await check(S, `${tag}: page loads and loader completes`, () => assert(ok, 'loader did not finish'), { owner: 'Frontend', viewport: view.name });
    await frames(p, 5);
    const H = await docHeight(p); const full = tag === 'd1440' || tag === 'm390'; const stops = Array.from({ length: full ? 11 : 6 }, (_, i) => i * (full ? 10 : 20)); // full 10% sweep on the two primary viewports, 20% on the rest (runtime budget)
    const shots = [];
    for (const pct of stops) {
      await jump(p, (H * pct) / 100); await frames(p, 4); await p.waitForTimeout(700); // bounded settle for scrubbed lerps/entrance tweens (screenshots only)
      const buf = await p.screenshot({ type: 'png' }); const sec = await p.evaluate(() => { const m = [...document.querySelectorAll('main > section')].find((s) => { const b = s.getBoundingClientRect(); return b.top <= innerHeight * 0.5 && b.bottom > innerHeight * 0.5; }); return m?.id || ''; });
      const file = `${String(pct).padStart(3, '0')}-${tag}-${sec || 'x'}.png`; // NN-name
      const nn = String(pct / 10).padStart(2, '0');
      const fname = `${nn}-${tag}-${sec || 'x'}.png`;
      writeFileSync(`${out}/${fname}`, buf); shots.push({ pct, buf, fname, sec });
    }
    shotIndex[tag] = shots.map((s) => `${dir}/${s.fname}`);
    await check(S, `${tag}: ${stops.length} checkpoint screenshots captured (docs/screenshots/${dir}/)`, () => assert(shots.length === stops.length, 'got ' + shots.length), { owner: 'Frontend' });
    await check(S, `${tag}: no stuck/identical neighbouring checkpoints, none blank`, async () => {
      const bad = []; for (let i = 0; i < shots.length; i++) { const s = await imgStats(browser, shots[i].buf); if (s.sd < 3 || s.colors < 8) bad.push(`${shots[i].pct}% blank (sd ${s.sd.toFixed(1)})`); if (i) { const d = await imgDiff(browser, shots[i - 1].buf, shots[i].buf); if (d < 0.6) bad.push(`${shots[i - 1].pct}%->${shots[i].pct}% identical (diff ${d.toFixed(2)}) in #${shots[i].sec}`); } }
      assert(!bad.length, bad.join('; '));
    }, { owner: 'Frontend', viewport: view.name });
    await check(S, `${tag}: header does not cover content at top, hero h1 inside viewport`, async () => {
      await jump(p, 0); const r = await p.evaluate(() => { const h = document.querySelector('h1').getBoundingClientRect(); return { top: h.top, bottom: h.bottom, vh: innerHeight, right: h.right, left: h.left, w: innerWidth }; }); assert(r.top >= 0 && r.bottom <= r.vh && r.left >= 0 && r.right <= r.w + 1, 'h1 not fully inside first viewport: ' + JSON.stringify(r)); }, { owner: 'Designer', viewport: view.name });
    if (!reduced) {
      await check(S, `${tag}: tap/click targets >= 44px (24px hard floor, WCAG 2.2 AA 2.5.8)`, async () => {
        const r = await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=tab],[role=radio]')) { if (e.closest('[hidden],#lightbox:not([open])')) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || !e.getClientRects().length) continue; if (e.tagName === 'A' && cs.display === 'inline' && e.closest('p,li,address,figcaption,footer p')) { continue; } const t = e.type === 'checkbox' || e.type === 'radio' ? (e.closest('label') || e) : e; const b = t.getBoundingClientRect(); if (b.width < 1) continue; const m = Math.min(b.width, b.height); if (m < 44) out.push({ el: `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${(e.className + '').split(' ')[0]} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18)}"`, w: Math.round(b.width), h: Math.round(b.height), m: Math.round(m) }); } return out; });
        const hard = r.filter((x) => x.m < 24); const soft = r.filter((x) => x.m < 44 && x.m >= 24);
        assert(!hard.length, `${hard.length} targets under 24px: ` + hard.slice(0, 5).map((x) => `${x.el} ${x.w}x${x.h}`).join(' ; '));
        if (soft.length && view.hasTouch) throw new Warn(`${soft.length} touch targets 24-43px (below the 44px guidance): ` + soft.slice(0, 8).map((x) => `${x.el} ${x.w}x${x.h}`).join(' ; '));
      }, { owner: 'Designer', viewport: view.name });
    }
    await o.ctx.close();
  }
  // zoom / reflow emulation
  for (const [label, w, h, zoom] of [['200% zoom (1280x900 CSS @ 640x450)', 640, 450, 200], ['400% reflow (1280 CSS @ 320x256)', 320, 256, 400]]) {
    const o = await openPage(browser, base, '/', { view: { name: label, viewport: { width: w, height: h }, deviceScaleFactor: 1 } }); const p = o.page; await ready(p, 30000);
    await check(S, `${label}: no horizontal scroll, nav reachable, text not clipped`, async () => {
      const r = await p.evaluate(() => { const clip = []; for (const e of document.querySelectorAll('h1,h2,h3,p,a,button,label')) { const cs = getComputedStyle(e); if (!e.getClientRects().length) continue; if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 2 && cs.display !== 'inline' && cs.textOverflow !== 'ellipsis' && !e.classList.contains('line') && !e.classList.contains('sr-only')) clip.push(e.tagName + '.' + (e.className + '').split(' ')[0]); } return { sw: document.documentElement.scrollWidth, W: document.documentElement.clientWidth, tog: !!document.querySelector('#nav-toggle')?.getClientRects().length, clip: [...new Set(clip)].slice(0, 6) }; });
      assert(r.sw <= r.W, `horizontal scroll: scrollWidth ${r.sw} > ${r.W}`); assert(r.tog, 'no menu toggle visible at this zoom level'); assert(!r.clip.length, 'clipped text containers: ' + r.clip.join(', '));
    }, { owner: 'Designer', viewport: label });
    await jump(p, 1200); await frames(p, 10); await p.screenshot({ path: shotDir('zoom') + `/zoom-${zoom}.png` });
    await o.ctx.close();
  }
}
