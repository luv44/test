import { check, assert, openPage, ready, settleScroll, VIEWS, ctx, Skip } from '../lib.mjs';
const S = 'links';
const PAGES = ['/', '/legal.html', '/404.html'];

export default async function run(browser) {
  const base = ctx.base;
  const idCache = new Map();
  const idsOf = async (path, req) => {
    if (!idCache.has(path)) { const r = await req.get(base + path); const t = r.ok() || r.status() === 404 ? await r.text() : ''; idCache.set(path, { status: r.status(), ids: new Set([...t.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])) }); }
    return idCache.get(path);
  };
  for (const path of PAGES) {
    const { page, ctx: c, logs } = await openPage(browser, base, path);
    await ready(page);
    const links = await page.$$eval('a[href]', (as) => as.map((a) => ({ href: a.getAttribute('href'), rel: a.rel, target: a.target, text: (a.textContent || '').trim().slice(0, 40) })));
    await check(S, `${path}: has links`, () => assert(links.length > 0, 'no <a href> found (page body missing?)'), { owner: 'Frontend' });
    const req = c.request;
    const seen = new Set();
    for (const l of links) {
      const key = path + '|' + l.href; if (seen.has(key)) continue; seen.add(key);
      await check(S, `${path}: ${l.href}`, async () => {
        const h = l.href;
        if (h.startsWith('mailto:')) { assert(/^mailto:[^\s@?]+@[^\s@?]+\.[a-z]{2,}(\?.*)?$/i.test(h), 'invalid mailto format: ' + h); return; }
        if (h.startsWith('tel:')) { assert(/^tel:\+?[0-9]{7,15}$/.test(h), 'invalid tel format (expect E.164 digits only): ' + h); return; }
        if (/^https?:\/\//i.test(h) && !h.startsWith(base)) { assert(/noopener/.test(l.rel), 'external link missing rel=noopener: ' + h); if (l.target === '_blank') assert(/noopener/.test(l.rel), 'target=_blank without noopener'); return; }
        let [p, hash] = h.replace(base, '').split('#');
        if (h.startsWith('#')) p = path;
        if (!p) p = path;
        if (!p.startsWith('/')) p = new URL(p, base + path).pathname;
        const t = await idsOf(p, req);
        assert(t.status === 200, `internal target ${p} responded ${t.status}`);
        if (hash) assert(t.ids.has(hash), `hash target #${hash} does not exist on ${p}`);
        if (h === '#') throw new Error('bare "#" link');
      }, { owner: 'Frontend', url: base + path });
    }
    // dead data-nav hash anchors / brand link
    await c.close();
  }

  // click every [data-nav] and verify landing + aria-current
  async function navRun(view, label, openMenu) {
    const { page, ctx: c } = await openPage(browser, base, '/', { view });
    const ok = await ready(page);
    const hrefs = await page.$$eval('[data-nav]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
    await check(S, `${label}: [data-nav] links exist and loader completes`, () => { assert(ok, 'loader did not complete (body.is-loading still set after 25s)'); assert(hrefs.length >= 7, `only ${hrefs.length} data-nav hrefs`); }, { owner: 'Frontend' });
    for (const href of hrefs) {
      await check(S, `${label}: click ${href} lands on section + active state`, async () => {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await settleScroll(page);
        if (openMenu) { const t = page.locator('#nav-toggle'); if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click(); await page.waitForFunction(() => document.querySelector('#nav-toggle')?.getAttribute('aria-expanded') === 'true'); }
        const link = page.locator(`[data-nav][href="${href}"]:visible`).first();
        assert(await link.count(), `no visible [data-nav] link for ${href}`);
        await link.click();
        await settleScroll(page, 600, 9000);
        const r = await page.evaluate((href) => { const e = document.querySelector(href); const rect = e.getBoundingClientRect(); const hdr = document.querySelector('#site-header')?.getBoundingClientRect().height || 0; return { top: rect.top, bottom: rect.bottom, vh: innerHeight, hdr, y: scrollY, max: document.documentElement.scrollHeight - innerHeight }; }, href);
        const inView = r.top <= r.vh * 0.4 && r.bottom > r.vh * 0.25;
        assert(inView || r.y >= r.max - 2, `section ${href} not at viewport top after click: top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} vh=${r.vh} scrollY=${Math.round(r.y)}`);
        assert(Math.abs(r.top) <= r.hdr + 80 || r.y >= r.max - 2 || r.top < 0, `section ${href} top offset ${Math.round(r.top)}px is not aligned (header ${Math.round(r.hdr)}px)`);
        if (openMenu) { /* menu may auto-close; reopen to read state if needed */ }
        const cur = await page.evaluate((href) => [...document.querySelectorAll('[data-nav][aria-current="true"]')].map((a) => a.getAttribute('href')), href);
        const ctaOnly = await page.evaluate((href) => [...document.querySelectorAll(`[data-nav][href="${href}"]`)].every((a) => a.classList.contains('btn')), href);
        if (ctaOnly) return 'CTA-only target (no nav item), aria-current not required';
        assert(cur.includes(href), `aria-current="true" not on ${href} (current: ${JSON.stringify(cur)})`);
        assert(cur.every((x) => x === href), `aria-current on multiple different targets: ${JSON.stringify(cur)}`);
      }, { owner: 'Frontend', viewport: view.name, url: base + '/' });
    }
    await c.close();
  }
  await navRun(VIEWS.d1440, 'desktop 1440', false);
  await navRun(VIEWS.m390, 'mobile 390', true);

  // footer legal links resolve to right section
  const { page, ctx: c } = await openPage(browser, base, '/');
  await ready(page);
  for (const id of ['privacy', 'terms', 'accessibility']) {
    await check(S, `footer legal link #${id} lands on matching section`, async () => {
      const a = page.locator(`footer a[href*="legal.html#${id}"]`);
      assert(await a.count(), `footer link to legal.html#${id} missing`);
      await Promise.all([page.waitForURL(`**/legal.html#${id}`), a.first().click()]);
      await ready(page); await settleScroll(page, 500, 6000);
      const r = await page.evaluate((id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, vh: innerHeight, h: (e.querySelector('h1,h2,h3')?.textContent || '').toLowerCase() }; }, id);
      assert(r, `#${id} missing on legal.html`);
      assert(r.top < r.vh * 0.5 && r.top > -r.vh * 0.5, `#${id} not scrolled into view (top=${Math.round(r.top)})`);
      assert(r.h.includes(id.slice(0, 5)), `heading in #${id} is "${r.h}", does not match`);
      await page.goBack(); await ready(page);
    }, { owner: 'Frontend' });
  }
  await check(S, 'legal.html brand link returns home', async () => {
    await page.goto(ctx.base + '/legal.html'); const a = page.locator('a.brand, a[href="/"]').first(); assert(await a.count(), 'no link back to /'); await Promise.all([page.waitForURL((u) => u.pathname === '/'), a.click()]);
  }, { owner: 'Frontend' });
  await c.close();
}
