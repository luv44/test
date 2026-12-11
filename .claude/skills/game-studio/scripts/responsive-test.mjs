#!/usr/bin/env node
// Responsiveness + input + performance test of a built game in a real (headless) browser.
// Usage: responsive-test.mjs <game> [--target web|youtube] [--min-fps 15]
// Headless Chromium uses software rendering, so FPS is a floor, not a device benchmark.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { resolveGame, loadPlaywright } from './lib/game.mjs';

const args = process.argv.slice(2);
const game = resolveGame(args.find((a) => !a.startsWith('--') && !['web', 'youtube'].includes(a) && isNaN(a)));
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const target = opt('--target', 'web');
const minFps = Number(opt('--min-fps', 15));
const pw = await loadPlaywright();
if (!pw) { console.log('SKIP: playwright not resolvable (set NODE_PATH to a global install)'); process.exit(process.env.REQUIRE_BROWSER_TEST ? 1 : 0); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const root = path.join(game, 'dist', target);
const server = http.createServer((q, r) => {
    let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const MOCK = `window.ytgame={SDK_VERSION:'mock',IN_PLAYABLES_ENV:true,game:{firstFrameReady(){},gameReady(){},loadData:()=>Promise.resolve(''),saveData:()=>Promise.resolve()},engagement:{sendScore(){}},health:{logError(){},logWarning(){}},system:{onPause(){},onResume(){},isAudioEnabled:()=>true,onAudioEnabledChange:()=>()=>{},getLanguage:()=>Promise.resolve('en')}};`;
const VIEWPORTS = [
    { name: 'phone-portrait 390x844', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { name: 'phone-landscape 844x390', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
    { name: 'tablet 820x1180', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
    { name: 'desktop 1280x720', viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false }
];
let failed = 0;
const report = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failed++; };

const browser = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--no-sandbox'] });
for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: vp.viewport, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
    await ctx.route('**/*', (route) => {
        const u = route.request().url();
        if (u.startsWith('http://127.0.0.1')) return route.continue();
        if (u.includes('youtube.com/game_api/v1') && target === 'youtube') return route.fulfill({ contentType: 'text/javascript', body: MOCK });
        return route.abort();
    });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`http://127.0.0.1:${server.address().port}/?debug`);
    await page.waitForSelector('canvas', { timeout: 20000 });
    await page.waitForTimeout(1500);

    const m = await page.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect();
        return { w: r.width, h: r.height, l: r.left, t: r.top, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight };
    });
    report(m.w <= m.vw + 1 && m.h <= m.vh + 1 && m.l >= -1 && m.t >= -1, `${vp.name}: canvas ${Math.round(m.w)}x${Math.round(m.h)} fits viewport`);
    report(Math.max(m.w / m.vw, m.h / m.vh) > 0.6, `${vp.name}: canvas uses most of the screen (${Math.round(Math.max(m.w / m.vw, m.h / m.vh) * 100)}%)`);
    report(m.sw <= m.vw + 1 && m.sh <= m.vh + 1, `${vp.name}: no page scrollbars`);

    const px = () => page.evaluate(() => window.__studio?.player?.x ?? null);
    const x0 = await px();
    // Input: keyboard (desktop) or touch drag + tap (mobile).
    if (vp.hasTouch) {
        const cx = m.l + m.w / 2, cy = m.t + m.h * 0.7;
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + i * 12, y: cy, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
        await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight'); await page.keyboard.press('Space');
    }
    await page.waitForTimeout(100);
    const x1 = await px();
    if (x0 === null) console.log(`NOTE  ${vp.name}: no window.__studio debug hook; input only checked for errors`);
    else report(x1 > x0 + 5, `${vp.name}: ${vp.hasTouch ? 'touch drag' : 'keyboard'} moves the player (x ${x0.toFixed(0)} -> ${x1.toFixed(0)})`);
    // Performance: count animation frames for 2 s.
    const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(n / 2); })(); }));
    report(fps >= minFps, `${vp.name}: ${fps.toFixed(0)} fps (floor ${minFps}, software rendering)`);
    report(errors.length === 0, `${vp.name}: no console errors${errors.length ? ' -> ' + errors.slice(0, 2).join(' | ') : ''}`);
    await ctx.close();
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
