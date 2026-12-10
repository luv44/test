// Smoke test for both builds. Web: no SDK, game boots. YouTube: SDK script present; a mock
// ytgame (no network, no paid service) records calls so lifecycle order can be verified.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.log('SKIP: playwright not resolvable (set NODE_PATH to a global install)'); process.exit(process.env.REQUIRE_BROWSER_TEST ? 1 : 0); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const serve = (root) => new Promise((res) => {
    const s = http.createServer((q, r) => {
        let p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
        if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
        if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
        fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
});

const MOCK_SDK = `(() => {
  const calls = (window.__yt = []); const rec = (n) => (...a) => { calls.push(n); return n.endsWith('Data') ? Promise.resolve(n === 'loadData' ? '' : undefined) : undefined; };
  window.ytgame = { SDK_VERSION: 'mock', IN_PLAYABLES_ENV: true,
    game: { firstFrameReady: rec('firstFrameReady'), gameReady: rec('gameReady'), loadData: rec('loadData'), saveData: rec('saveData') },
    engagement: { sendScore: rec('sendScore') },
    health: { logError: rec('logError'), logWarning: rec('logWarning') },
    system: { onPause: rec('onPause'), onResume: rec('onResume'), isAudioEnabled: () => true,
      onAudioEnabledChange: () => () => {}, getLanguage: () => Promise.resolve('en') } };
})();`;

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) fails.push(msg); };

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--no-sandbox'] });
for (const target of ['web', 'youtube']) {
    const root = path.resolve('dist', target);
    if (!fs.existsSync(path.join(root, 'index.html'))) { check(false, `${target}: dist/${target} missing, run build first`); continue; }
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    check(target === 'youtube' ? /game_api\/v1/.test(html) : !/youtube\.com/.test(html), `${target}: index.html ${target === 'youtube' ? 'loads' : 'does not reference'} the YouTube SDK script`);

    const server = await serve(root);
    const page = await browser.newPage();
    const errors = [], external = [], libJs = [];
    page.on('response', async (r) => { if (/\.js(\?|$)/.test(r.url())) { const t = await r.text().catch(() => ''); if (/JoltInterface|NavMeshQuery/.test(t)) libJs.push(r.url().split('/').pop()); } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/*', (route) => {
        const u = route.request().url();
        if (u.startsWith('http://127.0.0.1')) return route.continue();
        if (u.includes('youtube.com/game_api/v1')) { external.push(u); return target === 'youtube' ? route.fulfill({ contentType: 'text/javascript', body: MOCK_SDK }) : route.abort(); }
        external.push(u); return route.abort();
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector('canvas', { timeout: 15000 }).then(() => check(true, `${target}: Phaser canvas created`), () => check(false, `${target}: no canvas`));
    if (target === 'youtube') {
        await page.waitForFunction(() => window.__yt?.includes('gameReady'), null, { timeout: 20000 }).catch(() => {});
        const calls = await page.evaluate(() => window.__yt || []);
        check(calls.includes('firstFrameReady') && calls.includes('gameReady') && calls.indexOf('firstFrameReady') < calls.indexOf('gameReady'), `youtube: firstFrameReady before gameReady (calls: ${calls.join(', ')})`);
        check(calls.includes('loadData'), 'youtube: loadData called');
        check(calls.includes('onPause') && calls.includes('onResume'), 'youtube: pause/resume handlers registered');
    } else {
        await page.waitForTimeout(3000);
        check(external.length === 0, `web: no external requests (${external.join(', ') || 'none'})`);
    }
    check(libJs.length === 0, `${target}: main page does not load optional 3D libs (loaded: ${libJs.join(', ') || 'none'})`);
    check(errors.length === 0, `${target}: no console/page errors${errors.length ? ' -> ' + errors.slice(0, 3).join(' | ') : ''}`);
    // Optional demo page (only present when a game opted in with add-lib.sh --demo)
    if (fs.existsSync(path.join(root, 'demo-physics-nav.html'))) {
        const demo = await browser.newPage(); const derrs = [], dlib = [], dext = [];
        demo.on('pageerror', (e) => derrs.push(e.message));
        demo.on('console', (m) => { if (m.type() === 'error') derrs.push(m.text()); });
        demo.on('response', async (r) => { if (/\.js(\?|$)/.test(r.url())) { const t = await r.text().catch(() => ''); if (/JoltInterface|NavMeshQuery/.test(t)) dlib.push(r.url().split('/').pop()); } });
        await demo.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith('http://127.0.0.1')) return route.continue(); dext.push(u); return route.abort(); });
        await demo.goto(`http://127.0.0.1:${server.address().port}/demo-physics-nav.html`);
        await demo.waitForFunction(() => window.__demo?.done, null, { timeout: 60000 }).catch(() => {});
        const r = await demo.evaluate(() => window.__demo || null);
        check(!!r, `${target}: demo page finished`);
        if (r) {
            check(Math.abs(r.topBoxY - 5.5) < 0.2, `${target}: stack of 6 boxes stands (top y=${r.topBoxY.toFixed(2)}, expected 5.5)`);
            check(r.pathPoints > 2 && r.enemyDistanceToGoal < 1, `${target}: enemy paths around wall (path pts=${r.pathPoints}, dist to goal=${r.enemyDistanceToGoal.toFixed(2)})`);
        }
        check(dlib.length > 0, `${target}: optional libs loaded lazily by demo page (${dlib.join(', ')})`);
        check(dext.length === 0, `${target}: demo page makes no external requests (${dext.join(', ') || 'none'})`);
        check(derrs.length === 0, `${target}: demo page has no console errors${derrs.length ? ' -> ' + derrs.slice(0, 2).join(' | ') : ''}`);
        await demo.close();
    }
    await page.close(); server.close();
}
await browser.close();
process.exit(fails.length ? 1 : 0);
