#!/usr/bin/env node
// Usage: node tests/run.mjs [--base http://localhost:4173 | --dist dist] [--only links,interactions,3d,console,layouts,a11y,perf]
import { ROOT, chromium, GL_ARGS, serve, results, record, ctx, allowedSeen, CONSOLE_ALLOW } from './lib.mjs';
import { execSync } from 'node:child_process';
import { existsSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const onlyArg = arg('suites', arg('only', ''));
const only = onlyArg ? onlyArg.split(',') : null;
const completed = []; const notRun = [];
const SUITES = ['links', 'interactions', '3d', 'console', 'layouts', 'a11y', 'perf'];
const FILES = { links: 'links', interactions: 'interactions', '3d': 'threed', console: 'console', layouts: 'layouts', a11y: 'a11y', perf: 'perf' };
const started = Date.now();
let srv;
if (arg('base')) { ctx.base = arg('base').replace(/\/$/, ''); ctx.dist = join(ROOT, arg('dist', 'dist')); }
else {
  const dist = join(ROOT, arg('dist', 'dist'));
  if (!argv.includes('--dist') && !argv.includes('--no-build')) { console.log('> npx vite build'); try { execSync('npx vite build', { cwd: ROOT, stdio: 'inherit' }); } catch (e) { console.error('BUILD FAILED'); record('build', 'vite build succeeds', 'fail', String(e.message).slice(0, 300), { owner: 'SEO' }); } }
  if (!existsSync(join(dist, 'index.html'))) { record('build', 'dist/index.html exists', 'fail', 'no build output at ' + dist, { owner: 'SEO' }); finish(); process.exit(1); }
  ctx.dist = dist; const s = await serve(dist); srv = s.srv; ctx.base = s.url;
}
console.log('Testing', ctx.base);
const browser = await chromium.launch();
const glBrowser = await chromium.launch({ args: GL_ARGS });
const versions = { chromium: browser.version(), node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`, cpus: os.cpus().length + 'x ' + os.cpus()[0]?.model, mem: Math.round(os.totalmem() / 1e9) + ' GB' };
const mods = {};
async function runSuite(s) {
  console.log(`\n=== suite: ${s}`);
  const t0 = Date.now();
  try { const m = await import(`./suites/${FILES[s]}.mjs`); mods[s] = m; await m.default(browser, glBrowser); }
  catch (e) { record(s, 'suite crashed', 'fail', (e.stack || e.message).split('\n').slice(0, 4).join(' / '), { owner: 'QA' }); }
  mods[s] = { ...(mods[s] || {}), ms: Date.now() - t0 };
  completed.push(s); finish(true); // incremental write: a stopped run still leaves valid results
}
// Two parallel lanes (4 cores) to fit the time budget; perf runs alone at the end so its timings are not skewed.
const want = (x) => !only || only.includes(x);
for (const s of SUITES) if (!want(s)) notRun.push(s);
const laneA = ['links', 'interactions', 'console', 'a11y'].filter(want), laneB = ['3d', 'layouts'].filter(want);
const seq = async (l) => { for (const s of l) await runSuite(s); };
await Promise.all([seq(laneA), seq(laneB)]);
if (want('perf')) await runSuite('perf');
await browser.close(); await glBrowser.close(); srv?.close();
finish(false);

function finish(partial = false) {
  const total = Date.now() - started;
  const by = {}; for (const r of results) { by[r.suite] ||= { pass: 0, fail: 0, warn: 0, skip: 0, info: 0 }; by[r.suite][r.status]++; }
  const T = Object.values(by).reduce((a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; }, {});
  const manual = existsSync(join(ROOT, 'tests/manual-findings.json')) ? JSON.parse(readFileSync(join(ROOT, 'tests/manual-findings.json'), 'utf8')) : [];
  const out = { date: new Date().toISOString(), base: ctx.base, env: { ...versions, webgl: 'SwiftShader (software) via ANGLE', gl_args: GL_ARGS }, durationMs: total, runState: partial ? 'IN PROGRESS / STOPPED EARLY' : (SUITES.every((x) => completed.includes(x)) ? 'COMPLETE' : 'PARTIAL (subset of suites selected)'), suitesCompleted: completed.slice(), suitesNotRun: SUITES.filter((x) => !completed.includes(x)), totals: T, bySuite: by, allowListedConsolePatterns: CONSOLE_ALLOW.map((a) => ({ pattern: a.re.source, why: a.why, seen: allowedSeen.get(a.re.source) || 0 })), results, manualFindings: manual, perf: mods.perf?.perfData, axe: mods.a11y?.axeSummary, screenshots: mods.layouts?.shotIndex };
  writeFileSync(join(ROOT, 'tests/results.json'), JSON.stringify(out, null, 1));
  writeReport(out);
  if (partial) return;
  console.log('\n' + '='.repeat(70)); console.log('SUITE'.padEnd(14) + 'PASS'.padStart(6) + 'FAIL'.padStart(6) + 'WARN'.padStart(6) + 'SKIP'.padStart(6) + 'INFO'.padStart(6));
  for (const [s, v] of Object.entries(by)) console.log(s.padEnd(14) + String(v.pass).padStart(6) + String(v.fail).padStart(6) + String(v.warn).padStart(6) + String(v.skip).padStart(6) + String(v.info).padStart(6));
  console.log('TOTAL'.padEnd(14) + String(T.pass || 0).padStart(6) + String(T.fail || 0).padStart(6) + String(T.warn || 0).padStart(6) + String(T.skip || 0).padStart(6) + String(T.info || 0).padStart(6));
  console.log(`\n${(total / 1000).toFixed(0)}s. Report: docs/test-results.md  JSON: tests/results.json`);
  process.exitCode = (T.fail || 0) ? 1 : 0;
}

function writeReport(o) {
  const L = []; const T = o.totals;
  L.push('# Test results: Halden & Rye demo site', '', `Generated by \`node tests/run.mjs\` on ${o.date}. Real results only; nothing in this file is hand-edited except the "Manual visual review" section, which comes from \`tests/manual-findings.json\`.`, '');
  L.push(`**Run state: ${o.runState}.** Suites completed: ${o.suitesCompleted.join(', ') || 'none'}. Suites not run: ${o.suitesNotRun.join(', ') || 'none'}.`, '');
  L.push('## Environment', '', `- Target: \`${o.base}\` (production build, \`dist/\`, gzip-enabled static server)`, `- Browser: Chromium ${o.env.chromium} via Playwright (headless), Node ${o.env.node}`, `- Host: ${o.env.os}, ${o.env.cpus}, ${o.env.mem}`, `- WebGL: **software only (SwiftShader via ANGLE)**, flags \`${o.env.gl_args.join(' ')}\``, `- Run time: ${(o.durationMs / 1000).toFixed(0)} s`, '');
  L.push('## Summary', '', '| Suite | Pass | Fail | Warn | Skip | Info |', '|---|---:|---:|---:|---:|---:|');
  for (const [s, v] of Object.entries(o.bySuite)) L.push(`| ${s} | ${v.pass} | ${v.fail} | ${v.warn} | ${v.skip} | ${v.info} |`);
  L.push(`| **Total** | **${T.pass || 0}** | **${T.fail || 0}** | **${T.warn || 0}** | **${T.skip || 0}** | **${T.info || 0}** |`, '', '`warn` = advisory (guideline-level, not a hard failure). `skip` = could not be evaluated (reason given).', '');
  const sec = (title, st) => { const rs = o.results.filter((r) => r.status === st); if (!rs.length) return; L.push(`## ${title} (${rs.length})`, ''); const g = {}; rs.forEach((r) => (g[r.owner || 'unassigned'] ||= []).push(r)); for (const [ow, a] of Object.entries(g)) { L.push(`### ${ow}`, ''); a.forEach((r) => L.push(`- **${r.suite} :: ${r.name}**${r.viewport ? ` [${r.viewport}]` : ''}${r.url ? ` ${r.url}` : ''}${r.shot ? ` (screenshot: ${r.shot})` : ''}  \n  ${r.detail.replace(/\n/g, ' ')}`)); L.push(''); } };
  sec('Failures', 'fail'); sec('Warnings', 'warn'); sec('Skipped', 'skip');
  if (o.manualFindings?.length) { L.push('## Manual visual review (screenshots inspected by the QA engineer)', ''); for (const m of o.manualFindings) L.push(`- **[${m.severity}] ${m.owner}** ${m.title}: ${m.detail} (viewport ${m.viewport}; ${m.screenshot})`); L.push(''); }
  L.push('## Console allow-list', '', 'Only these patterns are tolerated; all other console errors/warnings fail the run.', '', '| Pattern | Reason | Times seen |', '|---|---|---:|'); o.allowListedConsolePatterns.forEach((a) => L.push(`| \`${a.pattern}\` | ${a.why} | ${a.seen} |`)); L.push('');
  if (o.perf) { L.push('## Performance (indicative only: software GL, headless, local server; Lighthouse is run separately by SEO)', '', '| Metric | ' + Object.keys(o.perf).filter((k) => typeof o.perf[k] === 'object' && !Array.isArray(o.perf[k]) && o.perf[k].fcp != null).join(' | ') + ' |', '|---|' + '---|'.repeat(Object.keys(o.perf).filter((k) => o.perf[k]?.fcp != null).length)); const ks = Object.keys(o.perf).filter((k) => o.perf[k]?.fcp != null); for (const [lab, f] of [['TTFB ms', 'ttfb'], ['FCP ms', 'fcp'], ['LCP ms', 'lcp'], ['CLS', 'cls'], ['Load event ms', 'load'], ['Requests', 'requests'], ['Total KB (transferred)', 'totalKB'], ['KB before three chunk', 'beforeWebglKB'], ['JS KB transferred', 'jsKB'], ['three chunk KB', 'threeKB'], ['Images KB', 'imagesKB'], ['Fonts KB', 'fontsKB'], ['Long tasks (count)', 'longTasksDuringLoadAndScroll'], ['Long task total ms', 'longTaskTotalMs'], ['JS heap MB', 'jsHeapMB']]) L.push(`| ${lab} | ${ks.map((k) => { const v = o.perf[k][f]; return typeof v === 'number' ? (Number.isInteger(v) ? v : +v.toFixed(2)) : v ?? 'n/a'; }).join(' | ')} |`); L.push('', `Initial JS (gz, excluding three chunk): ${o.perf.initialJsGz != null ? (o.perf.initialJsGz / 1024).toFixed(1) + ' KB' : 'n/a'}. JS files: ${(o.perf.jsFiles || []).map((f) => `${f.f} ${(f.gz / 1024).toFixed(1)} KB gz`).join(', ')}`, ''); }
  if (o.axe?.length) { L.push('## axe-core runs', '', '| Run | Violations | Incomplete (needs manual review) |', '|---|---:|---|'); o.axe.forEach((a) => L.push(`| ${a.label} | ${a.violations} | ${a.incomplete || '-'} |`)); L.push(''); }
  L.push('## Could NOT be tested here', '', '- Real-GPU frame rate and thermal behaviour (only SwiftShader software rendering is available; draw-call counts and relative render differences are measured, absolute fps is not).', '- Real screen readers (NVDA, JAWS, VoiceOver, TalkBack). Only the accessibility tree, ARIA wiring and axe-core rules are checked automatically.', '- Real mobile devices, real touch hardware, iOS Safari / WebKit and Firefox (Chromium only; device emulation approximates viewport, DPR and touch events).', '- Network throttling realism, real CDN/HTTP2 behaviour, cold-cache field data (CrUX).', '- Colour contrast of text over the live canvas is sampled from rendered pixels at fixed checkpoints, not every frame.', '- Voice control, switch access, forced-colours (Windows High Contrast) and OS text-size scaling.', '- Real form delivery: forms are demo-only by design; no booking/email backend exists to test.', '');
  L.push('## How to reproduce', '', '```', 'npm ci', 'node tests/run.mjs                 # builds with vite, serves dist, runs all suites', 'node tests/run.mjs --dist dist      # reuse an existing build', 'node tests/run.mjs --base http://localhost:4173   # test a running server', 'node tests/run.mjs --only links,a11y', '```', '', 'Raw data: `tests/results.json`. Screenshots: `docs/screenshots/{desktop,tablet,mobile,reduced,zoom,3d,a11y}/`.');
  mkdirSync(join(ROOT, 'docs'), { recursive: true }); writeFileSync(join(ROOT, 'docs/test-results.md'), L.join('\n'));
}
