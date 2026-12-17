import { check, assert, openPage, ready, jump, frames, settleScroll, sectionTop, VIEWS, ctx, nextWeekday, Skip, Warn, record } from '../lib.mjs';
const S = 'interactions';
const O = 'Frontend';
const sleepFrames = (p, n) => frames(p, n);

export default async function run(browser) {
  const base = ctx.base;
  // ---------------------------------------------------------- loader
  {
    const { page, ctx: c, logs } = await openPage(browser, base, '/');
    await check(S, 'loader completes and body.is-loading removed', async () => {
      assert(await ready(page, 30000), 'body.is-loading still present after 30s');
      const l = await page.evaluate(() => { const e = document.getElementById('loader'); if (!e) return 'missing'; const cs = getComputedStyle(e); return { done: e.classList.contains('is-done'), vis: cs.visibility, op: cs.opacity, disp: cs.display, ready: document.documentElement.classList.contains('is-ready') }; });
      assert(l !== 'missing', '#loader missing');
      assert(l.done || l.vis === 'hidden' || l.op === '0' || l.disp === 'none', 'loader still visible after load: ' + JSON.stringify(l));
      assert(l.ready, 'html.is-ready not set');
    }, { owner: O });
    await check(S, 'loader shows real progress (#loader-pct reaches 100 or loader exposes completion)', async () => {
      const t = await page.evaluate(() => document.getElementById('loader-pct')?.textContent);
      assert(t === '100' || t === '100%', `#loader-pct final text is "${t}"`);
    }, { owner: O });
    await check(S, 'page is not scroll-locked after loading', async () => {
      const o = await page.evaluate(() => getComputedStyle(document.documentElement).overflow + '/' + getComputedStyle(document.body).overflow);
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' })); await settleScroll(page, 250);
      assert(await page.evaluate(() => scrollY) > 100, 'cannot scroll (overflow ' + o + ')');
    }, { owner: O });
    await c.close();
  }

  // ---------------------------------------------------------- desktop interactions
  const { page, ctx: c, logs } = await openPage(browser, base, '/');
  await ready(page);

  // dish tabs
  const waitDish = (i) => page.waitForFunction((i) => document.querySelector(`[data-dish-tab="${i}"]`)?.getAttribute('aria-selected') === 'true' && !document.getElementById('dish-' + i).hidden, i, { timeout: 4000 }).catch(() => {});
  const tabState = () => page.evaluate(() => ({ sel: [...document.querySelectorAll('[data-dish-tab]')].map((t) => t.getAttribute('aria-selected')), hid: [...document.querySelectorAll('.dish')].map((d) => d.hidden), idx: document.getElementById('dish-index')?.textContent }));
  const stageTop = await sectionTop(page, '#signature');
  await check(S, 'dish tabs: click selects tab, shows panel, updates counter', async () => {
    assert(stageTop != null, '#signature missing');
    await jump(page, stageTop + 10);
    for (const i of [1, 2, 0]) {
      await page.locator(`[data-dish-tab="${i}"]`).click(); await waitDish(i); await frames(page, 2);
      const s = await tabState();
      assert(s.sel[i] === 'true' && s.sel.filter((x) => x === 'true').length === 1, `tab ${i} not the only selected: ${s.sel}`);
      assert(s.hid.every((h, k) => h === (k !== i)), `panel visibility wrong for ${i}: hidden=${s.hid}`);
      assert(s.idx === '0' + (i + 1), `#dish-index shows "${s.idx}" expected 0${i + 1}`);
    }
  }, { owner: O });
  await check(S, 'dish tabs: ArrowRight/ArrowLeft/Home/End roving focus', async () => {
    await jump(page, stageTop + 10);
    await page.locator('[data-dish-tab="0"]').click(); await page.locator('[data-dish-tab="0"]').focus();
    await page.keyboard.press('ArrowRight'); await waitDish(1);
    let s = await tabState(); assert(s.sel[1] === 'true', 'ArrowRight did not select tab 1: ' + s.sel);
    assert(await page.evaluate(() => document.activeElement?.getAttribute('data-dish-tab')) === '1', 'focus did not move with ArrowRight');
    await page.keyboard.press('End'); await waitDish(2); s = await tabState(); assert(s.sel[2] === 'true', 'End did not select last tab');
    await page.keyboard.press('ArrowRight'); await waitDish(0); s = await tabState(); assert(s.sel[0] === 'true', 'ArrowRight did not wrap to first');
    await page.keyboard.press('ArrowLeft'); await waitDish(2); s = await tabState(); assert(s.sel[2] === 'true', 'ArrowLeft did not wrap to last');
    await page.keyboard.press('Home'); await waitDish(0); s = await tabState(); assert(s.sel[0] === 'true', 'Home did not select first');
    const ti = await page.evaluate(() => [...document.querySelectorAll('[data-dish-tab]')].map((t) => t.tabIndex)); assert(ti.join() === '0,-1,-1', 'roving tabindex wrong: ' + ti);
  }, { owner: O });
  await check(S, 'dish prev/next buttons (wrap-around)', async () => {
    await jump(page, stageTop + 10);
    await page.locator('[data-dish-tab="0"]').click();
    await page.locator('[data-dish-next]').click(); await waitDish(1); assert((await tabState()).sel[1] === 'true', 'next did not go to 1');
    await page.locator('[data-dish-prev]').click(); await waitDish(0); await page.locator('[data-dish-prev]').click(); await waitDish(2); assert((await tabState()).sel[2] === 'true', 'prev from 0 did not wrap to 2');
  }, { owner: O });
  await check(S, 'scroll-driven dish switching (signature section progress 15% / 50% / 85%)', async () => {
    const h = await page.evaluate(() => document.getElementById('signature').offsetHeight - innerHeight);
    const picks = [];
    for (const f of [0.1, 0.5, 0.9]) { await jump(page, stageTop + h * f); await page.waitForFunction((f) => true, f); await page.waitForTimeout(1500); picks.push((await tabState()).sel.indexOf('true')); }
    assert(new Set(picks).size >= 2, `scrolling through #signature never changes the dish (selected: ${picks}); expected scroll to drive 0 -> 1 -> 2`);
    assert(picks[0] === 0 && picks[2] === 2, `expected 0 at start and 2 at end, got ${picks}`);
  }, { owner: O });

  // menu filters
  await jump(page, (await sectionTop(page, '#menu')) + 100);
  const menu = () => page.evaluate(() => { const vis = [...document.querySelectorAll('#menu-list .item')].filter((i) => !i.hidden && getComputedStyle(i).display !== 'none'); return { n: vis.length, cats: [...new Set(vis.map((i) => i.dataset.cat))], tags: vis.map((i) => i.dataset.tags), status: document.getElementById('menu-status')?.textContent.trim(), emptyShown: !document.getElementById('menu-empty').hidden, chk: [...document.querySelectorAll('.chip')].filter((x) => x.getAttribute('aria-checked') === 'true').map((x) => x.dataset.filter) }; });
  const totals = await page.evaluate(() => { const o = {}; document.querySelectorAll('#menu-list .item').forEach((i) => { o[i.dataset.cat] = (o[i.dataset.cat] || 0) + 1; }); return { all: document.querySelectorAll('#menu-list .item').length, o, items: [...document.querySelectorAll('#menu-list .item')].map((i) => i.dataset) }; });
  for (const cat of Object.keys(totals.o)) {
    await check(S, `menu filter "${cat}": count matches data-cat (${totals.o[cat]}), status text, aria-checked`, async () => {
      await page.locator(`.chip[data-filter="${cat}"]`).click(); await frames(page, 4);
      const m = await menu();
      assert(m.n === totals.o[cat], `visible ${m.n}, expected ${totals.o[cat]}`);
      assert(m.cats.length === 1 && m.cats[0] === cat, 'foreign categories visible: ' + m.cats);
      assert(m.chk.length === 1 && m.chk[0] === cat, 'aria-checked wrong: ' + m.chk);
      assert(new RegExp(`\\b${m.n}\\b`).test(m.status || ''), `status text "${m.status}" does not contain count ${m.n}`);
    }, { owner: O });
  }
  await check(S, 'menu filter "all" restores every item', async () => { await page.locator('.chip[data-filter="all"]').click(); await frames(page, 4); const m = await menu(); assert(m.n === totals.all, `visible ${m.n} of ${totals.all}`); assert(new RegExp(`\\b${totals.all}\\b`).test(m.status), 'status: ' + m.status); }, { owner: O });
  await check(S, 'menu GF toggle shows only GF; V toggle only V; both = intersection', async () => {
    const exp = (f) => totals.items.filter((i) => f(i.tags.split(/\s+/))).length;
    await page.locator('#filter-gf').check(); await frames(page, 4); let m = await menu(); assert(m.n === exp((t) => t.includes('gf')), `GF: ${m.n} vs ${exp((t) => t.includes('gf'))}`); assert(m.tags.every((t) => t.split(/\s+/).includes('gf')), 'non-GF visible');
    await page.locator('#filter-gf').uncheck(); await page.locator('#filter-v').check(); await frames(page, 4); m = await menu(); assert(m.n === exp((t) => t.includes('v')), `V: ${m.n}`);
    await page.locator('#filter-gf').check(); await frames(page, 4); m = await menu(); assert(m.n === exp((t) => t.includes('v') && t.includes('gf')), `GF+V: ${m.n} vs ${exp((t) => t.includes('v') && t.includes('gf'))}`);
    await page.locator('#filter-gf').uncheck(); await page.locator('#filter-v').uncheck(); await frames(page, 3);
  }, { owner: O });
  await check(S, 'menu combined category + dietary filter, and empty state', async () => {
    const exp = totals.items.filter((i) => i.cat === 'starters' && i.tags.split(/\s+/).includes('v')).length;
    await page.locator('.chip[data-filter="starters"]').click(); await page.locator('#filter-v').check(); await frames(page, 4); let m = await menu(); assert(m.n === exp, `starters+V: ${m.n} vs ${exp}`);
    // find a combination that yields zero, if any
    const combos = []; for (const cat of Object.keys(totals.o)) for (const f of [['gf'], ['v'], ['gf', 'v']]) if (!totals.items.some((i) => i.cat === cat && f.every((x) => i.tags.split(/\s+/).includes(x)))) combos.push([cat, f]);
    if (!combos.length) { await page.locator('#filter-v').uncheck(); await page.locator('.chip[data-filter="all"]').click(); throw new Warn('no category/dietary combination yields zero items in the data, so the empty state cannot be reached through the UI (Warn). Covered only if JS exposes it.'); }
    const [cat, f] = combos[0]; await page.locator(`.chip[data-filter="${cat}"]`).click(); await page.locator('#filter-gf').setChecked(f.includes('gf')); await page.locator('#filter-v').setChecked(f.includes('v')); await frames(page, 4); m = await menu();
    assert(m.n === 0 && m.emptyShown, `empty state not shown for ${cat}+${f}: n=${m.n}, empty=${m.emptyShown}`);
    await page.locator('#filter-gf').uncheck(); await page.locator('#filter-v').uncheck(); await page.locator('.chip[data-filter="all"]').click();
  }, { owner: O });
  await check(S, 'menu chips: arrow-key navigation within radiogroup', async () => {
    await page.locator('.chip[data-filter="all"]').click(); await page.locator('.chip[data-filter="all"]').focus(); await page.keyboard.press('ArrowRight'); await frames(page, 3);
    const m = await menu(); assert(m.chk[0] === 'starters', `ArrowRight on radio chip did not select next (checked: ${m.chk})`); await page.locator('.chip[data-filter="all"]').click();
  }, { owner: O });

  // gallery lightbox
  await jump(page, (await sectionTop(page, '#gallery')) + 200);
  const lb = () => page.evaluate(() => { const d = document.getElementById('lightbox'); return { open: d.open, modal: d.matches(':modal'), src: document.getElementById('lightbox-img').getAttribute('src'), alt: document.getElementById('lightbox-img').alt, cap: document.getElementById('lightbox-cap').textContent, focus: document.activeElement?.getAttribute('data-gallery') ?? document.activeElement?.className }; });
  const gCount = await page.locator('[data-gallery]').count();
  await check(S, 'gallery lightbox: opens (modal dialog), shows image with alt', async () => {
    assert(gCount >= 6, 'gallery has ' + gCount + ' items');
    await page.locator('[data-gallery="1"]').click(); await frames(page, 4); const s = await lb();
    assert(s.open && s.modal, 'dialog not open as modal: ' + JSON.stringify(s)); assert(s.src && !s.src.includes('undefined'), 'no src'); assert(s.alt.length > 5, 'lightbox image has no alt text');
    assert(await page.evaluate(() => document.getElementById('lightbox-img').naturalWidth) > 0, 'lightbox image failed to load');
  }, { owner: O });
  await check(S, 'gallery lightbox: next/prev buttons, arrow keys, wrap-around', async () => {
    const a = await lb(); await page.locator('[data-lb-next]').click(); await frames(page, 6); const b = await lb(); assert(b.src !== a.src, 'next did not change image');
    await page.locator('[data-lb-prev]').click(); await frames(page, 6); assert((await lb()).src === a.src, 'prev did not return');
    await page.keyboard.press('ArrowRight'); await frames(page, 6); assert((await lb()).src === b.src, 'ArrowRight did not advance');
    await page.keyboard.press('ArrowLeft'); await frames(page, 6); assert((await lb()).src === a.src, 'ArrowLeft did not go back');
    for (let i = 0; i < gCount; i++) await page.keyboard.press('ArrowRight'); await frames(page, 6); assert((await lb()).src === a.src, `after ${gCount} ArrowRight presses image should wrap to the same one`);
  }, { owner: O });
  await check(S, 'gallery lightbox: Tab stays inside dialog (focus trap)', async () => {
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); assert(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || a === document.documentElement || !!a.closest('#lightbox'); }), 'focus escaped the open modal lightbox into page content on Tab #' + (i + 1)); }
  }, { owner: O });
  await check(S, 'gallery lightbox: Escape closes and focus returns to opener', async () => {
    await page.keyboard.press('Escape'); await frames(page, 4); const s = await lb(); assert(!s.open, 'still open after Escape'); assert(String(s.focus) === '1', 'focus did not return to the thumbnail that opened it (focus: ' + s.focus + ')');
  }, { owner: O });
  await check(S, 'gallery lightbox: close button + backdrop click close it', async () => {
    await page.locator('[data-gallery="0"]').click(); await frames(page, 3); await page.locator('[data-lb-close]').click(); await frames(page, 3); assert(!(await lb()).open, 'close button did not close');
    await page.locator('[data-gallery="0"]').click(); await frames(page, 3); await page.mouse.click(5, 5); await frames(page, 3);
    if ((await lb()).open) { await page.keyboard.press('Escape'); throw new Warn('clicking the backdrop does not close the lightbox (nice-to-have)'); }
  }, { owner: O });

  // reservation form
  await jump(page, (await sectionTop(page, '#reserve')) + 50);
  const fill = async (v) => { for (const [k, val] of Object.entries({ date: '', time: '', size: '', name: '', email: '', phone: '', ...v })) { const el = page.locator('#r-' + k); if (k === 'time' || k === 'size') await el.selectOption(val || ''); else await el.fill(val); } };
  const fieldErr = (k) => page.evaluate((k) => { const i = document.getElementById('r-' + k); const f = i.closest('.field'); return { invalid: f.classList.contains('is-invalid'), msg: document.getElementById('r-' + k + '-err').textContent.trim(), aria: i.getAttribute('aria-invalid'), describedby: i.getAttribute('aria-describedby') }; }, k);
  const submit = async () => { await page.locator('#reserve-form button[type=submit]').click(); await frames(page, 4); };
  const good = { date: nextWeekday(3), time: '7:00 PM', size: '2', name: 'Test Guest', email: 'guest@example.com', phone: '(212) 555-0147' };
  await check(S, 'reservation: empty submit flags every required field with message + aria-invalid', async () => {
    await fill({}); await submit();
    for (const k of ['date', 'time', 'size', 'name', 'email']) { const e = await fieldErr(k); assert(e.invalid && e.msg, `${k}: not flagged (is-invalid=${e.invalid}, msg="${e.msg}")`); assert(e.aria === 'true', `${k}: aria-invalid="${e.aria}" (expected true)`); assert(e.describedby && e.describedby.includes('r-' + k + '-err'), `${k}: aria-describedby does not reference error element`); }
    const e = await fieldErr('phone'); assert(!e.invalid, 'optional phone flagged on empty');
    assert(await page.evaluate(() => document.activeElement?.closest('.field')?.querySelector('input,select')?.id === 'r-date' || document.activeElement?.id === 'r-date'), 'focus not moved to first invalid field (r-date), got ' + await page.evaluate(() => document.activeElement?.id));
  }, { owner: O });
  await check(S, 'reservation: past date rejected', async () => { await fill({ ...good, date: '2020-01-15' }); await submit(); const e = await fieldErr('date'); assert(e.invalid && /past|future|upcoming|earlier|today/i.test(e.msg), `past date not rejected with a clear message (invalid=${e.invalid}, msg="${e.msg}")`); }, { owner: O });
  await check(S, 'reservation: Monday (closed) rejected', async () => { await fill({ ...good, date: nextWeekday(1) }); await submit(); const e = await fieldErr('date'); assert(e.invalid && /monday|closed/i.test(e.msg), `Monday not rejected with a clear message (invalid=${e.invalid}, msg="${e.msg}")`); }, { owner: O });
  await check(S, 'reservation: bad email rejected', async () => { for (const em of ['foo', 'foo@', 'a@b', 'a b@c.com']) { await fill({ ...good, email: em }); await submit(); const e = await fieldErr('email'); assert(e.invalid && e.msg, `email "${em}" accepted`); } }, { owner: O });
  await check(S, 'reservation: bad phone rejected, optional empty accepted', async () => { await fill({ ...good, phone: 'abc' }); await submit(); let e = await fieldErr('phone'); assert(e.invalid && e.msg, 'phone "abc" accepted'); await fill({ ...good, phone: '12' }); await submit(); e = await fieldErr('phone'); assert(e.invalid, 'phone "12" accepted'); }, { owner: O });
  await check(S, 'reservation: errors clear when corrected (live revalidation)', async () => { await fill({ ...good, name: '' }); await submit(); assert((await fieldErr('name')).invalid, 'name not flagged'); await page.locator('#r-name').fill('Ada Lovelace'); await page.locator('#r-name').blur(); await frames(page, 3); const e = await fieldErr('name'); assert(!e.invalid && !e.msg, 'error persists after correction: ' + e.msg); }, { owner: O });
  await check(S, 'reservation: success path shows DEMO notice, sends NO network request, does not navigate', async () => {
    await fill(good); const before = page.url(); const t0 = Date.now(); const startLen = logs.requests.length; await submit(); await page.waitForFunction(() => document.getElementById('reserve-result').textContent.trim().length > 0, null, { timeout: 5000 });
    const r = await page.evaluate(() => ({ t: document.getElementById('reserve-result').textContent.trim(), cls: document.getElementById('reserve-result').className }));
    assert(/demo/i.test(r.t), `success text must say it is a demo: "${r.t}"`); assert(/is-success/.test(r.cls), 'result lacks .is-success');
    await page.waitForTimeout(600); // bounded observation window for any delayed network call (not a sync wait)
    const out = logs.requests.slice(startLen).filter((q) => q.t >= t0 - 50 && (q.method !== 'GET' || ['fetch', 'xhr', 'ping', 'websocket', 'eventsource', 'document'].includes(q.type)));
    assert(out.length === 0, 'non-asset requests after submit: ' + JSON.stringify(out)); assert(page.url() === before, 'URL changed on submit: ' + page.url());
    const vals = await page.evaluate(() => document.getElementById('r-name').value); // demo: ok either way
  }, { owner: O });
  await check(S, 'reservation: result region is focusable status (announced)', async () => { const r = await page.evaluate(() => { const e = document.getElementById('reserve-result'); return { role: e.getAttribute('role'), live: e.getAttribute('aria-live'), tab: e.getAttribute('tabindex') }; }); assert(r.role === 'status' || r.live, 'no live region'); }, { owner: O });

  // contact form
  await jump(page, (await sectionTop(page, '#contact-form')) - 150);
  const cerr = (k) => page.evaluate((k) => { const i = document.getElementById('c-' + k); return { invalid: i.closest('.field').classList.contains('is-invalid'), msg: document.getElementById('c-' + k + '-err').textContent.trim(), aria: i.getAttribute('aria-invalid') }; }, k);
  await check(S, 'contact: empty submit flags name/email/message', async () => { await page.locator('#contact-form button[type=submit]').click(); await frames(page, 4); for (const k of ['name', 'email', 'msg']) { const e = await cerr(k); assert(e.invalid && e.msg, `${k} not flagged`); assert(e.aria === 'true', `${k} aria-invalid="${e.aria}"`); } }, { owner: O });
  await check(S, 'contact: bad email and too-short message rejected', async () => { await page.locator('#c-name').fill('Ada'); await page.locator('#c-email').fill('nope'); await page.locator('#c-msg').fill('short'); await page.locator('#contact-form button[type=submit]').click(); await frames(page, 4); assert((await cerr('email')).invalid, 'bad email accepted'); assert((await cerr('msg')).invalid, 'message shorter than minlength=10 accepted'); }, { owner: O });
  await check(S, 'contact: success shows DEMO notice, sends NO network request', async () => {
    await page.locator('#c-email').fill('ada@example.com'); await page.locator('#c-msg').fill('Hello, this is a demonstration message.'); const t0 = Date.now(); const n = logs.requests.length; await page.locator('#contact-form button[type=submit]').click();
    await page.waitForFunction(() => document.getElementById('contact-result').textContent.trim().length > 0, null, { timeout: 5000 }); const t = await page.evaluate(() => document.getElementById('contact-result').textContent);
    assert(/demo/i.test(t) && /not sent|nothing (was )?sent|no message|not connected|not transmitted/i.test(t), 'success must state nothing was sent: "' + t + '"'); await page.waitForTimeout(600);
    const out = logs.requests.slice(n).filter((q) => q.method !== 'GET' || ['fetch', 'xhr', 'ping', 'websocket'].includes(q.type)); assert(!out.length, 'network after contact submit: ' + JSON.stringify(out));
  }, { owner: O });
  await check(S, 'demo forms are clearly labelled demo (banner + submit label)', async () => {
    const t = await page.evaluate(() => [...document.querySelectorAll('.demo-banner')].map((e) => e.textContent).join(' | ') + ' || ' + [...document.querySelectorAll('form button[type=submit]')].map((b) => b.textContent).join(' | ')); assert((t.match(/demo/gi) || []).length >= 4, 'demo labelling thin: ' + t);
  }, { owner: O });
  await check(S, 'click-to-call and email links are real tel:/mailto: with fictional data', async () => { const l = await page.$$eval('a[href^="tel:"],a[href^="mailto:"]', (a) => a.map((x) => x.getAttribute('href'))); assert(l.some((x) => x.startsWith('tel:+1212555')), 'no 555 tel link'); assert(l.some((x) => /^mailto:.+\.example/.test(x)), 'no .example mailto'); }, { owner: O });

  // open status with controlled clock
  await c.close();
  for (const [label, date, re] of [['Monday evening -> Closed', '2026-12-14T19:00:00-05:00', /closed/i], ['Wednesday 7pm -> Open', '2026-12-16T19:00:00-05:00', /open|now/i], ['Wednesday 3am -> Closed', '2026-12-16T03:00:00-05:00', /closed|opens/i]]) {
    await check(S, `open-status text: ${label}`, async () => {
      const o = await openPage(browser, base, '/', { clockDate: new Date(date) }); await ready(o.page); await o.page.evaluate(() => document.getElementById('open-status')?.scrollIntoView()); await frames(o.page, 4);
      const t = await o.page.evaluate(() => document.getElementById('open-status')?.textContent.trim()); await o.ctx.close();
      assert(t, '#open-status empty'); assert(re.test(t), `text "${t}" does not match ${re}`);
    }, { owner: O });
  }

  // reduced-motion toggle
  {
    const o = await openPage(browser, base, '/'); await ready(o.page);
    await check(S, 'reduced-motion toggle button exists, toggles html.reduced-motion, persists on reload', async () => {
      const btn = o.page.locator('button:visible, [role=switch]:visible').filter({ hasText: /motion/i }).or(o.page.getByRole('button', { name: /motion/i })).or(o.page.locator('[data-motion-toggle]')).first();
      assert(await btn.count(), 'no visible control named "motion" / [data-motion-toggle] found (e.g. in footer or header)');
      await btn.scrollIntoViewIfNeeded(); const had = await o.page.evaluate(() => document.documentElement.classList.contains('reduced-motion'));
      await btn.click(); await frames(o.page, 3); const now = await o.page.evaluate(() => document.documentElement.classList.contains('reduced-motion')); assert(now !== had, 'click did not toggle html.reduced-motion');
      const pressed = await btn.getAttribute('aria-pressed') ?? await btn.getAttribute('aria-checked'); assert(pressed !== null, 'toggle exposes no aria-pressed/aria-checked state');
      await o.page.reload(); await ready(o.page); assert((await o.page.evaluate(() => document.documentElement.classList.contains('reduced-motion'))) === now, 'preference not persisted across reload');
    }, { owner: O });
    await o.ctx.close();
  }
  // mobile nav
  {
    const o = await openPage(browser, base, '/', { view: VIEWS.m390 }); const p = o.page; await ready(p);
    const st = () => p.evaluate(() => ({ exp: document.getElementById('nav-toggle').getAttribute('aria-expanded'), open: document.getElementById('site-nav').classList.contains('is-open'), body: document.body.classList.contains('nav-open'), focus: document.activeElement?.id || document.activeElement?.tagName, inNav: !!document.activeElement?.closest('#site-nav') }));
    await check(S, 'mobile nav: closed by default, nav links not focusable/visible', async () => { const s = await st(); assert(s.exp === 'false' && !s.open, 'open at start'); const vis = await p.locator('#site-nav a:visible').count(); assert(vis === 0, `${vis} nav links visible while menu closed`); }, { owner: O });
    await check(S, 'mobile nav: toggle opens (aria-expanded, links visible, focus moves in)', async () => { await p.locator('#nav-toggle').tap(); await frames(p, 6); const s = await st(); assert(s.exp === 'true' && s.open && s.body, 'not open: ' + JSON.stringify(s)); assert(await p.locator('#site-nav a:visible').count() >= 7, 'nav links not visible'); assert(s.inNav, 'focus not moved into open menu (focus=' + s.focus + ')'); }, { owner: O });
    await check(S, 'mobile nav: Tab stays trapped in menu + toggle while open', async () => { for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); const ok = await p.evaluate(() => !!document.activeElement?.closest('#site-nav, #nav-toggle, .site-header')); assert(ok, 'focus left the menu on Tab #' + (i + 1) + ' -> ' + (await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)))); } }, { owner: O });
    await check(S, 'mobile nav: Escape closes and returns focus to toggle', async () => { await p.keyboard.press('Escape'); await frames(p, 6); const s = await st(); assert(s.exp === 'false' && !s.open && !s.body, 'still open'); assert(s.focus === 'nav-toggle', 'focus not returned to toggle: ' + s.focus); }, { owner: O });
    await check(S, 'mobile nav: choosing a link closes the menu and scrolls', async () => { await jump(p, 0); await p.locator('#nav-toggle').tap(); await frames(p, 6); await p.locator('#site-nav a[href="#menu"]').tap(); await settleScroll(p, 600, 9000); const s = await st(); assert(s.exp === 'false', 'menu stayed open after navigating'); assert(await p.evaluate(() => scrollY) > 500, 'did not scroll'); }, { owner: O });
    await check(S, 'mobile nav: no horizontal page scroll while open; body scroll locked', async () => { await jump(p, 0); await frames(p, 4); await p.locator('#nav-toggle').tap(); await frames(p, 6); const y0 = await p.evaluate(() => scrollY); await p.mouse.wheel(0, 400); await frames(p, 10); const y1 = await p.evaluate(() => scrollY); await p.keyboard.press('Escape'); if (Math.abs(y1 - y0) > 5) throw new Warn(`page scrolls behind open menu (${y0} -> ${y1}); consider locking scroll`); }, { owner: O });
    await o.ctx.close();
  }
  // keyboard run
  {
    const o = await openPage(browser, base, '/'); const p = o.page; await ready(p);
    let seq = [];
    await check(S, 'keyboard-only: Tab through entire page, no traps, every focus stop visible and indicated', async () => {
      await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
      const total = await p.evaluate(() => [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter((e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[inert]')).length);
      const bad = []; const keys = new Set();
      for (let i = 0; i < total + 25; i++) {
        await p.keyboard.press('Tab'); await frames(p, 1); await p.waitForFunction(() => { const e = document.activeElement; if (!e || e === document.body) return true; const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return b.bottom > 0 && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' || !!e.closest('.field,.chip,.toggle')); }, null, { timeout: 1200 }).catch(() => {}); await frames(p, 2);
        const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return { body: true }; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none'); const sib = e.closest('.chip,.toggle,.field') ; const ringP = sib ? (() => { const s = getComputedStyle(sib); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; })() : false; return { id: e.id, tag: e.tagName, txt: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30), ring, ringP, w: r.width, h: r.height, inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, hiddenAnc: !!e.closest('[hidden],[inert],[aria-hidden="true"]'), cls: e.className?.toString?.().slice(0, 30) || '' }; });
        if (f.body) { if (i > total / 2) break; continue; }
        const key = f.tag + '#' + f.id + '.' + f.cls + ':' + f.txt; if (keys.has(key) && i > 3) { if (keys.size > total * 0.6) break; } keys.add(key); seq.push(key);
        if (!f.ring && !f.ringP) bad.push('no visible focus indicator: ' + key);
        if (!f.inView) bad.push('focused but off-screen: ' + key); if (f.hiddenAnc) bad.push('focus inside hidden/aria-hidden: ' + key); if (f.w < 2 || f.h < 2) bad.push('zero-size focus target: ' + key);
      }
      assert(seq.length >= total * 0.8, `only ${seq.length} of ${total} interactive elements reachable by Tab (possible trap). sequence tail: ${seq.slice(-3).join(' > ')}`);
      assert(!bad.length, bad.length + ' focus problems, e.g. ' + [...new Set(bad)].slice(0, 6).join(' ; '));
    }, { owner: 'Designer' });
    await check(S, 'keyboard-only: Enter/Space operate custom controls (chips, toggle, gallery, tabs)', async () => {
      await p.evaluate(() => document.querySelector('.chip[data-filter="mains"]').focus()); await p.keyboard.press('Space'); await frames(p, 3); assert(await p.evaluate(() => document.querySelector('.chip[data-filter="mains"]').getAttribute('aria-checked')) === 'true', 'Space does not activate chip');
      await p.evaluate(() => document.querySelector('.chip[data-filter="all"]').click());
      await p.evaluate(() => document.querySelector('[data-gallery="2"]').focus()); await p.keyboard.press('Enter'); await frames(p, 5); assert(await p.evaluate(() => document.getElementById('lightbox').open), 'Enter does not open lightbox'); await p.keyboard.press('Escape');
    }, { owner: O });
    await o.ctx.close();
  }
}
