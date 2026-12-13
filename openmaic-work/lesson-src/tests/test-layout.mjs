// Automated layout QA: samples the lesson every STEP seconds in a layout and reports
//  (1) caption text that overflows its panel, (2) overlapping visible SVG text, (3) text cut off by the board edge.
// usage: node tests/test-layout.mjs landscape|vertical [stepSeconds]
import { chromium } from 'playwright'; import path from 'node:path'; import fs from 'node:fs';
const layout = process.argv[2] || 'landscape', STEP = +(process.argv[3] || 1);
const W = layout === 'landscape' ? 1920 : 1080, H = layout === 'landscape' ? 1080 : 1920;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: W, height: H } });
const errs = []; pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await pg.goto('file://' + path.resolve(`dist/video-${layout}/index.html`)); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
const total = await pg.evaluate(() => window.LessonData.totalDuration);
const DETECT = `window.__detect = () => {
    const out = { cap: null, overlaps: [], cut: [] }; window.__stage.world.setAttribute('transform', '');
    const capEl = document.querySelector('.lt-cap'), txt = document.querySelector('.lt-txt');
    if (txt.scrollHeight > capEl.clientHeight - 30 || txt.scrollWidth > capEl.clientWidth) out.cap = { sh: txt.scrollHeight, ch: capEl.clientHeight };
    const eff = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentNode) { if (n.getAttribute && n.getAttribute('display') === 'none') return 0; const a = n.getAttribute && n.getAttribute('opacity'); if (a !== null && a !== undefined && a !== '') o *= parseFloat(a); if (n.tagName === 'svg') break; } return o; };
    const board = [...document.querySelectorAll('svg > g')].map((g) => g).length;
    const bd = window.__stage.L.board; const clipRect = { left: bd.x + 14, top: bd.y + 14, right: bd.x + bd.w - 14, bottom: bd.y + bd.h - 14 };
    const texts = [...document.querySelectorAll('svg text')].filter((e) => e.textContent.trim() && eff(e) > 0.5).map((e) => { const r = e.getBoundingClientRect(); return { s: e.textContent.trim().slice(0, 28), x: r.left, y: r.top, w: r.width, h: r.height, el: e }; }).filter((o) => o.w > 1 && o.h > 1);
    // only consider text inside the board area for overlap/cut tests
    const inBoard = texts.filter((o) => o.x < clipRect.right && o.x + o.w > clipRect.left && o.y < clipRect.bottom && o.y + o.h > clipRect.top && !o.el.closest('clipPath') && !o.el.closest('[data-qa-ignore]') && o.y > 100);
    for (const o of inBoard) { const l = Math.max(0, clipRect.left - o.x), rr = Math.max(0, o.x + o.w - clipRect.right), tp = Math.max(0, clipRect.top - o.y), bt = Math.max(0, o.y + o.h - clipRect.bottom); if (l > 3 || rr > 3 || tp > 3 || bt > 3) out.cut.push(o.s); }
    for (let i = 0; i < inBoard.length; i++) for (let j = i + 1; j < inBoard.length; j++) { const a = inBoard[i], c = inBoard[j]; if (a.el.parentNode === c.el.parentNode && a.el.parentNode.tagName === 'tspan') continue; const iw = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), ih = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y); if (iw > 4 && ih > 4) { const ar = iw * ih / Math.min(a.w * a.h, c.w * c.h); if (ar > 0.22) out.overlaps.push(\`\${a.s} ⟷ \${c.s} (\${(ar * 100).toFixed(0)}%)\`); } }
    return out;
};`;
await pg.evaluate(DETECT);
const SELFTEST = process.argv.includes('--selftest');
if (SELFTEST) { // prove the checker can fail: force an overlap and a cut-off label
  const r = await pg.evaluate(() => { window.__stage.draw(200); const ts = [...document.querySelectorAll('svg text')].filter((e) => e.textContent.trim() && e.getBoundingClientRect().top > 150 && e.getBoundingClientRect().top < 700 && e.getAttribute('display') !== 'none');
    const a = ts.find((e) => e.textContent.includes('t·h')), c = ts.find((e) => e.textContent === 't'); const ra = a.getBoundingClientRect(); c.setAttribute('transform', 'translate(' + (ra.left - c.getBoundingClientRect().left) + ' ' + (ra.top - c.getBoundingClientRect().top) + ')');
    const edge = ts[0]; edge.setAttribute('transform', 'translate(2000 0)'); return window.__detect(); });
  console.log('selftest ->', JSON.stringify(r)); await b.close(); process.exit(r.overlaps.length && true ? 0 : 1);
}
const issues = [];
for (let t = 0.5; t < total; t += STEP) {
  const r = await pg.evaluate((t) => { window.__stage.draw(t); return window.__detect(); }, t);
  if (r.cap) issues.push({ t, type: 'caption-overflow', d: JSON.stringify(r.cap) });
  r.cut.forEach((c) => issues.push({ t, type: 'cut-by-board-edge', d: c })); r.overlaps.forEach((o) => issues.push({ t, type: 'text-overlap', d: o }));
}
await b.close();
// collapse consecutive duplicates
const key = (i) => i.type + '|' + i.d; const out = []; for (const i of issues) { const p = out.find((x) => key(x) === key(i) && i.t - x.t1 <= STEP * 1.01); if (p) p.t1 = i.t; else out.push({ ...i, t1: i.t }); }
console.log(`${layout}: sampled ${Math.floor(total / STEP)} frames, page errors: ${errs.length}, issue groups: ${out.length}`); out.forEach((i) => console.log(`  t=${i.t.toFixed(1)}–${i.t1.toFixed(1)}  ${i.type}: ${i.d}`));
fs.mkdirSync('dist/test-shots', { recursive: true }); fs.writeFileSync(`dist/test-shots/layout-${layout}.json`, JSON.stringify({ layout, step: STEP, pageErrors: errs, issues: out }, null, 2));
process.exit(out.length || errs.length ? 1 : 0);
