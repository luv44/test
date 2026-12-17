import { scrollThrough, settleAnimations, check, assert, openPage, ready, jump, frames, settleScroll, sectionTop, bgContrast, imgStats, shotDir, VIEWS, ctx, ROOT, Warn, Skip, record, nextWeekday } from '../lib.mjs';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
const S = 'a11y';
const AXE = join(ROOT, 'node_modules/axe-core/axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
export const axeSummary = [];

async function axe(page, label, owner = 'Designer') {
  await settleAnimations(page);
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(async (tags) => { const x = await axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }); const f = (v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || '').slice(0, 140)) }); return { v: x.violations.map(f), inc: x.incomplete.map((i) => ({ id: i.id, nodes: i.nodes.length })) }; }, TAGS);
  axeSummary.push({ label, violations: r.v.length, incomplete: r.inc.map((i) => `${i.id}(${i.nodes})`).join(', ') });
  await check(S, `axe WCAG 2.2 A/AA: ${label}`, () => { assert(!r.v.length, r.v.map((v) => `[${v.impact}] ${v.id} x${v.nodes}: ${v.help} -> ${v.sample[0]}`).join(' || ')); return `0 violations; ${r.inc.length} incomplete (manual review): ${r.inc.map((i) => i.id).join(', ')}`; }, { owner });
}

