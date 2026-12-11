// Browser test suite (Playwright + headless Chromium, software GL). Each test returns when it passes and throws when it fails.
import fs from 'node:fs';
import path from 'node:path';
import { launch, sleep, state } from './lib.mjs';
import { KeyboardBot, playMission1 } from './keyboard-bot.mjs';

export const SHOTS = path.resolve(import.meta.dirname, '../../screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const startLevel = async (page) => { await page.click('#btn-play'); await page.click('#btn-start'); await page.waitForFunction(() => window.__cm?.state?.screen === 'play', null, { timeout: 30000 }); };
const hasLib = (reqs, re) => reqs.some((u) => re.test(u));

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
export const TESTS = {
    async 'YouTube build static checks: no wasm/eval/workers, file names, sizes, no ads/payments'() {
        const dir = path.resolve(import.meta.dirname, '../../dist/youtube'), files = walk(dir), info = { files: files.length, totalKiB: 0, largestKiB: 0, over512KiB: [] };
        ok(files.length < 8000, 'too many files');
        for (const f of files) {
            const rel = path.relative(dir, f), sz = fs.statSync(f).size; info.totalKiB += sz / 1024; info.largestKiB = Math.max(info.largestKiB, Math.round(sz / 1024));
            ok(/^[A-Za-z0-9_.\/-]+$/.test(rel), 'illegal file name: ' + rel); ok(sz < 30 * 1048576, 'file over 30 MiB: ' + rel);
            if (sz > 512 * 1024) info.over512KiB.push(`${rel} ${(sz / 1048576).toFixed(1)} MiB`);
            if (/\.(js|html)$/.test(f)) {
                const txt = fs.readFileSync(f, 'utf8');
                ok(!/WebAssembly/.test(txt), 'WebAssembly referenced in ' + rel); ok(!/[^a-zA-Z_.]eval\(|new Function\(/.test(txt), 'eval/new Function in ' + rel); ok(!/new Worker\(/.test(txt), 'Worker in ' + rel);
                ok(!/adsbygoogle|doubleclick|googlesyndication|stripe|paypal|navigator\.language/i.test(txt), 'ads/payments/navigator.language reference in ' + rel);
            }
        }
        const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
        ok(html.indexOf('youtube.com/game_api/v1') > 0 && html.indexOf('game_api') < html.indexOf('type="module"'), 'SDK must be the first script');
        ok(!/https?:\/\/(?!www\.youtube\.com\/game_api)/.test(html.replace(/xmlns="[^"]*"/g, '')), 'external URL in index.html');
        info.totalKiB = Math.round(info.totalKiB); return info;
    },
    async 'menu loads without 3D engine or Jolt (web)'() {
        const t = await launch({ target: 'web' });
        try {
            await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-play');
            ok(!hasLib(t.requests, /jolt|three/), 'menu pulled in jolt/three: ' + t.requests.join(', '));
            ok(await t.page.evaluate(() => !document.getElementById('splash')), 'splash not removed');
            ok(t.requests.every((u) => u.startsWith(t.url)), 'external request in web build: ' + t.requests.filter((u) => !u.startsWith(t.url)));
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
            ok((await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), 'horizontal scroll on menu');
            await t.page.screenshot({ path: path.join(SHOTS, 'menu-desktop.png') });
        } finally { await t.close(); }
    },
    async 'YouTube build: SDK lifecycle order, cloud save, audio and pause hooks'() {
        const t = await launch({ target: 'youtube' });
        try {
            await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-play');
            const calls = await t.page.evaluate(() => window.__sdkCalls.slice());
            const i = (n) => calls.indexOf(n);
            ok(i('firstFrameReady') >= 0 && i('gameReady') > i('firstFrameReady'), 'firstFrameReady must precede gameReady: ' + calls);
            ok(i('loadData') >= 0 && i('loadData') < (i('saveData') < 0 ? 1e9 : i('saveData')), 'loadData must precede saveData: ' + calls);
            ok(!hasLib(t.requests, /jolt|three/), 'engine loaded before level start');
            await startLevel(t.page);
            ok(hasLib(t.requests, /jolt-physics/) && !hasLib(t.requests, /wasm/i), 'youtube build must load the asm Jolt chunk only: ' + t.requests.filter((u) => /jolt|wasm/.test(u)));
            const wasm = await t.page.evaluate(() => typeof WebAssembly === 'undefined' ? 'none' : 'present');
            // pause/resume through the SDK
            await t.page.evaluate(() => window.__sdk.pause()); ok((await state(t.page)).paused === true, 'SDK onPause did not pause');
            await t.page.evaluate(() => window.__sdk.resume()); ok((await state(t.page)).paused === false, 'SDK onResume did not resume');
            // audio setting callback must not throw
            await t.page.evaluate(() => window.__sdk.setAudio(false)); await t.page.evaluate(() => window.__sdk.setAudio(true));
            ok(!t.requests.some((u) => !u.startsWith(t.url) && !/youtube\.com\/game_api/.test(u)), 'unexpected external request: ' + t.requests.filter((u) => !u.startsWith(t.url)));
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
            return { wasmApiPresentInBrowser: wasm };
        } finally { await t.close(); }
    },
    async 'YouTube build: slow cloud load never overwrites the cloud save (late merge)'() {
        const cloud = JSON.stringify({ v: 1, money: 5000, owned: ['excavator', 'dumptruck', 'loader'], progress: { 1: { stars: 3, best: 150, done: true } } });
        const t = await launch({ target: 'youtube', init: `window.__loadDelay = 4500; window.__preset = ${JSON.stringify(cloud)};` });
        try {
            await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-settings');
            ok((await t.page.evaluate(() => window.__cm.save.money)) === 0, 'should start from defaults while load is pending');
            await t.page.click('#btn-settings'); await t.page.selectOption('select', 'low'); await sleep(900);   // triggers a save attempt
            let calls = await t.page.evaluate(() => window.__sdkCalls.slice());
            ok(!calls.includes('saveData'), 'saveData called before loadData resolved: ' + calls);
            await t.page.waitForFunction(() => window.__sdkCalls.includes('loadData:resolved'), null, { timeout: 8000 }); await sleep(900);
            const s = await t.page.evaluate(() => window.__cm.save);
            ok(s.money === 5000 && s.progress[1]?.stars === 3 && s.owned.includes('loader'), 'late cloud save not merged: ' + JSON.stringify(s));
            const stored = await t.page.evaluate(() => JSON.parse(window.__sdk.store.data)); ok(stored.money === 5000, 'merged save not written back: ' + JSON.stringify(stored));
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
        } finally { await t.close(); }
    },
    async 'level starts; pause with Esc, resume, restart'() {
        const t = await launch({ target: 'web' });
        try {
            await t.page.goto(t.url + '?test=1'); await startLevel(t.page); await sleep(1500);
            ok(hasLib(t.requests, /wasm-compat/), 'web build must use wasm-compat Jolt');
            await t.page.keyboard.press('Escape'); await t.page.waitForSelector('#btn-resume');
            ok((await state(t.page)).paused, 'Esc did not pause');
            const t0 = (await state(t.page)).time; await sleep(700); ok((await state(t.page)).time === t0, 'sim advanced while paused');
            await t.page.click('#btn-resume'); await sleep(800); ok((await state(t.page)).time > t0, 'sim did not resume');
            await t.page.click('#btn-pause'); await t.page.click('#btn-restart'); await t.page.waitForFunction(() => window.__cm.state.screen === 'play' && window.__cm.state.time < 2);
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
        } finally { await t.close(); }
    },
    async 'menu screens: contracts (25, numbered 1-25), garage, settings'() {
        const t = await launch({ target: 'web' });
        try {
            await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-levels');
            await t.page.click('#btn-levels'); await t.page.waitForSelector('#lvl-1');
            ok(await t.page.$eval('#lvl-1', (e) => !e.disabled), 'level 1 should be playable');
            const { LEVELS: ALL } = await import('../../src/sim/levels.js');
            ok(ALL.length === 25 && ALL.every((l, i) => l.id === i + 1), 'levels must be numbered 1..25 in order');
            for (const l of ALL) ok(await t.page.$eval(`#lvl-${l.id}`, (e, first) => (first ? !e.disabled : true) && !/development/i.test(e.textContent), l.id === 1), `level ${l.id} card wrong`);
            ok((await t.page.$$('.lvl')).length === 25, 'level select must list exactly 25 contracts');
            ok(!(await t.page.content()).includes('In development'), 'no "In development" label anywhere');
            await t.page.screenshot({ path: path.join(SHOTS, 'contracts.png') });
            await t.page.getByText('Menu', { exact: true }).click(); await t.page.click('#btn-garage'); await t.page.waitForSelector('#veh-excavator');
            ok(await t.page.$eval('#buy-crane', (e) => e.disabled), 'cannot afford crane at $0');
            await t.page.screenshot({ path: path.join(SHOTS, 'garage.png') });
            await t.page.getByText('Menu', { exact: true }).click(); await t.page.click('#btn-settings'); await t.page.waitForSelector('select');
            await t.page.screenshot({ path: path.join(SHOTS, 'settings.png') });
            await t.page.keyboard.press('Escape'); await sleep(200);
            ok(await t.page.$('.modal') === null, 'Esc should close the settings dialog');
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
        } finally { await t.close(); }
    },
    async 'touch controls drive and operate the machines (phone)'() {
        const t = await launch({ target: 'web', viewport: { width: 844, height: 390 }, mobile: true });
        try {
            await t.page.goto(t.url + '?test=1&manual=1'); await startLevel(t.page);
            await t.page.waitForSelector('#touch .stick');
            const step = (n) => t.page.evaluate((k) => window.__cm.step(k), n);
            const m = async () => (await state(t.page)).machines;
            const stick = await (await t.page.$('[data-stick="L"]')).boundingBox(), cx = stick.x + stick.width / 2, cy = stick.y + stick.height / 2;
            const x0 = (await m()).excavator.x;
            await t.page.mouse.move(cx, cy); await t.page.mouse.down(); await t.page.mouse.move(cx, cy - 50); await step(120); await t.page.mouse.up();
            const x1 = (await m()).excavator.x; ok(x1 > x0 + 1.5, `left stick up should drive forward (${x0} -> ${x1})`);
            const hold = async (sel, n) => { const b = await (await t.page.$(sel)).boundingBox(); await t.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await t.page.mouse.down(); await step(n); await t.page.mouse.up(); };
            const a0 = (await m()).excavator.armA; await hold('[data-hold="armOut"]', 40); ok((await m()).excavator.armA > a0 + 0.2, 'ARM OUT button did not extend the arm');
            const b0 = (await m()).excavator.bucketA; await hold('[data-hold="dump"]', 40); ok((await m()).excavator.bucketA > b0 + 0.2, 'DUMP button did not rotate the bucket');
            const r = await (await t.page.$('[data-stick="R"]')).boundingBox(), rx = r.x + r.width / 2, ry = r.y + r.height / 2, sw0 = (await m()).excavator.swing;
            await t.page.mouse.move(rx, ry); await t.page.mouse.down(); await t.page.mouse.move(rx - 45, ry); await step(40); await t.page.mouse.up();
            ok((await m()).excavator.swing > sw0 + 0.2, 'right stick left should swing left');
            await t.page.click('#veh-btn-dumptruck'); ok((await state(t.page)).active === 'dumptruck', 'vehicle button did not switch');
            await t.page.waitForSelector('[data-hold="bedUp"]'); const tl0 = (await m()).dumptruck.tilt; await hold('[data-hold="bedUp"]', 30); ok((await m()).dumptruck.tilt > tl0, 'bed up did not tilt');
            await t.page.screenshot({ path: path.join(SHOTS, 'touch-landscape.png') });
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
        } finally { await t.close(); }
    },
    async 'responsive: no overflow and HUD visible across screen sizes'() {
        const sizes = { 'phone-portrait': [390, 844, true], 'phone-landscape': [844, 390, true], tablet: [820, 1180, true], desktop: [1440, 900, false], ultrawide: [2560, 1080, false] };
        const out = {};
        for (const [name, [w, h, mobile]] of Object.entries(sizes)) {
            const t = await launch({ target: 'web', viewport: { width: w, height: h }, mobile });
            try {
                await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-play');
                ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1), `${name}: menu overflows`);
                await t.page.screenshot({ path: path.join(SHOTS, `menu-${name}.png`) });
                await startLevel(t.page); await sleep(2500);
                const box = await t.page.$eval('canvas#game', (c) => { const r = c.getBoundingClientRect(); return [r.width, r.height]; });
                ok(Math.abs(box[0] - w) < 2 && Math.abs(box[1] - h) < 2, `${name}: canvas ${box} != viewport ${w}x${h}`);
                for (const sel of ['#btn-pause', '#hud-obj', '#hud-vehicles']) ok(await t.page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }), `${name}: ${sel} outside the screen`);
                ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: HUD overflows`);
                await t.page.screenshot({ path: path.join(SHOTS, `play-${name}.png`) });
                out[name] = { fps: (await state(t.page)).fps };
                ok(t.errors.length === 0, `${name}: console errors: ` + t.errors.join('|'));
            } finally { await t.close(); }
        }
        return out;
    },
    async 'resize keeps game state (rotate phone mid-mission)'() {
        const t = await launch({ target: 'web', viewport: { width: 390, height: 844 }, mobile: true });
        try {
            await t.page.goto(t.url + '?test=1&manual=1'); await startLevel(t.page);
            await t.page.evaluate(() => window.__cm.step(120)); const before = (await state(t.page)).time;
            await t.page.setViewportSize({ width: 844, height: 390 }); await sleep(600);
            const s = await state(t.page); ok(s.screen === 'play' && s.time >= before, 'state lost after resize');
            ok(await t.page.$('#touch .stick') !== null, 'touch controls missing after resize');
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
        } finally { await t.close(); }
    },
    async 'GAMEPLAY GATE: Mission 1 completed with real keyboard input (excavator + dump truck)'() {
        const t = await launch({ target: 'web' });
        try {
            await t.page.goto(t.url + '?test=1&manual=1'); await t.page.waitForSelector('#btn-play'); await startLevel(t.page); await sleep(1500);
            const bot = new KeyboardBot(t.page, { log: process.env.BOT_DEBUG ? console.log : () => {} });
            const r = await playMission1(bot);
            ok(r.state === 'won', `mission not won: ${r.state} (time ${r.s.time.toFixed(0)}s, delivered ${r.s.stats.delivered.toFixed(2)} m3)`);
            ok(r.s.stats.delivered >= 10 && r.s.time < 600 && r.s.mission.cost < 2500, 'win conditions inconsistent');
            await t.page.waitForSelector('#btn-retry'); await t.page.screenshot({ path: path.join(SHOTS, 'mission-complete.png') });
            const save = await t.page.evaluate(() => window.__cm.save);
            ok(save.progress[1]?.done && save.progress[1].stars >= 1 && save.money > 1800, 'progress/money not saved: ' + JSON.stringify(save.progress));
            ok(save.tutorialDone === true, 'tutorial completion not saved');
            const tut = (await state(t.page)).tutorial; ok(tut === -1 || tut === 6, 'tutorial did not reach its final step: ' + tut);
            ok(t.errors.length === 0, 'console errors: ' + t.errors.join('|'));
            return { simSeconds: +r.s.time.toFixed(1), delivered: +r.s.stats.delivered.toFixed(2), trips: r.trips, stars: save.progress[1].stars, money: save.money, spills: r.s.stats.spills, collisions: r.s.stats.collisions };
        } finally { await t.close(); }
    },
    async 'saved progress persists across reloads (web localStorage)'() {
        const t = await launch({ target: 'web' });
        try {
            await t.page.goto(t.url + '?test=1');
            await t.page.evaluate(() => localStorage.setItem('construction-master-save-v1', JSON.stringify({ v: 1, money: 777, owned: ['excavator', 'dumptruck'], progress: { 1: { stars: 2, best: 200, done: true } } })));
            await t.page.reload(); await t.page.waitForSelector('#btn-play');
            const s = await t.page.evaluate(() => window.__cm.save); ok(s.money === 777 && s.progress[1].stars === 2, 'save not restored');
            await t.page.evaluate(() => localStorage.setItem('construction-master-save-v1', '{garbage'));
            await t.page.reload(); await t.page.waitForSelector('#btn-play'); ok((await t.page.evaluate(() => window.__cm.save.money)) === 0, 'corrupt save should fall back to defaults');
            ok(t.errors.every((e) => !/pageerror/.test(e)), 'page errors on corrupt save: ' + t.errors);
        } finally { await t.close(); }
    },
    async 'every ready level launches on both builds: no console errors, rendered canvas, region screenshots'() {
        const { LEVELS } = await import('../../src/sim/levels.js'), READY_IDS = LEVELS.map((l) => l.id);
        const REGION_SHOT = new Set([1, 5, 8, 13, 17, 22]);
        const summary = {};
        for (const target of ['web', 'youtube']) {
            const t = await launch({ target, viewport: { width: 960, height: 540 }, extra: target === 'web' ? {} : {} });
            try {
                await t.page.goto(t.url + '?test=1'); await t.page.waitForSelector('#btn-play');
                const ids = target === 'web' ? READY_IDS : [1, 5, 13, 17, 22].filter((i) => READY_IDS.includes(i));
                for (const id of ids) {
                    await t.page.evaluate((i) => window.__cm.start(i), id);
                    await t.page.waitForFunction((i) => window.__cm.state.screen === 'play' && window.__cm.state.level === i, id, { timeout: 30000 });
                    await sleep(1500);
                    const buf = await t.page.screenshot();
                    ok(buf.length > 12000, `level ${id} (${target}): canvas looks blank (${buf.length} bytes)`);
                    if (target === 'web' && REGION_SHOT.has(id)) fs.writeFileSync(path.join(SHOTS, `region-level-${id}.png`), buf);
                    const st = await state(t.page); ok(Object.keys(st.machines).length >= 1, `level ${id}: no machines`);
                }
                if (target === 'web') { await t.page.evaluate(() => window.__cm.start(0)); await t.page.waitForFunction(() => window.__cm.state.screen === 'play', null, { timeout: 30000 }); await sleep(1500); const sb = await t.page.screenshot(); ok(sb.length > 12000, 'sandbox canvas looks blank'); fs.writeFileSync(path.join(SHOTS, 'sandbox.png'), sb); }
                ok(t.errors.length === 0, `console errors on ${target}: ` + t.errors.slice(0, 3).join(' | '));
                if (target === 'web') ok(hasLib(t.requests, /recast/i), 'web build should load the Recast navmesh library');
                if (target === 'youtube') ok(!hasLib(t.requests, /recast|\.wasm/i), 'YouTube build must not load Recast/WASM');
                summary[target] = ids.length;
            } finally { await t.close(); }
        }
        return summary;
    }
};
