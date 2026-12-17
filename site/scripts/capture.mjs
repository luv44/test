// OWNER: 3D & Animation. Renders poster shots from the REAL three.js scene (headless Chromium + SwiftShader).
// usage: node scripts/capture.mjs [shot ...]
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { process.env.NODE_PATH = '/opt/node-tools/node_modules'; ({ chromium } = createRequire('/opt/node-tools/node_modules/').call ? require('/opt/node-tools/node_modules/playwright') : require('playwright')); }

const SHOTS = {
  hero: [1600, 1000], 'hero-m': [1200, 1800], ribeye: [1600, 1000], scallops: [1600, 1000], tart: [1600, 1000],
  dining: [1600, 1000], bar: [1600, 1000], table: [1600, 1000], hearth: [1600, 1000],
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
const tier = process.env.TIER || 'high';
const out = resolve(root, 'src/assets-src/captures'); mkdirSync(out, { recursive: true });

const server = await createServer({ root, server: { port: 0, host: '127.0.0.1' }, logLevel: 'warn', appType: 'mpa' });
await server.listen();
const port = server.httpServer.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const rows = [];
try {
  await page.goto(`http://127.0.0.1:${port}/capture.html?tier=${tier}&debug`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__captureReady || window.__captureError, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.__captureError);
  if (err) throw new Error('capture page: ' + err);
  for (const name of want) {
    const [w, h] = SHOTS[name];
    await page.setViewportSize({ width: w, height: h });
    const res = await page.evaluate(([n, w, h]) => window.__capture(n, w, h), [name, w, h]);
    const buf = Buffer.from(res.data.split(',')[1], 'base64');
    const file = resolve(out, `${name}.png`); writeFileSync(file, buf);
    rows.push({ name, size: `${w}x${h}`, kb: Math.round(statSync(file).size / 1024), calls: res.calls, tris: res.tris });
  }
} finally { await browser.close(); await server.close(); }
console.table(rows);
