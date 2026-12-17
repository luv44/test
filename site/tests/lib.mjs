// QA harness shared library. Self-contained: Node ESM + Playwright from /opt/node-tools/node_modules.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire('/opt/node-tools/node_modules/');
export const pw = require('playwright');
export const { chromium, devices } = pw;

export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// Console messages we tolerate (software GL noise). Every pattern is listed in the report.
export const CONSOLE_ALLOW = [
  { re: /GPU stall due to ReadPixels/i, why: 'SwiftShader/ANGLE performance hint, harmless' },
  { re: /Automatic fallback to software WebGL has been deprecated/i, why: 'Chromium notice because tests force SwiftShader' },
  { re: /GL Driver Message .*(Performance|Stall)/i, why: 'ANGLE driver performance message under SwiftShader' },
  { re: /\[\.WebGL-[0-9a-fx]+\].*GL_CLOSE_PATH_NV/i, why: 'SwiftShader driver message' },
];
export const isAllowed = (text) => CONSOLE_ALLOW.some((a) => a.re.test(text));

// ---------------------------------------------------------------- result recorder
export const results = [];
export const OWNER_GUESS = { links: 'Frontend', interactions: 'Frontend', '3d': '3D', console: 'Frontend', layouts: 'Designer', a11y: 'Frontend', perf: 'SEO' };
export function record(suite, name, status, detail = '', meta = {}) {
  const r = { suite, name, status, detail: String(detail).slice(0, 1500), ...meta };
  results.push(r);
  const tag = { pass: 'PASS', fail: 'FAIL', warn: 'WARN', info: 'INFO', skip: 'SKIP' }[status];
  console.log(`  [${tag}] ${suite} :: ${name}${detail && status !== 'pass' ? ' -- ' + String(detail).split('\n')[0].slice(0, 200) : ''}`);
  return r;
}
export class Skip extends Error {}
export class Warn extends Error {}
export const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };
/** Run one named check; exceptions become FAIL (never crash the run). */
export async function check(suite, name, fn, meta = {}) {
  try {
    const out = await fn();
    if (out && out.info) record(suite, name, 'info', out.info, meta);
    else record(suite, name, 'pass', typeof out === 'string' ? out : '', meta);
  } catch (e) {
    if (e instanceof Skip) record(suite, name, 'skip', e.message, meta);
    else if (e instanceof Warn) record(suite, name, 'warn', e.message, meta);
    else record(suite, name, 'fail', e.message || String(e), meta);
  }
}

