// OWNER: SEO & Performance specialist
// Usage: node scripts/build-report.mjs [distDir=dist]
// Prints raw / gzip / brotli sizes of every built asset and writes a section into docs/seo-performance.md
import { readdir, readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(root, process.argv[2] || 'dist');
const DOC = path.join(root, 'docs', 'seo-performance.md');
const START = '<!-- BUILD-REPORT:START -->';
const END = '<!-- BUILD-REPORT:END -->';

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}
const kb = (n) => (n / 1024).toFixed(1);
const compress = (buf) => ({
  gzip: zlib.gzipSync(buf, { level: 9 }).length,
  br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
});

try {
  await stat(dist);
} catch {
  console.error(`[report] ${dist} not found. Run npm run build first.`);
  process.exit(1);
}

const all = (await walk(dist)).map((f) => path.relative(dist, f).split(path.sep).join('/'));
const rows = [];
for (const rel of all) {
  const ext = path.extname(rel).toLowerCase();
  if (!['.js', '.css', '.html', '.woff2', '.glb', '.gltf', '.bin', '.ktx2', '.svg', '.json', '.webmanifest'].includes(ext)) continue;
  const buf = await readFile(path.join(dist, rel));
  const c = ['.woff2'].includes(ext) ? { gzip: buf.length, br: buf.length } : compress(buf); // already compressed
  rows.push({ rel, ext, raw: buf.length, ...c });
}
rows.sort((a, b) => b.br - a.br);

const sum = (list, k) => list.reduce((s, r) => s + r[k], 0);
const js = rows.filter((r) => r.ext === '.js');
const css = rows.filter((r) => r.ext === '.css');
const fonts = rows.filter((r) => r.ext === '.woff2');
const imgs = all.filter((f) => f.startsWith('images/') && /\.(avif|webp|png|jpe?g)$/.test(f));
let imgBytes = 0;
for (const f of imgs) imgBytes += (await stat(path.join(dist, f))).size;

const table = [
  '| File | Raw kB | Gzip kB | Brotli kB |',
  '|---|---:|---:|---:|',
  ...rows.filter((r) => ['.js', '.css', '.html'].includes(r.ext)).map((r) => `| ${r.rel} | ${kb(r.raw)} | ${kb(r.gzip)} | ${kb(r.br)} |`),
].join('\n');

const crit = js.filter((r) => !/assets\/three-/.test(r.rel));
const summary = [
  `- JS total: ${kb(sum(js, 'raw'))} kB raw, ${kb(sum(js, 'gzip'))} kB gzip, ${kb(sum(js, 'br'))} kB brotli`,
  `- JS excluding the three.js chunk (what loads before 3D): ${kb(sum(crit, 'raw'))} kB raw, ${kb(sum(crit, 'br'))} kB brotli`,
  `- CSS total: ${kb(sum(css, 'raw'))} kB raw, ${kb(sum(css, 'br'))} kB brotli`,
  `- Fonts (woff2, ${fonts.length} files in dist; browser downloads only the latin faces it needs): ${kb(sum(fonts, 'raw'))} kB`,
  `- Images (public/images, ${imgs.length} files): ${kb(imgBytes)} kB`,
].join('\n');

const stamp = new Date().toISOString().slice(0, 10);
const section = `${START}\n_Measured ${stamp} from \`${path.relative(root, dist) || '.'}\` by \`scripts/build-report.mjs\` (gzip level 9, brotli quality 11)._\n\n${table}\n\n${summary}\n${END}`;

console.log(table);
console.log('\n' + summary);

await mkdir(path.dirname(DOC), { recursive: true });
let doc = '';
try {
  doc = await readFile(DOC, 'utf8');
} catch {
  /* new file */
}
if (doc.includes(START) && doc.includes(END)) {
  doc = doc.slice(0, doc.indexOf(START)) + section + doc.slice(doc.indexOf(END) + END.length);
} else {
  doc += `\n\n## Build report\n\n${section}\n`;
}
await writeFile(DOC, doc);
console.log(`\n[report] updated ${path.relative(root, DOC)}`);
