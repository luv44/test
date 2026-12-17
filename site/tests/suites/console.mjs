import { check, assert, openPage, ready, scrollThrough, frames, VIEWS, BP, ctx, consoleProblems, noteAllowed, Warn, CONSOLE_ALLOW } from '../lib.mjs';
const S = 'console';
export default async function run(browser, glBrowser) {
  const base = ctx.base;
  for (const path of ['/', '/legal.html', '/404.html']) {
    for (const [label, view, br] of [['desktop', VIEWS.d1440, glBrowser], ['mobile', VIEWS.m390, glBrowser]]) {
      const o = await openPage(br, base, path, { view }); await ready(o.page, 35000); await scrollThrough(o.page, 0.6); await frames(o.page, 20);
      noteAllowed(o.logs);
      const tag = `${path} @${label}`;
      await check(S, `${tag}: zero console errors/warnings and page exceptions`, () => { const p = consoleProblems(o.logs); assert(!p.length, p.slice(0, 5).join(' | ')); }, { owner: 'Frontend', viewport: view.name, url: base + path });
      await check(S, `${tag}: zero failed requests`, () => { assert(!o.logs.failed.length, JSON.stringify(o.logs.failed.slice(0, 4))); }, { owner: 'SEO' });
      await check(S, `${tag}: every response < 400 (no 404 assets) except the 404 page itself`, () => { const bad = o.logs.responses.filter((r) => r.status >= 400 && !(path === '/404.html' && r.url === base + path)); assert(!bad.length, bad.slice(0, 5).map((b) => b.status + ' ' + b.url.replace(base, '')).join(' | ')); }, { owner: 'SEO' });
      await check(S, `${tag}: zero requests to external origins`, () => { const ext = o.logs.requests.filter((r) => !r.url.startsWith(base) && !/^(data|blob|about):/.test(r.url)); assert(!ext.length, ext.slice(0, 4).map((e) => e.url).join(' | ')); }, { owner: 'SEO' });
      await check(S, `${tag}: no broken <img> (naturalWidth>0 after scrolling)`, async () => {
        const bad = await o.page.evaluate(async () => { const out = []; for (const i of document.images) { if (i.id === 'lightbox-img' && !i.closest('dialog')?.open) continue; if (!i.complete) await new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 4000); }); if (!(i.naturalWidth > 0)) out.push(i.currentSrc || i.src || i.outerHTML.slice(0, 80)); } return out; });
        assert(!bad.length, bad.length + ' broken: ' + bad.slice(0, 4).join(' | '));
      }, { owner: 'Frontend', viewport: view.name });
      if (path === '/') {
        await check(S, `${tag}: all <img> have alt, width/height, lazy where below fold`, async () => {
          const r = await o.page.evaluate(() => [...document.images].filter((i) => !(i.id === 'lightbox-img')).map((i, n) => ({ n, alt: i.hasAttribute('alt'), wh: i.hasAttribute('width') && i.hasAttribute('height'), lazy: i.loading, y: i.getBoundingClientRect().top + scrollY, src: (i.currentSrc || '').split('/').pop() })));
          const bad = r.filter((i) => !i.alt || !i.wh); assert(!bad.length, 'missing alt or width/height: ' + bad.slice(0, 4).map((b) => b.src).join(', '));
          const eager = r.filter((i) => i.y > 1600 && i.lazy !== 'lazy' && !/lightbox/.test(i.src)); if (eager.length) throw new Warn('below-fold images not lazy: ' + eager.map((e) => e.src).join(', '));
        }, { owner: 'Frontend' });
        await check(S, `${tag}: fonts and images respond with correct mime (no HTML served for asset URLs)`, async () => {
          const bad = []; for (const r of o.logs.responses.filter((r) => /\.(woff2?|webp|avif|png|jpg|js|css)(\?|$)/.test(r.url)).slice(0, 80)) { const ct = (await (await o.ctx.request.get(r.url)).headers())['content-type'] || ''; if (/text\/html/.test(ct)) bad.push(r.url); } assert(!bad.length, 'HTML returned for assets: ' + bad.join(', '));
        }, { owner: 'SEO' });
      }
      await o.ctx.close();
    }
  }
  // overflow at breakpoints
  for (const w of BP) {
    const o = await openPage(browser, base, '/', { view: { name: `w${w}`, viewport: { width: w, height: 800 }, deviceScaleFactor: 1 }, gl: false }); await ready(o.page, 30000); await scrollThrough(o.page, 0.8);
    await check(S, `no horizontal overflow at ${w}px`, async () => {
      const r = await o.page.evaluate(() => { const W = document.documentElement.clientWidth; const off = []; for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden],#scene,.loader,.curtain,#lightbox,.marquee') && getComputedStyle(e).visibility !== 'hidden') off.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${(e.className + '').split(' ')[0]} r=${Math.round(b.right)}`); } return { sw: document.documentElement.scrollWidth, W, bsw: document.body.scrollWidth, off: off.slice(0, 6) }; });
      assert(r.sw <= r.W && r.bsw <= r.W + 1, `scrollWidth ${r.sw}/${r.bsw} > viewport ${r.W}; offenders: ${r.off.join(', ')}`);
    }, { owner: 'Designer', viewport: w + 'px' });
    await o.ctx.close();
  }
}
