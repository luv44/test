// Shared helpers for browser tests: static server, SDK mock, chromium launcher, console capture.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const playwright = (() => { try { return require('playwright'); } catch { return require(path.join(process.env.NODE_PATH ?? '/usr/local/lib/node_modules_global', 'playwright')); } })();

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm' };
export function serve(dir) {
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
            const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end('nf'); return; }
            res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
        }).listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
    });
}

/** Mock of the YouTube Playables SDK recording call order; installed before page scripts via route on the SDK URL. */
export const SDK_MOCK = `(function(){
  var calls = (window.__sdkCalls = []), store = {data: window.__preset || ''}, audioCb=null, pauseCb=null, resumeCb=null, audio = true;
  window.__sdk = { pause:function(){pauseCb&&pauseCb();}, resume:function(){resumeCb&&resumeCb();}, setAudio:function(v){audio=v;audioCb&&audioCb(v);}, store:store };
  window.ytgame = { IN_PLAYABLES_ENV:true, SDK_VERSION:'mock', engagement:{ sendScore:function(o){calls.push('sendScore:'+o.value);return Promise.resolve();} },
    game:{ firstFrameReady:function(){calls.push('firstFrameReady');}, gameReady:function(){calls.push('gameReady');},
      saveData:function(d){calls.push('saveData');store.data=d;return Promise.resolve();}, loadData:function(){calls.push('loadData');var d=window.__loadDelay||0;return new Promise(function(r){setTimeout(function(){calls.push('loadData:resolved');r(store.data);},d);});} },
    system:{ isAudioEnabled:function(){return audio;}, onAudioEnabledChange:function(cb){audioCb=cb;return function(){};}, onPause:function(cb){pauseCb=cb;return function(){};}, onResume:function(cb){resumeCb=cb;return function(){};} } };
})();`;

export async function launch({ target = 'web', viewport = { width: 1280, height: 720 }, mobile = false, extra = {}, init = null } = {}) {
    const root = path.resolve(import.meta.dirname, '../../dist', target);
    const { srv, url } = await serve(root);
    const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const context = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile, ...extra });
    if (init) await context.addInitScript(init);
    if (target === 'youtube') await context.route(/youtube\.com\/game_api\/v1/, (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_MOCK }));
    const page = await context.newPage();
    const errors = [], requests = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('request', (r) => requests.push(r.url()));
    const close = async () => { await context.close(); await browser.close(); srv.close(); };
    return { page, url, errors, requests, close, context };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const state = (page) => page.evaluate(() => window.__cm.state);
