// OWNER: SEO & Performance specialist
// Build switch:  SITE_MODE=demo (default, private, noindex)  |  SITE_MODE=production (indexable)
//                SITE_URL=https://your-real-domain.com   (default is a fictional reserved domain)
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

// ---------------------------------------------------------------- mode + origin
const RAW_MODE = (process.env.SITE_MODE || 'demo').trim().toLowerCase();
if (!['demo', 'production'].includes(RAW_MODE)) {
  console.warn(`[site] Unknown SITE_MODE "${RAW_MODE}", falling back to "demo" (safe, noindex).`);
}
export const SITE_MODE = RAW_MODE === 'production' ? 'production' : 'demo';
const IS_PROD = SITE_MODE === 'production';
const DEFAULT_ORIGIN = 'https://haldenandrye.example'; // fictional reserved TLD: MUST be replaced for a real client
const ORIGIN = (process.env.SITE_URL || DEFAULT_ORIGIN).trim().replace(/\/+$/, '');
if (IS_PROD && ORIGIN === DEFAULT_ORIGIN) {
  console.warn('[site] SITE_MODE=production but SITE_URL is the fictional default. Canonical/OG/sitemap URLs will point to a non-existent domain. Set SITE_URL.');
}

const BRAND = 'Halden & Rye';
const THEME = '#0c0a08';
const OG_ALT = IS_PROD
  ? 'Halden & Rye: a 3D-rendered plate lit by an open oak-fired hearth.'
  : 'Halden & Rye, a fictional wood-fire American restaurant: a 3D-rendered plate lit by an open hearth.';

// ---------------------------------------------------------------- per-page SEO data
const PAGES = {
  '/index.html': {
    url: '/',
    title: 'Halden & Rye — Wood-Fire American Table (Demo)',
    description:
      'Halden & Rye is a fictional demo restaurant: a modern American wood-fire table, explored through a cinematic WebGL 3D website. Sample content only.',
    titleProd: 'Halden & Rye — Wood-Fire American Table',
    descriptionProd:
      'Halden & Rye serves modern American cooking over an oak-fired hearth. View the menu, meet the chef, see the room and request a table.',
    jsonld: true,
    sitemap: true,
    robotsProd: 'index, follow, max-image-preview:large',
  },
  '/legal.html': {
    url: '/legal.html',
    title: 'Privacy, Terms & Accessibility — Halden & Rye (Demo)',
    description:
      'Sample privacy notice, terms of use and accessibility statement for the Halden & Rye demo website. Placeholder text for a fictional restaurant.',
    titleProd: 'Legal — Halden & Rye',
    descriptionProd:
      'Privacy notice, terms of use and accessibility statement for the Halden & Rye website, including how reservation and contact details are handled.',
    sitemap: true,
    robotsProd: 'index, follow, max-image-preview:large',
  },
  '/404.html': {
    titleProd: 'Page not found — Halden & Rye',
    descriptionProd:
      'The page you were looking for could not be found. Return to the Halden & Rye home page to see the menu, hours and reservations.',
    url: '/404.html',
    title: 'Page not found — Halden & Rye (Demo)',
    description:
      'The page you were looking for could not be found on the Halden & Rye demo website. Return to the home page to explore the menu and reservations.',
    sitemap: false,
    noCanonical: true,
    robotsProd: 'noindex, follow',
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function restaurantJsonLd() {
  const day = (...d) => d;
  const spec = (days, opens, closes) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: days,
    opens,
    closes,
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${ORIGIN}/#restaurant`,
    name: BRAND,
    description: IS_PROD
      ? 'Modern American cooking over an oak-fired hearth. Dinner Tuesday through Sunday.'
      : 'Fictional demo restaurant. A modern American wood-fire table used to demonstrate a cinematic 3D website. All details are placeholders.',
    url: `${ORIGIN}/`,
    image: [`${ORIGIN}/og-image.jpg`],
    servesCuisine: ['American', 'Wood-fired'],
    priceRange: '$$$$',
    telephone: '+1-212-555-0147',
    email: 'hello@haldenandrye.example',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '100 Example Street',
      addressLocality: 'Sampletown',
      addressRegion: 'NY',
      postalCode: '10000',
      addressCountry: 'US',
    },
    openingHoursSpecification: [
      spec(day('Tuesday', 'Wednesday', 'Thursday'), '17:00', '22:00'),
      spec(day('Friday', 'Saturday'), '17:00', '23:00'),
      spec(day('Sunday'), '16:00', '21:00'),
    ],
    acceptsReservations: true,
    hasMenu: `${ORIGIN}/#menu`,
  };
}

