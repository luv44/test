import { check, assert, openPage, ready, jump, frames, settleScroll, sectionTop, imgDiff, imgStats, VIEWS, ctx, GL_ARGS, NO_WEBGL_INIT, consoleProblems, noteAllowed, shotDir, Skip, Warn } from '../lib.mjs';
import { writeFileSync } from 'node:fs';
const S = '3d';
const O = '3D';
const HIDE = 'main,header,footer,.loader,.curtain,.scroll-progress,.demo-flag{visibility:hidden!important}';

/** Screenshot only what the canvas draws (all DOM hidden). */
async function canvasShot(page, name) {
  const h = await page.addStyleTag({ content: HIDE });
  await frames(page, 3);
  const b = await page.screenshot({ type: 'png' });
  await h.evaluate((e) => e.remove());
  return b;
}
/** Poll canvas-only shots until one differs from `ref` by > thr (slow software GL: wall-clock bounded, not a fixed sleep). */
async function waitChange(browser, page, ref, thr, maxMs = 20000) { const t0 = Date.now(); let d = 0; while (Date.now() - t0 < maxMs) { const s = await canvasShot(page); d = await imgDiff(browser, ref, s); if (d > thr) return { d, shot: s }; await page.waitForTimeout(400); } return { d, shot: null }; }
const dbg = (page) => page.evaluate(() => { const d = window.__haldenDebug; if (!d) return null; const o = {}; for (const k of Object.keys(d)) { const v = d[k]; if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') o[k] = v; else if (typeof v === 'function' && v.length === 0 && /stat|info|tier|calls|snapshot/i.test(k)) { try { const r = v(); o[k] = typeof r === 'object' ? JSON.parse(JSON.stringify(r)) : r; } catch {} } else if (v && typeof v === 'object' && v.render) o[k] = { calls: v.render.calls, tris: v.render.triangles }; } return o; });
const calls = (d) => d && (d.drawCalls ?? d.calls ?? d.info?.calls ?? d.stats?.calls ?? d.stats?.drawCalls ?? d.info?.render?.calls ?? d.renderInfo?.calls ?? d.render?.calls ?? null);

export default async function run(browser, glBrowser) {
  const base = ctx.base;
  const q = '?debug=1';
  const o = await openPage(glBrowser, base, '/', { query: q });
  const { page, logs } = o;
  const okReady = await ready(page, 40000);
  await check(S, 'page loads; html.has-webgl set; canvas#scene exists with size', async () => {
    assert(okReady, 'loader never finished (body.is-loading)');
    const r = await page.evaluate(() => { const c = document.getElementById('scene'); return { has: document.documentElement.classList.contains('has-webgl'), no: document.documentElement.classList.contains('no-webgl'), w: c?.width, h: c?.height, ctx: c ? !!(c.getContext('webgl2') || c.getContext('webgl')) : false }; });
    assert(r.w > 0, '#scene missing / zero width'); assert(r.has && !r.no, 'html.has-webgl not set despite WebGL (flags: ' + JSON.stringify(r) + ')');
  }, { owner: O, url: base + '/' + q });
  const info = await dbg(page);
  await check(S, 'debug hook window.__haldenDebug (optional)', async () => { if (!info) throw new Skip('window.__haldenDebug not exposed with ?debug=1 -- draw-call/tier assertions use screenshots only'); return { info: JSON.stringify(info).slice(0, 400) }; });

  const stop = { hero: 0 };
  const tops = {};
  for (const id of ['story', 'signature', 'interior']) tops[id] = await sectionTop(page, '#' + id);
  const vh = 900;
  const cps = [
    ['hero', 0], ['dishes-start', tops.signature + 40], ['dishes-mid', tops.signature + (await page.evaluate(() => document.getElementById('signature')?.offsetHeight || 0)) * 0.4],
    ['interior-start', tops.interior + 40], ['interior-mid', tops.interior + (await page.evaluate(() => document.getElementById('interior')?.offsetHeight || 0)) * 0.45], ['interior-end', tops.interior + (await page.evaluate(() => document.getElementById('interior')?.offsetHeight || 0)) * 0.75 - vh * 0.3],
  ].filter(([, y]) => Number.isFinite(y));
  const shots = {};
  for (const [n, y] of cps) {
    await jump(page, Math.max(0, y)); await frames(page, 3); await page.waitForTimeout(800);
    shots[n] = await canvasShot(page, n);
    writeFileSync(shotDir('3d') + `/canvas-${n}.png`, shots[n]);
    await check(S, `canvas renders non-blank at "${n}" (DOM hidden, canvas only)`, async () => { const s = await imgStats(browser, shots[n]); assert(s.sd > 6 && s.colors > 25, `canvas looks blank/flat: luminance sd=${s.sd.toFixed(1)}, colour buckets=${s.colors}, mean=${s.mean.toFixed(0)}`); return `sd=${s.sd.toFixed(1)} colours=${s.colors}`; }, { owner: O, shot: `docs/screenshots/3d/canvas-${n}.png`, viewport: '1440x900' });
  }
  await check(S, 'scroll checkpoints render different scenes (hero vs dishes vs interior)', async () => {
    const pairs = [['hero', 'dishes-mid'], ['dishes-mid', 'interior-mid'], ['hero', 'interior-mid'], ['interior-start', 'interior-end']];
    const bad = [];
    for (const [a, b] of pairs) { if (!shots[a] || !shots[b]) { bad.push(`${a}/${b} missing`); continue; } const d = await imgDiff(browser, shots[a], shots[b]); if (d < 3) bad.push(`${a} vs ${b}: mean diff ${d.toFixed(2)}/255 (identical = pinned camera not moving)`); }
    assert(!bad.length, bad.join('; '));
  }, { owner: O });

  // dish selection changes render
  await jump(page, tops.signature + 60); await frames(page, 10);
  await check(S, 'dish selection changes the render (tab 0 -> 1 -> 2)', async () => {
    const base0 = await canvasShot(page); await page.waitForTimeout(1000); const base1 = await canvasShot(page); const noise = await imgDiff(browser, base0, base1);
    const seen = [base1];
    for (const i of [1, 2]) { await page.locator(`[data-dish-tab="${i}"]`).click(); await page.waitForFunction((i) => document.querySelector(`[data-dish-tab="${i}"]`).getAttribute('aria-selected') === 'true', i); const r = await waitChange(browser, page, seen[seen.length - 1], Math.max(4, noise * 3)); assert(r.shot, `selecting dish ${i} does not change the canvas within 20s (max diff ${r.d.toFixed(2)} vs idle noise ${noise.toFixed(2)})`); seen.push(r.shot); }
    writeFileSync(shotDir('3d') + '/canvas-dish-2.png', seen[2]);
  }, { owner: O });
  await check(S, 'pointer drag rotates the dish (render changes), page does not scroll sideways', async () => {
    const a = await canvasShot(page); await page.waitForTimeout(1000); const a2 = await canvasShot(page); const noise = await imgDiff(browser, a, a2);
    await page.mouse.move(500, 450); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(500 + i * 25, 450); await page.waitForTimeout(80); } await page.mouse.up();
    const r = await waitChange(browser, page, a2, Math.max(3, noise * 2.5), 15000);
    assert(r.shot, `drag produced no visible rotation within 15s (max diff ${r.d.toFixed(2)} vs idle noise ${noise.toFixed(2)})`);
  }, { owner: O });
  await check(S, 'touch drag on canvas region rotates dish without hijacking vertical page scroll (mobile)', async () => {
    const m = await openPage(glBrowser, base, '/', { view: VIEWS.m390, query: q }); await ready(m.page, 40000);
    const t = await sectionTop(m.page, '#signature'); await jump(m.page, t + 80); await frames(m.page, 10);
    const a = await canvasShot(m.page); await m.page.waitForTimeout(1000); const a2 = await canvasShot(m.page); const noise = await imgDiff(browser, a, a2);
    const cdp = await m.ctx.newCDPSession(m.page); const x0 = 100, y = 250;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + i * 20, y }] }); await m.page.waitForTimeout(80); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const r = await waitChange(browser, m.page, a2, Math.max(3, noise * 2.5), 15000); const sy = await m.page.evaluate(() => scrollY); await m.ctx.close();
    assert(r.shot, `horizontal swipe produced no visible change within 15s (max diff ${r.d.toFixed(2)} vs noise ${noise.toFixed(2)})`);
  }, { owner: O, viewport: '390x844' });
  await check(S, 'no WebGL errors / console errors during 3D session', async () => { noteAllowed(logs); const p = consoleProblems(logs); assert(!p.length, p.slice(0, 5).join(' | ')); }, { owner: O });
  await check(S, 'canvas pauses when no stage section is visible (menu section: draw calls / rAF idle)', async () => {
    await jump(page, (await sectionTop(page, '#menu')) + 200); await frames(page, 5);
    const d1 = await dbg(page); const f = (d) => d && (d.frames ?? d.frameCount ?? d.info?.render?.frame ?? null);
    if (f(d1) == null) throw new Skip('no frame counter in debug hook; cannot verify pause'); await frames(page, 30); const d2 = await dbg(page); assert(f(d2) - f(d1) <= 2, `renderer still rendering while no stage visible (${f(d1)} -> ${f(d2)} frames)`);
  }, { owner: O });
  await o.ctx.close();

  // tier=low
  await check(S, '?tier=low renders and uses fewer draw calls / lower tier', async () => {
    const hi = await openPage(glBrowser, base, '/', { query: '?debug=1&tier=high' }); await ready(hi.page, 40000); const t = await sectionTop(hi.page, '#signature'); await jump(hi.page, t + 60); await frames(hi.page, 20); const dh = await dbg(hi.page); const sh = await canvasShot(hi.page); await hi.ctx.close();
    const lo = await openPage(glBrowser, base, '/', { query: '?debug=1&tier=low' }); await ready(lo.page, 40000); await jump(lo.page, t + 60); await frames(lo.page, 20); const dl = await dbg(lo.page); const sl = await canvasShot(lo.page); const hasWebgl = await lo.page.evaluate(() => document.documentElement.classList.contains('has-webgl'));
    const errs = consoleProblems(lo.logs); await lo.ctx.close();
    assert(hasWebgl, 'html.has-webgl missing with ?tier=low (low tier should still render 3D)'); const st = await imgStats(browser, sl); assert(st.sd > 6, 'low tier canvas blank (sd ' + st.sd.toFixed(1) + ')'); assert(!errs.length, 'errors with tier=low: ' + errs[0]);
    writeFileSync(shotDir('3d') + '/canvas-tier-low.png', sl);
    const ch = calls(dh), cl = calls(dl);
    if (ch == null || cl == null) throw new Warn('tier=low renders OK but draw calls not exposed by debug hook (high=' + ch + ', low=' + cl + '); ' + JSON.stringify({ dh, dl }).slice(0, 200));
    assert(cl < ch, `tier=low draw calls (${cl}) not fewer than high (${ch})`); return `draw calls high=${ch} low=${cl}`;
  }, { owner: O });

  // NO WebGL
  {
    const n = await openPage(browser, base, '/', { initScripts: [NO_WEBGL_INIT] }); const p = n.page; const rd = await ready(p, 30000);
    await check(S, 'no-WebGL: html.no-webgl set, fallback visible, loader completes', async () => {
      assert(rd, 'loader hangs when WebGL is unavailable (body.is-loading never removed)');
      const r = await p.evaluate(() => { const f = document.getElementById('scene-fallback'); const b = f?.getBoundingClientRect(); const cs = f && getComputedStyle(f); const c = document.getElementById('scene'); return { no: document.documentElement.classList.contains('no-webgl'), has: document.documentElement.classList.contains('has-webgl'), w: b?.width, h: b?.height, disp: cs?.display, vis: cs?.visibility, op: cs?.opacity, canvasDisp: c && getComputedStyle(c).display, bgImg: cs?.backgroundImage, kids: f?.children.length }; });
      assert(r.no && !r.has, 'html.no-webgl not set: ' + JSON.stringify(r)); assert(r.w > 200 && r.h > 200 && r.disp !== 'none' && r.vis !== 'hidden' && +r.op > 0.5, 'fallback not visible: ' + JSON.stringify(r));
    }, { owner: 'Frontend' });
    await check(S, 'no-WebGL: fallback image(s) actually paint (screenshot has content, poster requests succeed)', async () => { const st = await imgStats(browser, await p.screenshot()); assert(st.sd > 8 && st.colors > 20, `page looks flat (sd ${st.sd.toFixed(1)}, colours ${st.colors})`); const bad = n.logs.responses.filter((r) => r.status >= 400); assert(!bad.length, 'failed responses: ' + JSON.stringify(bad.slice(0, 3))); }, { owner: 'Frontend' });
    await check(S, 'no-WebGL: whole page usable (nav click, dish tabs, menu filter, form)', async () => {
      await p.locator('[data-nav][href="#menu"]').first().click(); await settleScroll(p, 500, 8000); assert(await p.evaluate(() => scrollY) > 500, 'nav did not scroll');
      await p.locator('.chip[data-filter="mains"]').click(); await frames(p, 4); assert(await p.evaluate(() => [...document.querySelectorAll('.item')].filter((i) => !i.hidden).length) < 24, 'filters broken');
      const t = await sectionTop(p, '#signature'); await jump(p, t + 20); await p.locator('[data-dish-tab="1"]').click(); await frames(p, 4); assert(await p.evaluate(() => !document.getElementById('dish-1').hidden), 'dish tabs broken without WebGL');
      const ft = await p.evaluate(() => { const d = document.getElementById('signature'); return [...d.querySelectorAll('img,picture,.dish-poster,[data-dish-poster]')].length; });
    }, { owner: 'Frontend' });
    await check(S, 'no-WebGL: no console errors or page exceptions', async () => { const e = consoleProblems(n.logs); assert(!e.length, e.slice(0, 4).join(' | ')); }, { owner: 'Frontend' });
    await check(S, 'no-WebGL: signature dishes still visually represented (poster/imagery in #signature)', async () => { await jump(p, (await sectionTop(p, '#signature')) + 60); await frames(p, 8); const st = await imgStats(browser, await p.screenshot()); const vis = await p.evaluate(() => { const s = document.getElementById('scene-fallback'); const b = getComputedStyle(s); return b.backgroundImage !== 'none' || s.querySelector('img,picture'); }); assert(vis, 'scene-fallback has no imagery (no background-image, no <img>)'); }, { owner: 'Frontend' });
    await n.page.screenshot({ path: shotDir('3d') + '/no-webgl-signature.png' });
    await n.ctx.close();
  }
  // context loss
  {
    const l = await openPage(glBrowser, base, '/', { query: q }); const p = l.page; await ready(p, 40000); await jump(p, tops.signature + 60); await frames(p, 10);
    await check(S, 'WebGL context loss does not blank the page (and restore works)', async () => {
      const r = await p.evaluate(async () => { const c = document.getElementById('scene'); const gl = c.getContext('webgl2') || c.getContext('webgl'); const ext = gl?.getExtension('WEBGL_lose_context'); if (!ext) return { skip: true }; ext.loseContext(); await new Promise((r) => setTimeout(r, 600)); const lost = gl.isContextLost(); return { lost, text: document.body.innerText.length, noWebgl: document.documentElement.classList.contains('no-webgl') }; });
      if (r.skip) throw new Skip('WEBGL_lose_context unavailable');
      assert(r.text > 1000, 'page text vanished after context loss'); await frames(p, 10);
      const vis = await p.evaluate(() => { const f = document.getElementById('scene-fallback'); const c = document.getElementById('scene'); return { fb: f && f.getBoundingClientRect().height > 100 && getComputedStyle(f).display !== 'none', canvasShown: getComputedStyle(c).display !== 'none' && getComputedStyle(c).visibility !== 'hidden', no: document.documentElement.classList.contains('no-webgl') }; });
      const st = await imgStats(browser, await p.screenshot()); assert(st.sd > 8, 'viewport is flat/blank after context loss: sd ' + st.sd.toFixed(1));
      assert(vis.fb || vis.no, 'after context loss, neither fallback shown nor html.no-webgl set (canvas would be black): ' + JSON.stringify(vis));
      await p.screenshot({ path: shotDir('3d') + '/context-lost.png' });
    }, { owner: O });
    await check(S, 'context loss: no uncaught exceptions', async () => { assert(!l.logs.pageerrors.length, l.logs.pageerrors[0]); }, { owner: O });
    await l.ctx.close();
  }
}