// ---------------------------------------------------------------- static server (gzip, real 404s)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon', '.map': 'application/json' };
const GZ = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest', '.mjs']);
export function serve(dir, port = 0) {
  const cache = new Map();
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    let f = join(dir, p);
    if (!f.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) {
      const nf = join(dir, '404.html');
      res.writeHead(404, { 'content-type': MIME['.html'] });
      res.end(existsSync(nf) ? readFileSync(nf) : 'Not found');
      return;
    }
    const ext = extname(f).toLowerCase();
    const h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-store' };
    if (GZ.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
      let b = cache.get(f);
      if (!b) { b = gzipSync(readFileSync(f)); cache.set(f, b); }
      h['content-encoding'] = 'gzip'; h['content-length'] = b.length;
      res.writeHead(200, h); res.end(b); return;
    }
    h['content-length'] = statSync(f).size;
    res.writeHead(200, h);
    createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(port, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}` })));
}

// ---------------------------------------------------------------- pages
export const VIEWS = {
  d1440: { name: 'desktop-1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  d1920: { name: 'desktop-1920', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  t820: { name: 'tablet-820', viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  t1024: { name: 'tablet-1024', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  m390: { name: 'mobile-390 (iPhone 14)', ...devices['iPhone 14'], viewport: { width: 390, height: 844 } },
  pixel: { name: 'mobile-412 (Pixel 7)', ...devices['Pixel 7'] },
};
export const BP = [320, 360, 390, 768, 1024, 1280, 1440, 1920];

/** Open a page with collectors. opts: view, reduced, js, gl, initScripts[], query, clockDate, timezone, cpu */
export async function openPage(browser, base, path = '/', opts = {}) {
  const view = opts.view || VIEWS.d1440;
  const { name, ...ctxOpts } = view;
  const ctx = await browser.newContext({
    ...ctxOpts,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
    javaScriptEnabled: opts.js !== false,
    timezoneId: opts.timezone || 'America/New_York',
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const logs = { console: [], pageerrors: [], failed: [], requests: [], responses: [], viewName: name };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.console.push({ type: m.type(), text: m.text(), loc: m.location()?.url }); });
  page.on('pageerror', (e) => logs.pageerrors.push(String(e.message || e)));
  page.on('requestfailed', (r) => logs.failed.push({ url: r.url(), why: r.failure()?.errorText }));
  page.on('request', (r) => logs.requests.push({ url: r.url(), method: r.method(), type: r.resourceType(), t: Date.now() }));
  page.on('response', (r) => logs.responses.push({ url: r.url(), status: r.status() }));
  for (const s of opts.initScripts || []) await ctx.addInitScript(s);
  if (opts.clockDate) await page.clock.setFixedTime(opts.clockDate);
  if (opts.cpu) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: opts.cpu }); }
  const url = base + path + (opts.query || '');
  let nav;
  try { nav = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); } catch (e) { logs.pageerrors.push('goto failed: ' + e.message); }
  logs.status = nav?.status();
  page.__logs = logs;
  return { ctx, page, logs, url };
}
export async function ready(page, timeout = 25000) {
  try { await page.waitForFunction(() => !document.body.classList.contains('is-loading'), null, { timeout }); } catch { return false; }
  // The 3D scene finishes initialising after the loader on software GL (~15 s under SwiftShader): wait for the outcome class.
  try { await page.waitForFunction(() => !document.getElementById('scene') || /\b(has-webgl|no-webgl)\b/.test(document.documentElement.className), null, { timeout: 60000 }); } catch {}
  return true;
}
export const settleAnimations = (page) => page.evaluate(async () => { await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming?.().iterations !== Infinity).map((a) => a.finished.catch(() => {}))); await new Promise((r) => setTimeout(r, 800)); });
export const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
/** Instant jump, then wait until scrollY is stable (smooth-scroll libs and scrubbed lerps settle). */
export async function jump(page, y) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
  await settleScroll(page);
}
export async function settleScroll(page, quiet = 350, max = 6000) {
  await page.evaluate(([quiet, max]) => new Promise((res) => {
    let last = window.scrollY, since = performance.now(); const t0 = since;
    const tick = () => { const y = window.scrollY, n = performance.now();
      if (Math.abs(y - last) > 0.5) { last = y; since = n; }
      if (n - since >= quiet || n - t0 > max) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), [quiet, max]);
}
export const docHeight = (page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
export async function scrollThrough(page, step = 0.5) {
  const h = await docHeight(page); const vh = await page.evaluate(() => innerHeight);
  for (let y = 0; y <= h; y += vh * step) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await frames(page, 3); }
  await page.evaluate((h) => window.scrollTo({ top: h, behavior: 'instant' }), h); await frames(page, 3);
}
export const sectionTop = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; }, sel);

// ---------------------------------------------------------------- image analysis in an isolated page
let util;
export async function utilPage(browser) {
  if (!util) { const c = await browser.newContext(); util = await c.newPage(); await util.setContent('<canvas id=c></canvas>'); }
  return util;
}
const IMG_FN = `
async function load(b64){ const i=new Image(); i.src='data:image/png;base64,'+b64; await i.decode(); return i; }
function px(img,w){ const h=Math.max(1,Math.round(img.height*w/img.width)); const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,w,h); return x.getImageData(0,0,w,h).data; }
function lum(r,g,b){const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
`;
export async function imgDiff(browser, a, b) {
  const u = await utilPage(browser);
  return u.evaluate(async ([a, b, F]) => { eval(F); const A = px(await load(a), 96), B = px(await load(b), 96); let s = 0; for (let i = 0; i < A.length; i += 4) s += (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3; return s / (A.length / 4); }, [a.toString('base64'), b.toString('base64'), IMG_FN]);
}
export async function imgStats(browser, a) {
  const u = await utilPage(browser);
  return u.evaluate(async ([a, F]) => { eval(F); const A = px(await load(a), 96); const L = []; for (let i = 0; i < A.length; i += 4) L.push(0.2126 * A[i] + 0.7152 * A[i + 1] + 0.0722 * A[i + 2]); const m = L.reduce((x, y) => x + y, 0) / L.length; const sd = Math.sqrt(L.reduce((x, y) => x + (y - m) ** 2, 0) / L.length); const uniq = new Set(); for (let i = 0; i < A.length; i += 4) uniq.add((A[i] >> 4) + ',' + (A[i + 1] >> 4) + ',' + (A[i + 2] >> 4)); return { mean: m, sd, colors: uniq.size }; }, [a.toString('base64'), IMG_FN]);
}
/** rects: [{x,y,w,h,color:[r,g,b,a],large}] in CSS px of a screenshot taken at scale s (screenshot px = css*s). */
export async function bgContrast(browser, shot, scale, rects) {
  const u = await utilPage(browser);
  return u.evaluate(async ([b64, scale, rects, F]) => { eval(F); const img = await load(b64); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    return rects.map((r) => { const X = Math.max(0, Math.round(r.x * scale)), Y = Math.max(0, Math.round(r.y * scale)), W = Math.min(img.width - X, Math.round(r.w * scale)), H = Math.min(img.height - Y, Math.round(r.h * scale)); if (W < 2 || H < 2) return null;
      const d = x.getImageData(X, Y, W, H).data; const Ls = []; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 16) { Ls.push(lum(d[i], d[i + 1], d[i + 2])); R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
      R /= n; G /= n; B /= n; const [tr, tg, tb, ta] = r.color; const a = ta ?? 1; const fr = tr * a + R * (1 - a), fg = tg * a + G * (1 - a), fb = tb * a + B * (1 - a); const Lt = lum(fr, fg, fb);
      Ls.sort((p, q) => p - q); const worst = (Lt >= lum(R, G, B)) ? Ls[Math.floor(Ls.length * 0.05)] : Ls[Math.floor(Ls.length * 0.95)];
      const ratio = (p, q) => (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); return { ratio: ratio(Lt, worst), mean: ratio(Lt, lum(R, G, B)), large: r.large, tag: r.tag, text: r.text }; }); }, [shot.toString('base64'), scale, rects, IMG_FN]);
}

// ---------------------------------------------------------------- misc
export const shotDir = (...p) => { const d = join(ROOT, 'docs', 'screenshots', ...p); mkdirSync(d, { recursive: true }); return d; };
export const consoleProblems = (logs) => [...logs.console.filter((c) => !isAllowed(c.text)).map((c) => `${c.type}: ${c.text}`), ...logs.pageerrors.map((e) => 'pageerror: ' + e)];
export const allowedSeen = new Map();
export function noteAllowed(logs) { for (const c of logs.console) { const a = CONSOLE_ALLOW.find((a) => a.re.test(c.text)); if (a) allowedSeen.set(a.re.source, (allowedSeen.get(a.re.source) || 0) + 1); } }
export const NO_WEBGL_INIT = `(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/i.test(t)) return null; return o.call(this, t, ...a); }; })();`;
/** Next date (YYYY-MM-DD, local) with the given weekday (0=Sun) at least 3 days ahead. */
export const nextWeekday = (wd, minAhead = 3) => { const d = new Date(); d.setDate(d.getDate() + minAhead); while (d.getDay() !== wd) d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); };
export const ctx = { base: '', dist: '', env: {} };
