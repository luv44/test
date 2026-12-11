#!/usr/bin/env node
// Verify a game's builds and YouTube Playables SDK integration. Static checks only; the runtime
// SDK call order is covered by the game's own `npm test` (tests/smoke.mjs, mock SDK) via --smoke.
// Usage: verify.mjs <game> [--smoke] [--json]
// Exit code 1 if any check FAILs. "manual" items need a human (e.g. Google's Test Suite).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { listFiles } from './lib/zip.mjs';
import { resolveGame } from './lib/game.mjs';

const SDK_URL = 'www.youtube.com/game_api/v1';

export function verify(game, { smoke = false } = {}) {
    const checks = [];
    const add = (id, status, detail = '') => checks.push({ id, status, detail });
    const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);

    const webHtml = read(path.join(game, 'dist/web/index.html'));
    const ytHtml = read(path.join(game, 'dist/youtube/index.html'));
    add('web.build-exists', webHtml ? 'pass' : 'fail', webHtml ? '' : 'run: npm run build:all');
    add('youtube.build-exists', ytHtml ? 'pass' : 'fail', ytHtml ? '' : 'run: npm run build:all');

    if (webHtml) {
        add('web.no-sdk', webHtml.includes(SDK_URL) ? 'fail' : 'pass', 'browser build must not depend on the YouTube SDK');
        add('web.relative-paths', /(src|href)="https?:\/\/(?!$)/.test(webHtml.replace(/<!--[\s\S]*?-->/g, '')) ? 'fail' : 'pass', 'no absolute URLs in index.html');
        add('web.mobile-viewport', /name="viewport"[^>]*width=device-width/.test(webHtml) ? 'pass' : 'fail', 'responsive viewport meta tag');
    }
    if (ytHtml) {
        const scripts = [...ytHtml.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
        add('youtube.sdk-present', ytHtml.includes(SDK_URL) ? 'pass' : 'fail', SDK_URL);
        add('youtube.sdk-first-script', scripts[0]?.includes(SDK_URL) ? 'pass' : 'fail', 'SDK must be the first script on the page');
        const other = [...ytHtml.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.includes(SDK_URL));
        add('youtube.no-other-external-urls', other.length ? 'fail' : 'pass', other.join(', ') || 'only the SDK is external');
        add('youtube.relative-paths', /(?:src|href)="\//.test(ytHtml) ? 'fail' : 'pass', 'root-absolute paths break when hosted in a sub-path');
        const files = listFiles(path.join(game, 'dist/youtube'));
        const bytes = files.reduce((n, f) => n + fs.statSync(f.abs).size, 0);
        const MiB = 1048576;
        add('youtube.total-size', bytes < 250 * MiB ? 'pass' : 'fail', `${files.length} files, ${(bytes / MiB).toFixed(2)} MiB (limit: total < 250 MiB)`);
        add('youtube.file-count', files.length <= 8000 ? 'pass' : 'fail', `${files.length} files (limit 8000)`);
        const badNames = files.filter((f) => !/^[A-Za-z0-9_.\-\/]+$/.test(f.name));
        add('youtube.file-names', badNames.length ? 'fail' : 'pass', badNames.map((f) => f.name).slice(0, 3).join(', ') || 'only [A-Za-z0-9_.-] characters');
        const big = files.filter((f) => fs.statSync(f.abs).size >= 512 * 1024);
        add('youtube.large-files', big.length ? 'warn' : 'pass', big.length ? big.map((f) => `${f.name} ${(fs.statSync(f.abs).size / MiB).toFixed(1)} MiB`).join(', ') + ' (official guidance: individual files SHOULD stay under 512 KiB)' : 'every file under 512 KiB');
        add('youtube.initial-size', 'manual', "Initial download must be < 30 MiB: sum of the files index.html loads before gameReady; confirm in the Test Suite");
        // APIs the official requirements say a Playable must not rely on, or that YouTube may reject
        const jsFiles = files.filter((f) => f.name.endsWith('.js')).map((f) => [f.name, fs.readFileSync(f.abs, 'utf8')]);
        const scan = (re) => jsFiles.filter(([, t]) => re.test(t)).map(([n]) => n);
        const vis = scan(/visibilitychange|document\.hidden|document\.visibilityState/);
        add('youtube.no-page-visibility', vis.length ? 'warn' : 'pass', vis.join(', ') || 'no Page Visibility API (use SDK onPause/onResume)');
        const lang = scan(/navigator\.languages?\b/);
        add('youtube.no-navigator-language', lang.length ? 'warn' : 'pass', lang.join(', ') || 'no navigator.language');
        const risky = scan(/WebAssembly\.|\beval\(|new Function\(|new Worker\(/);
        add('youtube.no-wasm-eval-workers', risky.length ? 'warn' : 'pass', risky.join(', ') || 'no WebAssembly, eval, new Function or Worker in the shipped JS');
        add('youtube.no-wasm-files', files.some((f) => f.name.endsWith('.wasm')) ? 'warn' : 'pass', 'embedded WASM avoids separate .wasm requests');
    }

    // Source-level SDK integration.
    const srcFiles = fs.existsSync(path.join(game, 'src')) ? listFiles(path.join(game, 'src')).filter((f) => f.name.endsWith('.js')) : [];
    const src = srcFiles.filter((f) => !f.name.endsWith('YouTubePlayables.js')).map((f) => fs.readFileSync(f.abs, 'utf8')).join('\n');
    const uses = (re) => re.test(src);
    add('src.firstFrameReady', uses(/firstFrameReady\s*\(/) ? 'pass' : 'fail', 'call once the first frame is drawn');
    add('src.gameReady', uses(/gameReady\s*\(/) ? 'pass' : 'fail', 'call once the game is interactive, after firstFrameReady');
    add('src.pause-resume', uses(/setOnPause\s*\(|onPause\s*\(/) && uses(/setOnResume\s*\(|onResume\s*\(/) ? 'pass' : 'fail', 'pause and resume handlers');
    add('src.save-data', uses(/saveData\s*\(/) && uses(/loadData\s*\(/) ? 'pass' : 'warn', 'cloud save through the SDK instead of localStorage only');
    add('src.send-score', uses(/sendScore\s*\(/) ? 'pass' : 'warn', 'report scores if the game has them');
    add('src.audio', uses(/isAudioEnabled|setAudioChangeCallback|onAudioEnabledChange/) ? 'pass' : (uses(/\.sound\.|AudioContext|new Audio/) ? 'warn' : 'pass'), 'games with sound must respect the SDK audio setting');
    add('src.no-network', uses(/\bfetch\s*\(|XMLHttpRequest|WebSocket/) ? 'warn' : 'pass', 'avoid runtime network calls in the YouTube build');
    add('src.no-localstorage-in-youtube', uses(/localStorage/) && !uses(/__TARGET__/) ? 'warn' : 'pass', 'guard localStorage behind __TARGET__ === "web"');

    const hasTouch = uses(/pointerdown|touch|Controls\b|input\.on\(/);
    const hasKeys = uses(/keyboard|addKeys|createCursorKeys|Controls\b/);
    add('controls.touch', hasTouch ? 'pass' : 'warn', 'mobile touch/pointer input');
    add('controls.keyboard', hasKeys ? 'pass' : 'warn', 'desktop keyboard input');

    if (smoke) {
        if (!fs.existsSync(path.join(game, 'tests/smoke.mjs'))) add('runtime.smoke', 'fail', 'tests/smoke.mjs missing');
        else {
            try { execFileSync('node', ['tests/smoke.mjs'], { cwd: game, stdio: 'pipe', timeout: 240000 }); add('runtime.smoke', 'pass', 'mock-SDK lifecycle: firstFrameReady < gameReady, loadData, pause/resume, no errors'); }
            catch (e) { add('runtime.smoke', 'fail', String(e.stdout || e.message).split('\n').filter((l) => /FAIL|SKIP/.test(l)).join(' | ') || 'smoke test failed'); }
        }
    } else add('runtime.smoke', 'manual', 'run with --smoke (or npm test) for the mock-SDK lifecycle test');

    add('cert.test-suite', 'manual', "Run dist/youtube in Google's YouTube Playables Test Suite and review every reported SDK call");
    add('cert.policy', 'manual', 'Review the content/policy parts of the official certification requirements that cannot be checked automatically (no ads/payments, content rating, accessibility, real-device performance)');
    add('cert.metadata', 'manual', 'Prepare title, description, thumbnail and any rating/disclosure fields required at submission');
    return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
    const args = process.argv.slice(2);
    const game = resolveGame(args.find((a) => !a.startsWith('--')));
    const checks = verify(game, { smoke: args.includes('--smoke') });
    if (args.includes('--json')) console.log(JSON.stringify(checks, null, 2));
    else for (const c of checks) console.log(`${c.status.toUpperCase().padEnd(6)} ${c.id.padEnd(34)} ${c.detail}`);
    const fails = checks.filter((c) => c.status === 'fail').length;
    console.log(`\n${checks.filter((c) => c.status === 'pass').length} pass, ${fails} fail, ${checks.filter((c) => c.status === 'warn').length} warn, ${checks.filter((c) => c.status === 'manual').length} manual`);
    process.exit(fails ? 1 : 0);
}