export default async function run(browser, glBrowser) {
  const base = ctx.base;
  // ---------------- axe at every viewport + states
  for (const [label, view] of [['desktop 1440', VIEWS.d1440], ['tablet 820', VIEWS.t820], ['mobile 390', VIEWS.m390], ['narrow 320', { name: 'w320', viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 }]]) {
    const o = await openPage(glBrowser, base, '/', { view }); const p = o.page; await ready(p, 40000); await frames(p, 10);
    await axe(p, label + ' (initial)');
    if (label === 'mobile 390') {
      await p.locator('#nav-toggle').tap(); await frames(p, 8); await axe(p, 'mobile 390 with nav open'); await p.keyboard.press('Escape');
    }
    if (label === 'desktop 1440') {
      await jump(p, (await sectionTop(p, '#gallery')) + 200); await p.locator('[data-gallery="0"]').click(); await frames(p, 6); await axe(p, 'desktop 1440 with lightbox open'); await p.keyboard.press('Escape');
      await jump(p, (await sectionTop(p, '#reserve')) + 50); await p.locator('#reserve-form button[type=submit]').click(); await frames(p, 4); await jump(p, (await sectionTop(p, '#contact-form')) - 150); await p.locator('#contact-form button[type=submit]').click(); await frames(p, 4); await axe(p, 'desktop 1440 with both forms in error state');
    }
    await o.ctx.close();
  }
  for (const path of ['/legal.html', '/404.html']) { const o = await openPage(glBrowser, base, path); await ready(o.page, 30000); await axe(o.page, path, 'Frontend'); await o.ctx.close(); }

  // ---------------- structural checks, all three pages
  for (const path of ['/', '/legal.html', '/404.html']) {
    const o = await openPage(glBrowser, base, path); const p = o.page; await ready(p, 30000);
    await check(S, `${path}: lang, single h1, heading order, landmarks`, async () => {
      const r = await p.evaluate(() => { const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => !h.closest('[hidden]')); const lv = hs.map((h) => +h.tagName[1]); const skips = []; lv.forEach((l, i) => { if (i && l > lv[i - 1] + 1) skips.push(`${hs[i - 1].tagName}->${hs[i].tagName} "${hs[i].textContent.trim().slice(0, 25)}"`); }); const q = (s) => document.querySelectorAll(s).length; return { lang: document.documentElement.lang, h1: q('h1'), skips, main: q('main,[role=main]'), header: q('body > header, header[role=banner]'), footer: q('body > footer,footer[role=contentinfo]'), nav: q('nav'), navNoLabel: [...document.querySelectorAll('nav')].filter((n) => !n.getAttribute('aria-label') && !n.getAttribute('aria-labelledby')).length, title: document.title }; });
      assert(/^en/.test(r.lang), 'html lang="' + r.lang + '"'); assert(r.h1 === 1, 'h1 count = ' + r.h1); assert(!r.skips.length, 'heading level skips: ' + r.skips.join('; ')); assert(r.main === 1, 'main landmarks: ' + r.main); assert(r.header === 1 && r.footer === 1, `banner=${r.header} contentinfo=${r.footer}`); assert(!r.navNoLabel || r.nav === 1, 'multiple <nav> without labels'); assert(r.title.length > 10, 'title empty');
    }, { owner: 'Frontend', url: base + path });
    await o.ctx.close();
  }
  {
    const o = await openPage(glBrowser, base, '/'); const p = o.page; await ready(p, 40000);
    await check(S, 'skip link: first Tab focuses it, visible, Enter moves to #main', async () => {
      await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Tab'); await p.waitForFunction(() => document.activeElement?.getBoundingClientRect().top >= 0, null, { timeout: 2000 }).catch(() => {}); const r = await p.evaluate(() => { const e = document.activeElement; const b = e.getBoundingClientRect(); return { cls: e.className, txt: e.textContent.trim(), href: e.getAttribute('href'), vis: b.top >= 0 && b.height > 10 && b.width > 10 }; });
      assert(/skip/i.test(r.cls + r.txt) && r.href === '#main', 'first tab stop is not the skip link: ' + JSON.stringify(r)); assert(r.vis, 'skip link not visible on focus');
      await p.keyboard.press('Enter'); await frames(p, 6); const f = await p.evaluate(() => ({ hash: location.hash, id: document.activeElement?.id, y: document.getElementById('main').getBoundingClientRect().top })); assert(f.hash === '#main' || f.id === 'main', 'skip link did not navigate: ' + JSON.stringify(f)); await p.keyboard.press('Tab'); assert(await p.evaluate(() => !!document.activeElement?.closest('#main')), 'next Tab after skip link is not inside <main>');
    }, { owner: 'Frontend' });
    await check(S, 'every form control has an accessible name (label/aria-label), required/aria wiring', async () => {
      const r = await p.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]),select,textarea')].map((i) => { const l = i.labels?.length ? i.labels[0].textContent.trim() : (i.getAttribute('aria-label') || (i.getAttribute('aria-labelledby') && document.getElementById(i.getAttribute('aria-labelledby'))?.textContent) || ''); return { id: i.id || i.name, name: l.trim(), req: i.required, ar: i.getAttribute('aria-required'), ac: i.getAttribute('autocomplete') }; }));
      const bad = r.filter((x) => !x.name); assert(r.length >= 12 && !bad.length, `${r.length} controls; unlabeled: ${bad.map((b) => b.id).join(', ')}`);
      const ac = r.filter((x) => /name|email|phone|tel/.test(x.id + '') && !x.ac); if (ac.length) throw new Warn('missing autocomplete on: ' + ac.map((a) => a.id).join(', '));
    }, { owner: 'Frontend' });
    await check(S, 'aria-live regions exist (menu status, form results, open status, dish counter, loader)', async () => { const r = await p.evaluate(() => ['menu-status', 'reserve-result', 'contact-result', 'open-status', 'loader'].map((id) => { const e = document.getElementById(id); return [id, !!e && (!!e.getAttribute('aria-live') || ['status', 'alert'].includes(e.getAttribute('role')))]; })); const bad = r.filter(([, ok]) => !ok).map(([i]) => i); assert(!bad.length, 'not live regions: ' + bad); }, { owner: 'Frontend' });
    await check(S, 'tab/tabpanel wiring (aria-controls, aria-labelledby, one selected, roving tabindex, hidden panels)', async () => { const r = await p.evaluate(() => { const tabs = [...document.querySelectorAll('[role=tab]')]; const out = []; if (document.querySelector('[role=tablist]') == null) out.push('no tablist'); tabs.forEach((t) => { const pn = document.getElementById(t.getAttribute('aria-controls')); if (!pn) out.push('tab ' + t.id + ' controls missing panel'); else { if (pn.getAttribute('role') !== 'tabpanel') out.push('panel role'); if (pn.getAttribute('aria-labelledby') !== t.id) out.push('panel ' + pn.id + ' labelledby mismatch'); if (pn.hidden === (t.getAttribute('aria-selected') === 'true')) out.push('panel hidden state != selection ' + pn.id); } }); if (tabs.filter((t) => t.getAttribute('aria-selected') === 'true').length !== 1) out.push('selected != 1'); return out; }); assert(!r.length, r.join('; ')); }, { owner: 'Frontend' });
    await check(S, 'dialog semantics: lightbox is <dialog> with accessible name, closed => not exposed', async () => { const r = await p.evaluate(() => { const d = document.getElementById('lightbox'); return { tag: d.tagName, name: d.getAttribute('aria-label') || d.getAttribute('aria-labelledby'), open: d.open, btns: [...d.querySelectorAll('button')].every((b) => (b.getAttribute('aria-label') || b.textContent.trim()).length > 0), img: document.getElementById('lightbox-img').hasAttribute('alt') }; }); assert(r.tag === 'DIALOG' && r.name && !r.open && r.btns && r.img, JSON.stringify(r)); }, { owner: 'Frontend' });
    await check(S, 'aria-current="true" follows scroll (scrollspy) on exactly one nav link', async () => { const seen = []; for (const id of ['story', 'menu', 'chef', 'visit']) { await jump(p, (await sectionTop(p, '#' + id)) + 80); await frames(p, 10); seen.push(await p.evaluate(() => [...document.querySelectorAll('#site-nav [aria-current="true"]')].map((a) => a.getAttribute('href')).join())); } assert(seen.join('|') === '#story|#menu|#chef|#visit', 'scrollspy state: ' + seen.join(' | ')); }, { owner: 'Frontend' });
    await check(S, 'toggle controls expose state (nav toggle aria-expanded, chips aria-checked, tabs aria-selected)', async () => { const r = await p.evaluate(() => ({ t: document.getElementById('nav-toggle').getAttribute('aria-expanded'), c: document.querySelectorAll('.chip[aria-checked]').length, g: document.querySelector('.chips')?.getAttribute('role') })); assert(r.t !== null && r.c >= 6 && r.g === 'radiogroup', JSON.stringify(r)); }, { owner: 'Frontend' });
    await check(S, 'decorative layers are hidden from AT (canvas, fallback, loader mark, curtain)', async () => { const r = await p.evaluate(() => ['scene', 'scene-fallback', 'curtain'].filter((id) => document.getElementById(id)?.getAttribute('aria-hidden') !== 'true')); assert(!r.length, 'not aria-hidden: ' + r); }, { owner: 'Frontend' });
    await check(S, 'no positive tabindex; no autoplaying media; html not zoom-locked (user-scalable)', async () => { const r = await p.evaluate(() => ({ pos: document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').length, media: document.querySelectorAll('video[autoplay],audio[autoplay]').length, vp: document.querySelector('meta[name=viewport]')?.content })); assert(!r.pos && !r.media && !/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(r.vp), JSON.stringify(r)); }, { owner: 'SEO' });
    await o.ctx.close();
  }

  // ---------------- contrast over canvas (pixel sampled) + computed
  for (const [label, view] of [['desktop', VIEWS.d1440], ['mobile', VIEWS.m390]]) {
    const o = await openPage(glBrowser, base, '/', { view }); const p = o.page; await ready(p, 40000); await frames(p, 20);
    const scale = await p.evaluate(() => devicePixelRatio);
    const cps = []; for (const id of ['top', 'story', 'signature', 'interior']) { const t = await sectionTop(p, '#' + id); const hgt = await p.evaluate((id) => document.getElementById(id)?.offsetHeight || 0, id); if (t == null) continue; const fr = id === 'signature' || id === 'interior' ? [0.1, 0.4, 0.7] : [0, 0.3]; for (const f of fr) cps.push([id + '@' + f, Math.max(0, t + (hgt - (id === 'top' || id === 'story' ? 0 : 900)) * f)]); }
    const worst = [];
    for (const [name, y] of cps) {
      await jump(p, y); await frames(p, 4); await p.waitForTimeout(500);
      await settleAnimations(p);
      const rects = await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('main h1,main h2,main h3,main p,main li,main .mono,main a,main button,main blockquote')) { if (e.closest('[hidden]')) continue; if (!e.closest('[data-stage]')) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue; const b = e.getBoundingClientRect(); if (b.width < 8 || b.height < 8 || b.bottom < 0 || b.top > innerHeight) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue; const m = cs.color.match(/[\d.]+/g).map(Number); const fs = parseFloat(cs.fontSize); const fw = +cs.fontWeight; out.push({ x: b.left, y: b.top, w: b.width, h: b.height, color: [m[0], m[1], m[2], m[3] ?? 1], large: fs >= 24 || (fs >= 18.66 && fw >= 700), tag: e.tagName.toLowerCase() + '.' + (e.className + '').split(' ')[0], text: e.textContent.trim().slice(0, 30) }); } return out; });
      if (!rects.length) continue;
      await p.addStyleTag({ content: '*{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important} svg *{stroke:none!important}' });
      await frames(p, 3); const bg = await p.screenshot({ type: 'png' });
      await p.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent.startsWith('*{color:transparent')) s.remove(); }); });
      const res = await bgContrast(browser, bg, scale, rects);
      res.forEach((r) => { if (r) { const need = r.large ? 3 : 4.5; if (r.ratio < need) worst.push({ cp: name, ...r, need }); } });
    }
    await check(S, `text over canvas: pixel-sampled contrast >= 4.5 (3 large) at stage checkpoints [${label}]`, async () => {
      const bad = worst.sort((a, b) => a.ratio - b.ratio); if (bad.length) writeFileSync(shotDir('a11y') + `/contrast-${label}.json`, JSON.stringify(bad, null, 1));
      assert(!bad.length, `${bad.length} text samples below threshold (worst 5%-bg percentile). e.g. ` + bad.slice(0, 5).map((b) => `${b.cp} ${b.tag} "${b.text}" ${b.ratio.toFixed(2)}:1 (need ${b.need})`).join(' ; '));
    }, { owner: 'Designer', viewport: view.name });
    await o.ctx.close();
  }
  {
    const o = await openPage(glBrowser, base, '/'); const p = o.page; await ready(p, 40000);
    await scrollThrough(p, 0.6); await jump(p, 0); await settleAnimations(p);
    await check(S, 'computed colour pairs on opaque sections (text vs ancestor background) >= 4.5:1', async () => {
      const r = await p.evaluate(() => { const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }; const parse = (s) => { const m = s.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; }; const bgOf = (e) => { let a = [12, 10, 8]; const chain = []; for (let n = e; n; n = n.parentElement) chain.push(n); for (const n of chain) { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] >= 0.99) return c; if (c[3] > 0) { /* partial */ return [c[0] * c[3] + 12 * (1 - c[3]), c[1] * c[3] + 10 * (1 - c[3]), c[2] * c[3] + 8 * (1 - c[3])]; } } return a; }; const bad = []; for (const e of document.querySelectorAll('main section:not([data-stage]) :is(h1,h2,h3,h4,p,li,span,a,label,button,td,th,address,blockquote,figcaption,caption,legend)')) { if (e.closest('[hidden],.sr-only')) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length)) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue; const c = parse(cs.color); const bg = bgOf(e); const fg = c.slice(0, 3).map((v, i) => v * c[3] + bg[i] * (1 - c[3])); const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); const fs = parseFloat(cs.fontSize), fw = +cs.fontWeight; const need = fs >= 24 || (fs >= 18.66 && fw >= 700) ? 3 : 4.5; if (ratio < need) bad.push(`${e.tagName.toLowerCase()}.${(e.className + '').split(' ')[0]} "${e.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}:1 < ${need}`); } return [...new Set(bad)]; });
      assert(!r.length, r.length + ' below threshold: ' + r.slice(0, 6).join(' ; '));
    }, { owner: 'Designer' });
    await check(S, 'placeholder/optional/error/status text colours also meet 4.5:1 (forms)', async () => {
      await jump(p, (await sectionTop(p, '#reserve')) + 50); await p.locator('#reserve-form button[type=submit]').click(); await frames(p, 5);
      const r = await p.evaluate(() => { const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }; const col = (s) => s.match(/[\d.]+/g).map(Number); const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = col(getComputedStyle(n).backgroundColor); if ((c[3] ?? 1) > 0.5) return c; } return [12, 10, 8]; }; const out = []; for (const e of document.querySelectorAll('#reserve-form .error, #reserve-form .opt, #reserve-form label, #reserve .demo-banner, #reserve-form input, #reserve-form select')) { if (!e.textContent.trim() && e.tagName !== 'INPUT' && e.tagName !== 'SELECT') continue; const cs = getComputedStyle(e); const a = lum(col(cs.color)), b = lum(bgOf(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (ratio < 4.5) out.push(`${e.tagName}.${e.className} ${ratio.toFixed(2)}`); } const inp = document.getElementById('r-name'); const ib = getComputedStyle(inp); const bd = col(ib.borderTopColor); const bgc = bgOf(inp); const a = lum(bd), b = lum(bgc); const br = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (br < 3 && parseFloat(ib.borderTopWidth) > 0) out.push('input border vs bg ' + br.toFixed(2) + ' < 3:1 (1.4.11)'); return out; });
      assert(!r.length, r.join('; '));
    }, { owner: 'Designer' });
    await o.ctx.close();
  }

  // ---------------- reduced motion
  {
    const o = await openPage(glBrowser, base, '/', { reduced: true }); const p = o.page; const ok = await ready(p, 40000); await frames(p, 30);
    await check(S, 'reduced motion: html.reduced-motion set, loader completes quickly', async () => { assert(ok, 'loader stuck'); assert(await p.evaluate(() => document.documentElement.classList.contains('reduced-motion')), 'html.reduced-motion not set although prefers-reduced-motion: reduce'); }, { owner: 'Frontend' });
    await check(S, 'reduced motion: no long/infinite CSS or WAAPI animations running', async () => {
      const r = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => { const t = a.effect?.getComputedTiming?.() || {}; return { n: a.animationName || a.id || a.effect?.target?.className || '?', iter: t.iterations, dur: t.duration, el: a.effect?.target?.tagName }; }).filter((a) => a.iter === Infinity || a.dur > 600));
      assert(!r.length, r.length + ' running: ' + JSON.stringify(r.slice(0, 4)));
    }, { owner: 'Designer' });
    await check(S, 'reduced motion: Lenis smooth scroll not active (no html.lenis-smooth/lenis), native wheel scroll works', async () => { const r = await p.evaluate(() => ({ c: document.documentElement.className, lenis: !!window.lenis })); assert(!/lenis/.test(r.c) && !r.lenis, 'Lenis active: ' + r.c); await p.mouse.move(700, 500); await p.mouse.wheel(0, 300); await frames(p, 3); assert(await p.evaluate(() => scrollY) >= 250, 'wheel did not scroll immediately'); }, { owner: 'Frontend' });
    await check(S, 'reduced motion: all .reveal visible without scrolling; hero text visible; transitions instant', async () => {
      await jump(p, 0); const r = await p.evaluate(() => ({ rev: [...document.querySelectorAll('.reveal')].filter((e) => { const cs = getComputedStyle(e); return +cs.opacity < 0.99 || cs.visibility === 'hidden' || (cs.transform !== 'none' && cs.transform !== 'matrix(1, 0, 0, 1, 0, 0)'); }).map((e) => e.className + ':' + getComputedStyle(e).opacity + ' ' + getComputedStyle(e).transform), n: document.querySelectorAll('.reveal').length, h1: [...document.querySelectorAll('.hero__title .line__in')].map((e) => { const cs = getComputedStyle(e); return cs.opacity + '/' + cs.transform + '/' + cs.visibility; }), td: [...document.querySelectorAll('.btn,.chip,a')].slice(0, 20).map((e) => parseFloat(getComputedStyle(e).transitionDuration)).filter((d) => d > 0.05).length }));
      assert(r.n > 10, 'only ' + r.n + ' .reveal elements'); assert(!r.rev.length, `${r.rev.length}/${r.n} .reveal not visible: ` + r.rev.slice(0, 3).join(' | ')); assert(r.h1.every((x) => /^1\/(none|matrix\(1, 0, 0, 1, 0, 0\))\/visible$/.test(x)), 'hero lines not in final state: ' + r.h1); if (r.td) throw new Warn(r.td + ' links/buttons still have transitions > 50ms in reduced mode');
    }, { owner: 'Frontend' });
    await check(S, 'reduced motion: pinned stages remain legible (static poses, content reachable)', async () => { for (const id of ['signature', 'interior']) { await jump(p, (await sectionTop(p, '#' + id)) + 300); await frames(p, 6); const n = await p.evaluate((id) => [...document.querySelectorAll('#' + id + ' :is(h2,h3,p,.beat__t)')].filter((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return !e.closest('[hidden]') && b.width > 0 && +cs.opacity > 0.5 && b.bottom > 0 && b.top < innerHeight; }).length, id); assert(n >= 2, `#${id}: only ${n} readable text blocks visible at mid-section`); } }, { owner: 'Frontend' });
    await o.ctx.close();
  }
  // ---------------- no-JS
  {
    const o = await openPage(browser, base, '/', { js: false }); const p = o.page;
    await check(S, 'no-JS: content visible and readable (loader not blocking, reveals shown, menu/forms present)', async () => {
      const r = await p.evaluate(() => { const vis = (e) => { if (!e) return false; const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.9 && b.width > 0 && b.height > 0; }; const hid = [...document.querySelectorAll('main h1,main h2,main h3,main .reveal,.menu__list .item,#reserve-form label')].filter((e) => !vis(e) && !e.closest('[hidden]')).map((e) => e.tagName + '.' + (e.className + '').split(' ')[0]); const cx = document.elementFromPoint(innerWidth / 2, innerHeight / 2); const l = document.getElementById('loader'); return { hid: [...new Set(hid)].slice(0, 6), nh: hid.length, topAtCenter: cx?.closest('#loader,#curtain') ? 'LOADER/CURTAIN COVERS PAGE' : 'ok', loader: l ? getComputedStyle(l).display + '/' + getComputedStyle(l).visibility + '/' + getComputedStyle(l).opacity : 'none', items: document.querySelectorAll('.menu__list .item:not([hidden])').length, pointer: getComputedStyle(document.body).pointerEvents, bodyOverflow: getComputedStyle(document.documentElement).overflow + '/' + getComputedStyle(document.body).overflow }; });
      assert(r.topAtCenter === 'ok', 'loader/curtain covers the page without JS: ' + r.loader); assert(!r.nh, `${r.nh} elements invisible without JS: ${r.hid.join(', ')}`); assert(r.items === 24, 'menu items ' + r.items); assert(!/hidden/.test(r.bodyOverflow.split('/')[0] + r.bodyOverflow.split('/')[1]), 'scroll locked without JS: ' + r.bodyOverflow);
    }, { owner: 'Designer' });
    await p.screenshot({ path: shotDir() + '/nojs-top.png' }); await p.evaluate(() => window.scrollTo(0, 3000)); await p.screenshot({ path: shotDir() + '/nojs-mid.png' });
    await check(S, 'no-JS: navigation anchors and tel/mailto still work; forms not misleading', async () => { await p.locator('a[href="#menu"]').first().click(); assert(await p.evaluate(() => location.hash) === '#menu', 'hash nav failed'); const n = await p.evaluate(() => ({ ns: !!document.querySelector('noscript'), form: document.getElementById('reserve-form')?.getAttribute('action') })); if (n.form && !/^#|^$/.test(n.form)) throw new Error('form has real action without JS: ' + n.form); }, { owner: 'Frontend' });
    await check(S, 'no-JS: nav toggle button not shown as a dead control', async () => { const v = await p.evaluate(() => { const t = document.getElementById('nav-toggle'); return t && t.getClientRects().length > 0 && innerWidth < 900; }); assert(!v, 'dead hamburger visible'); }, { owner: 'Designer' });
    await o.ctx.close();
    const m = await openPage(browser, base, '/', { js: false, view: VIEWS.m390 }); await check(S, 'no-JS mobile: primary navigation still reachable (links visible or noscript list)', async () => { const n = await m.page.evaluate(() => [...document.querySelectorAll('#site-nav a')].filter((a) => a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden').length); assert(n >= 5, `only ${n} nav links visible on mobile without JS (menu is JS-only; content still reachable by scrolling)`); }, { owner: 'Designer' }); await m.page.screenshot({ path: shotDir() + '/nojs-mobile.png' }); await m.ctx.close();
  }
}
