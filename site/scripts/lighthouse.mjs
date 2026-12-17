// OWNER: SEO & Performance specialist
// Usage: node scripts/lighthouse.mjs [--build] [--runs=3] [--only=prod|demo] [--prod-dir=dist-prod] [--demo-dir=dist]
//   --build  builds both modes first (demo -> dist, production -> dist-prod)
// Serves each built dir on a tiny static server (applies the generated _headers), runs Lighthouse (Node API)
// for mobile + desktop on index.html and legal.html, and writes docs/lighthouse/*.json|html + SUMMARY.md.
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir, stat, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const RUNS = Math.max(1, Number(arg('runs', '1')));
const ONLY = arg('only', '');
const TARGETS = [
  { mode: 'production', label: 'prod', dir: path.resolve(root, arg('prod-dir', 'dist-prod')) },
  { mode: 'demo', label: 'demo', dir: path.resolve(root, arg('demo-dir', 'dist')) },
].filter((t) => !ONLY || t.label === ONLY);
const PAGES = [
  { name: 'index', url: '/' },
  { name: 'legal', url: '/legal.html' },
];
const OUT = path.join(root, 'docs', 'lighthouse');

// ------------------------------------------------------------------ build
if (process.argv.includes('--build')) {
  for (const t of TARGETS) {
    console.log(`[lh] building ${t.mode} -> ${path.relative(root, t.dir)}`);
    execFileSync('npx', ['vite', 'build', '--outDir', t.dir, '--emptyOutDir'], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, SITE_MODE: t.mode },
    });
  }
}

// ------------------------------------------------------------------ chrome
async function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const base = '/opt/pw-browsers';
  let dirs = [];
  try {
    dirs = (await readdir(base)).filter((d) => d.startsWith('chromium')).sort().reverse();
  } catch {
    /* none */
  }
  const rel = ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell'];
  // prefer full chromium over headless shell
  dirs.sort((a, b) => Number(a.includes('headless')) - Number(b.includes('headless')));
  for (const d of dirs) for (const r of rel) {
    const p = path.join(base, d, r);
    if (existsSync(p)) return p;
  }
  throw new Error('No Chrome found. Set CHROME_PATH or install chromium under /opt/pw-browsers.');
}

async function launchChrome(port) {
  const bin = await findChrome();
  const profile = await mkdtemp(path.join(os.tmpdir(), 'lh-profile-'));
  const proc = spawn(
    bin,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--headless=new',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) {
        const v = await r.json();
        return { proc, profile, version: v.Browser };
      }
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill();
  throw new Error('Chrome did not start');
}

// ------------------------------------------------------------------ static server
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};

