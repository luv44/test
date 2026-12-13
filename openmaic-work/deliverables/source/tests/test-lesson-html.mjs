// Playwright test for the offline interactive lesson.html  —  node tests/test-lesson-html.mjs [path/to/lesson.html] [screenshotDir]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

const file = path.resolve(process.argv[2] || 'dist/lesson.html');
const shots = path.resolve(process.argv[3] || 'dist/test-shots'); fs.mkdirSync(shots, { recursive: true });
const results = []; const rec = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : '')); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const browser = await chromium.launch();
async function open(viewport) {
  const ctx = await browser.newContext({ viewport, offline: true, deviceScaleFactor: 1 });
  const external = []; await ctx.route('**/*', (r) => { const u = r.request().url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) { external.push(u); r.abort(); } else r.continue(); });
  const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', (e) => errors.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await pg.goto('file://' + file); await pg.waitForFunction(() => window.__player && document.querySelector('#stage svg'), null, { timeout: 15000 }); await pg.waitForTimeout(500);
  return { ctx, pg, errors, external };
}

/* ---------- desktop ---------- */
{
  const { ctx, pg, errors, external } = await open({ width: 1400, height: 900 });
  rec('loads fully offline (network blocked)', true);
  rec('no external network requests', external.length === 0, external.join(','));
  rec('no console / page errors', errors.length === 0, errors.join(' | '));
  const fontsOk = await pg.evaluate(async () => { await document.fonts.ready; return ['700 24px LessonSans', '400 24px LessonSans'].every((f) => document.fonts.check(f, 'गाड़ी की स्पीड')); });
  rec('embedded Devanagari font loaded', fontsOk);
  rec('landscape layout on desktop', (await pg.evaluate(() => window.__player.layout)) === 'landscape');

  // player controls
  await pg.evaluate(() => { window.__player.t = 10; });
  await pg.click('#playBtn'); await pg.waitForTimeout(1500);
  const t1 = await pg.evaluate(() => window.__player.t); rec('play advances time', t1 > 10.8 && t1 < 12.5, 't=' + t1.toFixed(2));
  await pg.click('#playBtn'); const tp = await pg.evaluate(() => window.__player.t); await pg.waitForTimeout(600);
  const tp2 = await pg.evaluate(() => window.__player.t); rec('pause stops time', near(tp, tp2, 0.001) && !(await pg.evaluate(() => window.__player.playing)));
  await pg.click('[data-speed="2"]'); await pg.evaluate(() => { window.__player.t = 20; }); await pg.click('#playBtn'); await pg.waitForTimeout(1500); const t2 = await pg.evaluate(() => window.__player.t); await pg.click('#playBtn');
  rec('2x speed is ~2x faster', t2 - 20 > 2.3 && t2 - 20 < 3.7, 'advanced ' + (t2 - 20).toFixed(2) + 's in 1.5s');
  await pg.click('#restartBtn'); await pg.waitForTimeout(300); const t3 = await pg.evaluate(() => window.__player.t); rec('restart goes to start and plays', t3 < 1 && (await pg.evaluate(() => window.__player.playing)));
  await pg.click('#playBtn');
  await pg.fill('#seek', '150'); await pg.dispatchEvent('#seek', 'input'); rec('seek slider jumps', near(await pg.evaluate(() => window.__player.t), 150, 0.01));
  await pg.click('.chip-scene >> nth=5'); const ts = await pg.evaluate(() => window.__player.t); rec('scene chip jumps to scene 6', ts > 230 && ts < 232, 't=' + ts.toFixed(1));
  await pg.waitForTimeout(300); await pg.locator('#sec-class').screenshot({ path: shots + '/player-desktop.png' });

  // time slider
  await pg.evaluate(() => { document.getElementById('tSlider').value = 3; document.getElementById('tSlider').dispatchEvent(new Event('input')); });
  const tr = await pg.textContent('#tRead'); rec('time slider t=3 → s=9.00 m, v=6.00 m/s', /9\.00 m/.test(tr) && /6\.00 m\/s/.test(tr), tr.slice(0, 120));
  await pg.evaluate(() => { document.getElementById('tSlider').value = 4; document.getElementById('tSlider').dispatchEvent(new Event('input')); });
  const tr4 = await pg.textContent('#tRead'); rec('time slider t=4 → s=16.00 m, v=8.00 m/s', /16\.00 m/.test(tr4) && /8\.00 m\/s/.test(tr4));
  await pg.click('#tPlay'); await pg.waitForTimeout(700); const tv = +(await pg.inputValue('#tSlider')); rec('car "play" animates the slider', tv > 0 && tv !== 4, 't=' + tv.toFixed(2)); await pg.click('#tPlay');
  await pg.locator('#sec-time').screenshot({ path: shots + '/time-slider.png' });

  // differentiation lab
  await pg.evaluate(() => { document.getElementById('d_t0').value = 3; document.getElementById('d_h').value = 1; document.getElementById('d_h').dispatchEvent(new Event('input')); });
  let dr = await pg.textContent('#dRead'); rec('diff lab: t0=3, h=0.1 → distance 0.61, avg speed 6.1000', /0\.6100/.test(dr) && /6\.1000 m\/s/.test(dr), dr.replace(/\s+/g, ' ').slice(0, 160));
  await pg.evaluate(() => { document.getElementById('d_h').value = 3; document.getElementById('d_h').dispatchEvent(new Event('input')); });
  dr = await pg.textContent('#dRead'); rec('diff lab: h=0.001 → avg speed 6.0010', /6\.0010 m\/s/.test(dr));
  const cells = await pg.$$eval('#dTable tbody tr', (rows) => rows.map((r) => [...r.children].map((c) => c.textContent.trim()))); rec('diff lab table: avg speeds 7, 6.1, 6.01, 6.001 m/s', JSON.stringify(cells.map((r) => r[2])) === JSON.stringify(['7 m/s', '6.1 m/s', '6.01 m/s', '6.001 m/s']), JSON.stringify(cells.map((r) => r[2])));
  await pg.evaluate(() => { document.getElementById('d_h').value = 1; document.getElementById('d_h').dispatchEvent(new Event('input')); });
  await pg.locator('#sec-diff').screenshot({ path: shots + '/diff-lab.png' });

  // integration lab
  const setInt = async (n, T, mode) => pg.evaluate(([n, T, mode]) => { document.getElementById('i_n').value = n; document.getElementById('i_T').value = T; document.querySelector(`input[name=imode][value=${mode}]`).checked = true; document.getElementById('i_n').dispatchEvent(new Event('input')); }, [n, T, mode]);
  await setInt(3, 3, 'L'); let ir = await pg.textContent('#iRead'); rec('integ lab: n=3 left sum = 6.0000 m', /6\.0000 m/.test(ir), ir.replace(/\s+/g, ' ').slice(0, 150));
  await setInt(6, 3, 'L'); ir = await pg.textContent('#iRead'); rec('integ lab: n=6 left sum = 7.5000 m', /7\.5000 m/.test(ir));
  await setInt(12, 3, 'L'); ir = await pg.textContent('#iRead'); rec('integ lab: n=12 left sum = 8.2500 m', /8\.2500 m/.test(ir));
  await setInt(150, 3, 'L'); ir = await pg.textContent('#iRead'); rec('integ lab: n=150 left sum = 8.9400 m, exact 9.00', /8\.9400 m/.test(ir) && /9\.00 m/.test(ir));
  await setInt(10, 3, 'M'); ir = await pg.textContent('#iRead'); rec('integ lab: midpoint sum is exactly 9.0000 (linear v)', /9\.0000 m/.test(ir));
  await setInt(6, 3, 'L'); await pg.locator('#sec-integ').screenshot({ path: shots + '/integ-lab.png' });

  // quiz
  const qn = await pg.locator('.q').count(); rec('quiz has 5 MCQs', qn === 5, 'count=' + qn);
  const answers = await pg.evaluate(() => window.LessonData.quiz.map((q) => q.a));
  for (let i = 0; i < 5; i++) { await pg.locator(`#q${i} .opt`).nth(answers[i]).click(); }
  rec('quiz: all-correct → score 5 / 5', /5 \/ 5/.test(await pg.textContent('#quizScore')));
  rec('quiz: step-by-step solutions shown (≥3 steps each)', await pg.evaluate(() => [...document.querySelectorAll('.q .sol')].every((s) => !s.hidden && s.querySelectorAll('.step').length >= 3)));
  await pg.locator('#quizBox').screenshot({ path: shots + '/quiz-all-correct.png' });
  await pg.click('text=क्विज़ दोबारा शुरू करें'); await pg.locator('#q0 .opt').nth((answers[0] + 1) % 4).click();
  rec('quiz: wrong answer marked wrong & correct revealed', await pg.evaluate(() => document.querySelectorAll('#q0 .opt.wrong').length === 1 && document.querySelectorAll('#q0 .opt.right').length === 1));
  await ctx.close();
}

/* ---------- mobile ---------- */
for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
  const { ctx, pg, errors, external } = await open(vp);
  rec(`${name}: no errors / no external requests`, errors.length === 0 && external.length === 0, errors.join('|'));
  rec(`${name}: vertical classroom layout chosen`, (await pg.evaluate(() => window.__player.layout)) === 'vertical');
  const ov = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); rec(`${name}: no horizontal overflow`, ov <= 1, 'overflow=' + ov);
  await pg.evaluate(() => { window.__player.t = 150; }); await pg.waitForTimeout(400);
  await pg.screenshot({ path: shots + `/${name}-player.png` });
  for (const id of ['#sec-time', '#sec-diff', '#sec-integ', '#sec-quiz']) { await pg.locator(id).scrollIntoViewIfNeeded(); }
  await pg.locator('#sec-diff').screenshot({ path: shots + `/${name}-diff.png` });
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok); fs.writeFileSync(path.join(shots, 'lesson-html-test-results.json'), JSON.stringify({ file, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} passed`); process.exit(failed.length ? 1 : 0);
