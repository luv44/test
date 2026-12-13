// dev helper: node tools-shot.mjs <layout> <t1,t2,...> [outdir]
import { chromium } from 'playwright';
import path from 'node:path';
const [layout = 'landscape', ts = '1', out = '/tmp/claude-0/s/382548157788/scratchpad/shots'] = process.argv.slice(2);
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const W = layout === 'landscape' ? 1920 : 1080, H = layout === 'landscape' ? 1080 : 1920;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: W, height: H } });
const errs = []; pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.goto('file://' + path.resolve(`dist/video-${layout}/index.html`)); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
for (const t of ts.split(',')) { await pg.evaluate((t) => window.__stage.draw(+t), t); await pg.waitForTimeout(60); await pg.screenshot({ path: `${out}/${layout}-${t}.png` }); }
console.log('errors:', errs.slice(0, 8)); await b.close();
