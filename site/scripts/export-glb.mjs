// OWNER: 3D & Animation. Exports the three procedural signature dishes as binary glTF (.glb) from the real scene.
// usage: node scripts/export-glb.mjs   -> src/assets-src/models/{ribeye,scallops,apple-tart}.glb
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const out = resolve(root, 'src/assets-src/models'); mkdirSync(out, { recursive: true });
const names = ['ribeye', 'scallops', 'apple-tart'];
const server = await createServer({ root, server: { port: 0, host: '127.0.0.1' }, logLevel: 'warn', appType: 'mpa' });
await server.listen();
const port = server.httpServer.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const rows = [];
try {
  await page.goto(`http://127.0.0.1:${port}/capture.html?tier=medium`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__captureReady || window.__captureError, null, { timeout: 180000 });
  for (let i = 0; i < 3; i++) {
    const b64 = await page.evaluate((i) => window.__exportGlb(i), i);
    const file = resolve(out, `${names[i]}.glb`); writeFileSync(file, Buffer.from(b64, 'base64'));
    rows.push({ model: `${names[i]}.glb`, kb: Math.round(statSync(file).size / 1024) });
  }
} finally { await browser.close(); await server.close(); }
console.table(rows);
