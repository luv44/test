// node cap_render.mjs  ->  caps/c_0000.png ... (transparent 1080x1920 caption layer, one per video frame)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.dirname(new URL(import.meta.url).pathname); const FRAMES = +(process.argv[2] || 880);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(8431);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('pageerror', e => console.log('[err]', e.message));
await pg.goto('http://localhost:8431/cap.html'); await pg.waitForFunction('window.ready === true', null, { timeout: 120000 });
fs.mkdirSync(path.join(root, 'caps'), { recursive: true });
for (let f = 0; f < FRAMES; f++) { const url = await pg.evaluate(t => window.renderCap(t), f / 30); fs.writeFileSync(path.join(root, 'caps', `c_${String(f).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64')); }
await b.close(); srv.close(); console.log('caps done', FRAMES);
