// OWNER: SEO & Performance specialist
// Usage: node scripts/optimize-images.mjs [--src=dir] [--out=dir] [--force] [--check]
// Reads <src>/*.png (default src/assets-src/captures) and writes <out>/<name>-<w>.{avif,webp}
// (default public/images) plus <out>/manifest.json. Widths 480/800/1200/1600, never upscaled.
import { readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const has = (k) => process.argv.includes(`--${k}`);
const SRC = path.resolve(root, arg('src', 'src/assets-src/captures'));
const OUT = path.resolve(root, arg('out', 'public/images'));
const WIDTHS = [480, 800, 1200, 1600];
const Q = { avif: 58, webp: 74 };
const kb = (n) => (n / 1024).toFixed(1) + ' kB';

let files = [];
try {
  files = (await readdir(SRC)).filter((f) => f.toLowerCase().endsWith('.png')).sort();
} catch {
  /* missing dir handled below */
}
if (!files.length) {
  console.log(`[images] No PNG sources in ${path.relative(root, SRC)}. Run the capture step first (npm run capture).`);
  process.exit(has('check') ? 1 : 0);
}

const sharp = (await import('sharp')).default;
await mkdir(OUT, { recursive: true });

const manifest = [];
let totalPng = 0;
let totalBest = 0;
let totalOut = 0;
let failed = false;

for (const file of files) {
  const name = path.basename(file, path.extname(file));
  const srcPath = path.join(SRC, file);
  const srcStat = await stat(srcPath);
  const meta = await sharp(srcPath).metadata();
  const widths = WIDTHS.filter((w) => w <= meta.width);
  if (!widths.length) widths.push(meta.width); // tiny source: keep native size
  if (meta.width < WIDTHS[WIDTHS.length - 1]) {
    console.log(`[images] ${name}: source is ${meta.width}px wide, widths above that are skipped (no upscaling).`);
  }
  totalPng += srcStat.size;
  let bestAvif = 0;

  for (const w of widths) {
    for (const fmt of ['avif', 'webp']) {
      const outFile = path.join(OUT, `${name}-${w}.${fmt}`);
      if (has('check')) {
        try {
          await stat(outFile);
        } catch {
          console.error(`[images] missing ${path.relative(root, outFile)}`);
          failed = true;
        }
        continue;
      }
      let fresh = false;
      if (!has('force')) {
        try {
          fresh = (await stat(outFile)).mtimeMs > srcStat.mtimeMs;
        } catch {
          fresh = false;
        }
      }
      let img = sharp(srcPath).resize({ width: w, withoutEnlargement: true }); // metadata is stripped by default
      img = fmt === 'avif' ? img.avif({ quality: Q.avif, effort: 5 }) : img.webp({ quality: Q.webp, effort: 5 });
      const info = fresh ? await sharp(outFile).metadata().then((m) => ({ width: m.width, height: m.height, size: null })) : await img.toFile(outFile);
      const size = info.size ?? (await stat(outFile)).size;
      manifest.push({ name, format: fmt, width: info.width, height: info.height, bytes: size, file: `${name}-${w}.${fmt}` });
      totalOut += size;
      if (fmt === 'avif' && w === widths[widths.length - 1]) bestAvif = size;
    }
  }
  totalBest += bestAvif;
  if (!has('check')) {
    console.log(`[images] ${name.padEnd(10)} ${meta.width}x${meta.height}  PNG ${kb(srcStat.size).padStart(10)}  -> AVIF@${widths[widths.length - 1]} ${kb(bestAvif).padStart(9)}`);
  }
}

if (has('check')) {
  console.log(failed ? '[images] check FAILED' : '[images] check ok');
  process.exit(failed ? 1 : 0);
}

await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify({ widths: WIDTHS, quality: Q, images: manifest }, null, 2) + '\n');
const pct = totalPng ? (100 * (1 - totalBest / totalPng)).toFixed(1) : '0';
console.log(`[images] ${files.length} sources, ${manifest.length} files written. PNG total ${kb(totalPng)}; largest AVIF per image ${kb(totalBest)} (${pct}% smaller); all variants ${kb(totalOut)}.`);
