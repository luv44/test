// Records ~30 s of real gameplay (Mission 1, excavator + dump truck, driven by real keyboard events) with Playwright's video recorder.
// The sim is stepped at wall-clock pace (steps = elapsed ms / 16.7) so the video plays at 1x speed. Headless software GL renders at 10-25 fps.
import fs from 'node:fs';
import path from 'node:path';
import { launch, sleep } from './lib.mjs';
import { KeyboardBot, playMission1 } from './keyboard-bot.mjs';

const out = path.resolve(import.meta.dirname, '../../test-results/video'); fs.mkdirSync(out, { recursive: true });
const t = await launch({ target: 'web', viewport: { width: 960, height: 540 }, extra: { recordVideo: { dir: out, size: { width: 960, height: 540 } } } });
try {
    await t.page.goto(t.url + '?test=1&manual=1'); await t.page.waitForSelector('#btn-play');
    await t.page.click('#btn-play'); await t.page.click('#btn-start');
    await t.page.waitForFunction(() => window.__cm?.state?.screen === 'play');
    const bot = new KeyboardBot(t.page); let last = Date.now();
    Object.defineProperty(bot, 'stepsPerPoll', { get() { const now = Date.now(), n = Math.max(1, Math.min(12, Math.round((now - last) / 16.7))); last = now; return n; } });
    const t0 = Date.now();
    const origUntil = bot.until.bind(bot);
    bot.until = async (c, m, e) => { if (Date.now() - t0 > 32000) throw new Error('STOP'); return origUntil(c, m, e); };
    try { await playMission1(bot); } catch (e) { if (e.message !== 'STOP') throw e; }
    await bot.release(); await sleep(500);
    console.log('recorded', ((Date.now() - t0) / 1000).toFixed(1), 's of wall time; errors:', t.errors.length);
} finally { await t.close(); }
for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' KiB');
