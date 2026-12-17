import { check, assert, openPage, ready, frames, scrollThrough, VIEWS, ctx, ROOT, Warn, record } from '../lib.mjs';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
const S = 'perf';
export const perfData = {};
const OBS = `(() => { window.__m = { lcp: 0, cls: 0, fcp: 0, lt: 0, ltTotal: 0, shifts: [] }; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__m.cls += e.value; window.__m.shifts.push(+e.value.toFixed(4)); } }).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.lt++; window.__m.ltTotal += e.duration; } }).observe({ type: 'longtask', buffered: true }); } catch {} })();`;
export default async function run(browser, glBrowser) {
  const base = ctx.base;
  // build output sizes (gz) from dist
  const dist = ctx.dist; const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  if (dist && existsSync(dist)) walk(dist);
  const js = files.filter((f) => /\.js$/.test(f)).map((f) => ({ f: f.replace(dist + '/', ''), gz: gzipSync(readFileSync(f)).length, raw: statSync(f).size }));
  perfData.jsFiles = js; perfData.dist = { files: files.length, totalBytes: files.reduce((s, f) => s + statSync(f).size, 0) };
  const isThree = (f) => /three/i.test(f.f) || (f.raw > 350000);
  await check(S, 'initial JS <= 180 KB gz (excluding lazy three chunk)', () => { assert(js.length, 'no JS in dist'); const init = js.filter((f) => !isThree(f)); const sum = init.reduce((s, f) => s + f.gz, 0); perfData.initialJsGz = sum; assert(sum <= 180 * 1024, `initial JS ${(sum / 1024).toFixed(1)} KB gz > 180 KB (${init.map((f) => f.f + ' ' + (f.gz / 1024).toFixed(1)).join(', ')})`); return `${(sum / 1024).toFixed(1)} KB gz across ${init.length} files; three chunk(s): ${js.filter(isThree).map((f) => f.f + ' ' + (f.gz / 1024).toFixed(0) + 'KB').join(', ') || 'NONE detected (three may be in the main bundle)'}`; }, { owner: 'SEO' });
  await check(S, 'three.js is a separate lazy chunk (not in the entry bundle)', () => { assert(js.some(isThree), 'no separate three chunk found; WebGL code is probably in the entry bundle'); }, { owner: 'SEO' });

  for (const [label, view, cpu] of [['desktop 1440', VIEWS.d1440, 1], ['mobile 390 (CPU 4x slowdown)', VIEWS.m390, 4]]) {
    const o = await openPage(glBrowser, base, '/', { view, initScripts: [OBS], cpu });
    const p = o.page; const cdp = await o.ctx.newCDPSession(p);
    // re-measure transfer with a clean second load via CDP
    await p.close(); const p2 = await o.ctx.newPage(); const c2 = await o.ctx.newCDPSession(p2); await c2.send('Network.enable'); const reqs = new Map(); c2.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, t: e.timestamp, type: e.type })); c2.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.done = e.timestamp; } });
    await c2.send('Network.setCacheDisabled', { cacheDisabled: true }); if (cpu > 1) await c2.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await p2.goto(base + '/', { waitUntil: 'load' }); const rd = await ready(p2, 60000); await frames(p2, 20);
    const list = [...reqs.values()].filter((r) => r.bytes != null && r.url.startsWith(base)); const firstThree = list.filter((r) => /three/i.test(r.url) && /\.js/.test(r.url)).sort((a, b) => a.t - b.t)[0];
    const before = list.filter((r) => !firstThree || r.t < firstThree.t); const sum = (a) => a.reduce((s, r) => s + r.bytes, 0);
    const jsReq = list.filter((r) => r.type === 'Script' || /\.js(\?|$)/.test(r.url));
    const loadDone = await p2.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { ttfb: n.responseStart, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd }; });
    const m1 = await p2.evaluate(() => window.__m).catch(() => null);
    await scrollThrough(p2, 0.5); await frames(p2, 10);
    const m = await p2.evaluate(() => ({ ...window.__m })); perfData[label] = { ...loadDone, fcp: m.fcp, lcp: m.lcp, cls: +m.cls.toFixed(4), shifts: m.shifts.slice(0, 5), longTasksDuringLoadAndScroll: m.lt, longTaskTotalMs: Math.round(m.ltTotal), requests: list.length, totalKB: +(sum(list) / 1024).toFixed(1), beforeWebglKB: +(sum(before) / 1024).toFixed(1), jsKB: +(sum(jsReq) / 1024).toFixed(1), threeKB: firstThree ? +(list.filter((r) => /three/i.test(r.url)).reduce((s, r) => s + r.bytes, 0) / 1024).toFixed(1) : null, imagesKB: +(sum(list.filter((r) => r.type === 'Image')) / 1024).toFixed(1), fontsKB: +(sum(list.filter((r) => r.type === 'Font')) / 1024).toFixed(1), heaviest: list.sort((a, b) => b.bytes - a.bytes).slice(0, 5).map((r) => `${r.url.replace(base, '')} ${(r.bytes / 1024).toFixed(0)}KB`) };
    const d = perfData[label];
    const dbg = await p2.evaluate(() => window.__haldenDebug ? JSON.stringify(window.__haldenDebug).slice(0, 200) : null).catch(() => null);
    const mem = await p2.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null).catch(() => null); d.jsHeapMB = mem;
    await check(S, `[${label}] loader completes; metrics collected (FCP ${Math.round(d.fcp)} ms, LCP ${Math.round(d.lcp)} ms, load ${Math.round(d.load)} ms)`, () => { assert(rd, 'loader did not finish'); assert(d.fcp > 0, 'FCP not reported'); return `LCP ${Math.round(d.lcp)}ms CLS ${d.cls} longtasks ${d.longTasksDuringLoadAndScroll} (${d.longTaskTotalMs}ms) requests ${d.requests} total ${d.totalKB}KB js ${d.jsKB}KB`; }, { owner: 'SEO' });
    await check(S, `[${label}] CLS < 0.05 (load + full scroll)`, () => assert(d.cls < 0.05, `CLS ${d.cls}, shifts ${d.shifts}`), { owner: 'Frontend' });
    await check(S, `[${label}] initial transfer before WebGL chunk <= 600 KB`, () => assert(d.beforeWebglKB <= 600, `${d.beforeWebglKB} KB transferred before three chunk requested (heaviest: ${d.heaviest.join(', ')})`), { owner: 'SEO' });
    await check(S, `[${label}] long tasks (>50ms) during load+scroll under SwiftShader (indicative)`, () => { if (d.longTasksDuringLoadAndScroll > 25) throw new Warn(`${d.longTasksDuringLoadAndScroll} long tasks totalling ${d.longTaskTotalMs} ms (software GL inflates this; real-GPU not measurable here)`); return `${d.longTasksDuringLoadAndScroll} (${d.longTaskTotalMs} ms)`; }, { owner: '3D' });
    await check(S, `[${label}] LCP <= 2500 ms (indicative, software GL, no throttle on network)`, () => { if (d.lcp > 2500) throw new Warn(`LCP ${Math.round(d.lcp)} ms`); return `${Math.round(d.lcp)} ms`; }, { owner: 'SEO' });
    await o.ctx.close();
  }
}