function parseHeaders(text) {
  // minimal Netlify _headers parser: "rule" line then indented "Key: value" lines
  const rules = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const i = line.indexOf(':');
      if (cur && i > 0) cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    } else {
      cur = { rule: line.trim(), headers: {} };
      rules.push(cur);
    }
  }
  return rules;
}
const ruleToRe = (r) => new RegExp('^' + r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');

async function serve(dir) {
  const rules = existsSync(path.join(dir, '_headers'))
    ? parseHeaders(await readFile(path.join(dir, '_headers'), 'utf8')).map((r) => ({ ...r, re: ruleToRe(r.rule) }))
    : [];
  const server = http.createServer(async (req, res) => {
    let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const hdrs = {};
    for (const r of rules) if (r.re.test(urlPath)) Object.assign(hdrs, r.headers);
    let file = path.join(dir, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(dir)) { res.writeHead(403).end(); return; }
    let status = 200;
    try {
      const s = await stat(file);
      if (s.isDirectory()) file = path.join(file, 'index.html');
      await stat(file);
    } catch {
      file = path.join(dir, '404.html');
      status = 404;
    }
    try {
      const body = await readFile(file);
      res.writeHead(status, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', ...hdrs });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

// ------------------------------------------------------------------ lighthouse
const DESKTOP = {
  extends: 'lighthouse:default',
  settings: {
    formFactor: 'desktop',
    throttling: { rttMs: 40, throughputKbps: 10 * 1024, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 },
    screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
    emulatedUserAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  },
};

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const METRICS = [
  ['first-contentful-paint', 'FCP'],
  ['largest-contentful-paint', 'LCP'],
  ['total-blocking-time', 'TBT'],
  ['cumulative-layout-shift', 'CLS'],
  ['speed-index', 'SI'],
];

await mkdir(OUT, { recursive: true });
const { default: lighthouse } = await import('lighthouse');

const missing = TARGETS.filter((t) => !existsSync(path.join(t.dir, 'index.html')));
if (missing.length) {
  console.error(`[lh] missing build output: ${missing.map((m) => path.relative(root, m.dir)).join(', ')}. Re-run with --build.`);
  process.exit(1);
}

const PORT = 9333;
const chrome = await launchChrome(PORT);
const results = [];
let lhVersion = '';
try {
  for (const t of TARGETS) {
    const { server, origin } = await serve(t.dir);
    for (const page of PAGES) {
      for (const form of ['mobile', 'desktop']) {
        const runs = [];
        for (let i = 0; i < RUNS; i++) {
          const url = origin + page.url;
          console.log(`[lh] ${t.label} ${page.name} ${form} run ${i + 1}/${RUNS}`);
          const r = await lighthouse(
            url,
            { port: PORT, output: ['json', 'html'], logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] },
            form === 'desktop' ? DESKTOP : undefined,
          );
          lhVersion = r.lhr.lighthouseVersion;
          runs.push(r);
        }
        runs.sort((a, b) => a.lhr.categories.performance.score - b.lhr.categories.performance.score);
        const mid = runs[Math.floor(runs.length / 2)];
        const base = `${t.label}-${page.name}-${form}`;
        await writeFile(path.join(OUT, `${base}.report.json`), mid.report[0]);
        await writeFile(path.join(OUT, `${base}.report.html`), mid.report[1]);
        const lhr = mid.lhr;
        const cat = (k) => Math.round(median(runs.map((r) => r.lhr.categories[k].score ?? 0)) * 100);
        const metric = (id) => median(runs.map((r) => r.lhr.audits[id].numericValue ?? 0));
        const failing = Object.values(lhr.audits)
          .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable' && a.scoreDisplayMode !== 'manual')
          .sort((a, b) => a.score - b.score)
          .slice(0, 8)
          .map((a) => `${a.id} (${a.score})`);
        results.push({
          mode: t.label, page: page.name, form, runs: RUNS,
          perf: cat('performance'), a11y: cat('accessibility'), bp: cat('best-practices'), seo: cat('seo'),
          fcp: metric('first-contentful-paint'), lcp: metric('largest-contentful-paint'), tbt: metric('total-blocking-time'),
          cls: metric('cumulative-layout-shift'), si: metric('speed-index'), failing,
          runtimeError: lhr.runtimeError ? lhr.runtimeError.code : null,
        });
      }
    }
    server.close();
  }
} finally {
  chrome.proc.kill();
  await rm(chrome.profile, { recursive: true, force: true }).catch(() => {});
}

// ------------------------------------------------------------------ output
const s = (ms) => (ms / 1000).toFixed(2) + ' s';
const header = '| Build | Page | Device | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|';
const lines = results.map(
  (r) => `| ${r.mode} | ${r.page} | ${r.form} | ${r.perf} | ${r.a11y} | ${r.bp} | ${r.seo} | ${s(r.fcp)} | ${s(r.lcp)} | ${Math.round(r.tbt)} ms | ${r.cls.toFixed(3)} | ${s(r.si)} |`,
);
const table = [header, ...lines].join('\n');
console.log('\n' + table);

const notes = results
  .filter((r) => r.failing.length || r.runtimeError)
  .map((r) => `- ${r.mode}/${r.page}/${r.form}: ${r.runtimeError ? 'RUNTIME ERROR ' + r.runtimeError + '; ' : ''}audits below 0.9: ${r.failing.join(', ') || 'none'}`)
  .join('\n');

const summary = `# Lighthouse summary (measured, not estimated)

## Method and caveats (read first)

- Scores come from a headless Chrome in a sandbox container with a SOFTWARE-rendered (SwiftShader) WebGL stack. They are lab numbers, not field data.
- Runs per cell: ${RUNS}${RUNS < 3 ? ' (a single run or fewer than 3: variance is unknown, treat +/- several points as noise)' : ' (median reported)'}.
- Throttling is simulated (mobile preset: 4x CPU slowdown, slow 4G; desktop preset: no CPU slowdown), not applied.
- In software-renderer mode the site defers the 3D scene until the first trusted user input (or 15 s). The Lighthouse run does not exercise the full 3D scene, so the index results do NOT describe the full 3D experience. Real-GPU Core Web Vitals are unmeasured.
- Served from a local static server over HTTP on loopback with the generated \`_headers\` applied (so CSP problems would surface as console errors).
- "prod" = SITE_MODE=production build (indexable, SEO category meaningful). "demo" = SITE_MODE=demo build (noindex + X-Robots-Tag): the "is-crawlable" audit is EXPECTED to fail there, which caps its SEO score on purpose.
- Date: ${new Date().toISOString()}. Lighthouse ${lhVersion}, ${chrome.version}.

## Results

${table}

## Audits below 0.9 (top 8 per cell)

${notes || 'None.'}

Raw reports: \`docs/lighthouse/<build>-<page>-<device>.report.html|json\`. Reproduce: \`npm run lighthouse\`.
`;
await writeFile(path.join(OUT, 'SUMMARY.md'), summary);
console.log(`[lh] wrote ${path.relative(root, path.join(OUT, 'SUMMARY.md'))}`);