// ---------------------------------------------------------------- headers
const SECURITY_HEADERS = {
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};
const IMMUTABLE = 'public, max-age=31536000, immutable';

function buildCsp(hashes) {
  const scriptSrc = ["'self'", ...[...hashes].map((h) => `'sha256-${h}'`)].join(' ');
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // 'unsafe-inline' for styles only: GSAP/Lenis and the Frontend set inline style attributes. Scripts stay hash-locked.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "media-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

function headersFile(csp) {
  const common = { ...SECURITY_HEADERS, 'Content-Security-Policy': csp };
  if (!IS_PROD) common['X-Robots-Tag'] = 'noindex, nofollow';
  const block = (rule, h) => `${rule}\n${Object.entries(h).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n`;
  return [
    `# Generated by vite.config.js (SITE_MODE=${SITE_MODE}). Netlify / Cloudflare Pages format.`,
    block('/*', common),
    block('/', { 'Cache-Control': 'no-cache' }),
    block('/*.html', { 'Cache-Control': 'no-cache' }),
    block('/assets/*', { 'Cache-Control': IMMUTABLE }),
    block('/images/*', { 'Cache-Control': IMMUTABLE }),
  ].join('\n');
}

function vercelJson(csp) {
  const common = { ...SECURITY_HEADERS, 'Content-Security-Policy': csp };
  if (!IS_PROD) common['X-Robots-Tag'] = 'noindex, nofollow';
  const list = (o) => Object.entries(o).map(([key, value]) => ({ key, value }));
  return JSON.stringify(
    {
      cleanUrls: false,
      headers: [
        { source: '/(.*)', headers: list(common) },
        { source: '/(.*)\\.html', headers: list({ 'Cache-Control': 'no-cache' }) },
        { source: '/assets/(.*)', headers: list({ 'Cache-Control': IMMUTABLE }) },
        { source: '/images/(.*)', headers: list({ 'Cache-Control': IMMUTABLE }) },
      ],
    },
    null,
    2,
  ) + '\n';
}

// ---------------------------------------------------------------- plugin
function sitePlugin() {
  let config;
  const scriptHashes = new Set();
  const pagesSeen = [];

  return {
    name: 'halden-site-seo',
    apply: 'build',
    configResolved(c) {
      config = c;
    },

    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const key = ctx.path && PAGES[ctx.path] ? ctx.path : '/' + path.basename(ctx.filename || 'index.html');
        const base = PAGES[key];
        if (!base) return html;
        const page = IS_PROD ? { ...base, title: base.titleProd, description: base.descriptionProd } : base;
        pagesSeen.push(key);

        if (page.title.length > 60) console.warn(`[seo] title too long (${page.title.length}) for ${key}`);
        if (page.description.length < 120 || page.description.length > 160)
          console.warn(`[seo] description length ${page.description.length} outside 120-160 for ${key}`);

        const robots = IS_PROD ? page.robotsProd : 'noindex, nofollow, noarchive';
        const canonical = `${ORIGIN}${page.url}`;
        const ogImage = `${ORIGIN}/og-image.jpg`;

        // 1. strip the static dev fallbacks, then re-inject authoritative tags
        let out = html
          .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
          .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
          .replace(/<meta\s+name="robots"[^>]*>\s*/gi, '');

        // 2. font preloads (latin subset only, above-the-fold faces) from the real bundle
        const bundleFiles = Object.keys(ctx.bundle || {});
        const pick = (re) => bundleFiles.find((f) => re.test(f));
        const fontFiles = [
          pick(/fraunces-latin-wght-normal[^/]*\.woff2$/),
          pick(/fraunces-latin-wght-italic[^/]*\.woff2$/),
          pick(/inter-latin-wght-normal[^/]*\.woff2$/),
        ].filter(Boolean);

        const tags = [];
        tags.push(`<title>${esc(page.title)}</title>`);
        tags.push(`<meta name="description" content="${esc(page.description)}" />`);
        tags.push(`<meta name="robots" content="${robots}" />`);
        tags.push(`<meta name="theme-color" content="${THEME}" />`);
        tags.push(`<meta name="color-scheme" content="dark" />`);
        if (IS_PROD && !page.noCanonical) tags.push(`<link rel="canonical" href="${esc(canonical)}" />`);
        tags.push(`<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`);
        tags.push(`<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />`);
        tags.push(`<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`);
        tags.push(`<link rel="manifest" href="/site.webmanifest" />`);
        tags.push(`<meta property="og:type" content="website" />`);
        tags.push(`<meta property="og:site_name" content="${esc(BRAND)}" />`);
        tags.push(`<meta property="og:locale" content="en_US" />`);
        tags.push(`<meta property="og:title" content="${esc(page.title)}" />`);
        tags.push(`<meta property="og:description" content="${esc(page.description)}" />`);
        tags.push(`<meta property="og:url" content="${esc(canonical)}" />`);
        tags.push(`<meta property="og:image" content="${esc(ogImage)}" />`);
        tags.push(`<meta property="og:image:type" content="image/jpeg" />`);
        tags.push(`<meta property="og:image:width" content="1200" />`);
        tags.push(`<meta property="og:image:height" content="630" />`);
        tags.push(`<meta property="og:image:alt" content="${esc(OG_ALT)}" />`);
        tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
        tags.push(`<meta name="twitter:title" content="${esc(page.title)}" />`);
        tags.push(`<meta name="twitter:description" content="${esc(page.description)}" />`);
        tags.push(`<meta name="twitter:image" content="${esc(ogImage)}" />`);
        tags.push(`<meta name="twitter:image:alt" content="${esc(OG_ALT)}" />`);
        for (const f of fontFiles)
          tags.push(`<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin />`);
        if (page.jsonld) {
          const json = JSON.stringify(restaurantJsonLd()).replace(/</g, '\\u003c');
          tags.push(`<script type="application/ld+json">${json}</script>`);
        }

        // 3. insert right after the viewport meta (early in <head>)
        const block = '\n  ' + tags.join('\n  ');
        if (/<meta\s+name="viewport"[^>]*>/i.test(out)) {
          // function replacer: a string replacement would mangle "$$$$" (priceRange) into "$$"
          out = out.replace(/<meta\s+name="viewport"[^>]*>/i, (mm) => `${mm}${block}`);
        } else {
          out = out.replace(/<head[^>]*>/i, (m) => `${m}${block}`);
        }

        // 4. keep three.js OFF the critical path: remove any modulepreload of the three vendor chunk
        out = out.replace(/<link\b[^>]*rel="modulepreload"[^>]*>\s*/gi, (tag) =>
          /\/assets\/(three|scene)-[^"']*\.js/.test(tag) ? '' : tag,
        );

        // 5. collect hashes of executable inline scripts for the CSP
        const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
        let m;
        while ((m = re.exec(out))) {
          const attrs = m[1];
          if (/\bsrc\s*=/.test(attrs)) continue;
          if (/type\s*=\s*["']application\/ld\+json["']/i.test(attrs)) continue;
          if (/type\s*=\s*["']module["']/i.test(attrs) || !/type\s*=/.test(attrs)) {
            scriptHashes.add(createHash('sha256').update(m[2], 'utf8').digest('base64'));
          }
        }
        return out;
      },
    },

    async writeBundle(options) {
      const outDir = path.resolve(config.root, options.dir || config.build.outDir);
      await mkdir(outDir, { recursive: true });
      const today = new Date().toISOString().slice(0, 10);
      const w = (name, data) => writeFile(path.join(outDir, name), data);

      // robots.txt
      if (IS_PROD) {
        await w('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
      } else {
        await w('robots.txt', 'User-agent: *\nDisallow: /');
      }

      // sitemap.xml (both modes)
      const urls = Object.values(PAGES)
        .filter((p) => p.sitemap)
        .map((p) => `  <url>\n    <loc>${esc(ORIGIN + p.url)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
        .join('\n');
      const note = IS_PROD
        ? ''
        : '<!-- DEMO BUILD: generated for completeness only. robots.txt disallows crawling and pages are noindex. -->\n';
      await w(
        'sitemap.xml',
        `<?xml version="1.0" encoding="UTF-8"?>\n${note}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      );

      // security + cache headers
      const csp = buildCsp(scriptHashes);
      await w('_headers', headersFile(csp));
      await w('vercel.json', vercelJson(csp));

      // web manifest
      await w(
        'site.webmanifest',
        JSON.stringify(
          {
            name: `${BRAND} (fictional demo)`,
            short_name: BRAND,
            description: 'Fictional demo restaurant website.',
            start_url: '/',
            scope: '/',
            display: 'standalone',
            background_color: THEME,
            theme_color: THEME,
            icons: [
              { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            ],
          },
          null,
          2,
        ) + '\n',
      );

      // icons + OG image (sharp, build time, no network)
      const sharp = (await import('sharp')).default;
      const svgPath = path.join(config.root, 'public', 'favicon.svg');
      const svg = await readFile(svgPath, 'utf8');
      const squareSvg = Buffer.from(svg.replace(/\brx="[^"]*"/, 'rx="0"'));
      const roundSvg = Buffer.from(svg);
      const png = (buf, size, file) =>
        sharp(buf, { density: 512 }).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(outDir, file));
      await Promise.all([
        png(squareSvg, 180, 'apple-touch-icon.png'),
        png(roundSvg, 192, 'icon-192.png'),
        png(roundSvg, 512, 'icon-512.png'),
        png(roundSvg, 32, 'favicon-32.png'),
      ]);

      const heroPng = path.join(config.root, 'src', 'assets-src', 'captures', 'hero.png');
      let haveHero = true;
      try {
        await access(heroPng);
      } catch {
        haveHero = false;
      }
      if (haveHero) {
        await sharp(heroPng)
          .resize(1200, 630, { fit: 'cover', position: 'centre' })
          .jpeg({ quality: 80, mozjpeg: true })
          .toFile(path.join(outDir, 'og-image.jpg'));
      } else {
        console.warn('[seo] src/assets-src/captures/hero.png missing: using generated text card for og-image.jpg');
        const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${THEME}"/>
  <path d="M600 120c22 66 100 108 100 210a100 100 0 0 1-200 0c0-50 28-72 43-107 14 28 28 36 43 36-14-43-7-86 14-139z" fill="none" stroke="#c9803f" stroke-width="5" stroke-linejoin="round"/>
  <text x="600" y="460" text-anchor="middle" font-family="Georgia, 'DejaVu Serif', serif" font-size="84" fill="#efe6d6">Halden &amp; Rye</text>
  <text x="600" y="520" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="26" letter-spacing="6" fill="#c9803f">FICTIONAL DEMO RESTAURANT</text>
</svg>`;
        await sharp(Buffer.from(card)).jpeg({ quality: 82 }).toFile(path.join(outDir, 'og-image.jpg'));
      }
      console.log(`[site] mode=${SITE_MODE} origin=${ORIGIN} pages=${pagesSeen.join(', ')} csp-script-hashes=${scriptHashes.size}`);
    },
  };
}

// ---------------------------------------------------------------- vendor chunking
function manualChunks(id) {
  if (!id.includes('node_modules')) return undefined;
  if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'three';
  if (/[\\/]node_modules[\\/]gsap[\\/]/.test(id)) return 'gsap';
  if (/[\\/]node_modules[\\/]lenis[\\/]/.test(id)) return 'lenis';
  return undefined;
}

// Ship only latin + latin-ext faces: drop the other @font-face subsets from fontsource CSS before bundling.
function latinFontsOnly() {
  const drop =
    /\/\*\s*[a-z-]+-(?:cyrillic-ext|cyrillic|greek-ext|greek|vietnamese|hebrew|arabic)-[\w-]*\s*\*\/\s*@font-face\s*\{[^}]*\}\s*/g;
  return {
    name: 'halden-latin-fonts-only',
    enforce: 'pre',
    transform(code, id) {
      if (!/@fontsource(-variable)?[\\/][^?]*\.css(\?|$)/.test(id)) return null;
      const out = code.replace(drop, '');
      return out === code ? null : { code: out, map: null };
    },
  };
}

export default defineConfig({
  plugins: [latinFontsOnly(), sitePlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 1024,
    chunkSizeWarningLimit: 900, // three.js alone is ~700 kB minified; it is lazy-loaded after first paint
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        legal: path.resolve(process.cwd(), 'legal.html'),
        notFound: path.resolve(process.cwd(), '404.html'),
      },
      output: {
        manualChunks,
        // the app's own 3D code (src/three) used to share the name "three" with the vendor chunk
        chunkFileNames: (chunk) =>
          chunk.facadeModuleId && /[\\/]src[\\/]three[\\/]/.test(chunk.facadeModuleId)
            ? 'assets/scene-[hash].js'
            : 'assets/[name]-[hash].js',
      },
    },
  },
});
