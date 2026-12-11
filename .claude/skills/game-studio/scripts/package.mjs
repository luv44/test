#!/usr/bin/env node
// Create deployment-ready ZIPs: release/<name>-<version>-web.zip and -youtube.zip (index.html at the zip root).
// Usage: package.mjs <game-dir|games/name> [--build]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { zipDirectory } from './lib/zip.mjs';
import { resolveGame } from './lib/game.mjs';

const args = process.argv.slice(2);
const game = resolveGame(args.find((a) => !a.startsWith('--')));
if (args.includes('--build')) execFileSync('npm', ['run', 'build:all'], { cwd: game, stdio: 'inherit' });

const pkg = JSON.parse(fs.readFileSync(path.join(game, 'package.json'), 'utf8'));
const out = path.join(game, 'release');
fs.rmSync(out, { recursive: true, force: true });
const sums = [], report = [];
for (const target of ['web', 'youtube']) {
    const dist = path.join(game, 'dist', target);
    if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error(`missing dist/${target}/index.html: run with --build`); process.exit(1); }
    const file = path.join(out, `${pkg.name}-${pkg.version}-${target}.zip`);
    const r = zipDirectory(dist, file);
    const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    sums.push(`${sha}  ${path.basename(file)}`);
    report.push({ target, zip: path.relative(process.cwd(), file), files: r.files, bytes: r.bytes });
}
fs.writeFileSync(path.join(out, 'SHA256SUMS'), sums.join('\n') + '\n');
console.log(JSON.stringify({ game: pkg.name, version: pkg.version, zips: report }, null, 2));
