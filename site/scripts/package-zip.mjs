// OWNER: SEO & Performance specialist
// Usage: node scripts/package-zip.mjs [--out=release]
// Pure-Node zip writer (no dependencies). Produces:
//   <out>/halden-and-rye-source.zip   source tree without node_modules, build outputs, .git, release/
//   <out>/halden-and-rye-deploy.zip   contents of dist/ (the demo build, ready for static hosting)
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(root, (process.argv.find((a) => a.startsWith('--out=')) || '--out=release').split('=')[1]);
const EXCLUDE_DIRS = new Set(['node_modules', 'dist', 'dist-prod', 'dist-lh', '.git', 'release', 'test-results', 'playwright-report', '.vite']);

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

async function walk(dir, base = dir, skip = true) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (skip && e.isDirectory() && EXCLUDE_DIRS.has(e.name)) continue;
    if (e.name === '.DS_Store') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, base, skip)));
    else if (e.isFile()) out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

async function makeZip(baseDir, files, target, prefix = '') {
  const parts = [];
  const central = [];
  let offset = 0;
  const date = new Date();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  for (const rel of files) {
    const data = await readFile(path.join(baseDir, rel));
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const name = Buffer.from(prefix + rel, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // utf-8 names
    local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, body);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(0x031e, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(useDeflate ? 8 : 0, 10);
    c.writeUInt16LE(dosTime, 12);
    c.writeUInt16LE(dosDate, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(body.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + body.length;
  }
  const cdSize = central.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdSize, 12);
  end.writeUInt32LE(offset, 16);
  await writeFile(target, Buffer.concat([...parts, ...central, end]));
  return (await stat(target)).size;
}

await mkdir(outDir, { recursive: true });
const srcFiles = await walk(root);
const srcSize = await makeZip(root, srcFiles, path.join(outDir, 'halden-and-rye-source.zip'), 'halden-and-rye/');
console.log(`[zip] source: ${srcFiles.length} files, ${(srcSize / 1048576).toFixed(2)} MB -> ${path.relative(root, outDir)}/halden-and-rye-source.zip`);

try {
  await stat(path.join(root, 'dist', 'index.html'));
  const distFiles = await walk(path.join(root, 'dist'), path.join(root, 'dist'), false);
  const distSize = await makeZip(path.join(root, 'dist'), distFiles, path.join(outDir, 'halden-and-rye-deploy.zip'));
  console.log(`[zip] deploy: ${distFiles.length} files, ${(distSize / 1048576).toFixed(2)} MB -> ${path.relative(root, outDir)}/halden-and-rye-deploy.zip`);
} catch {
  console.log('[zip] dist/ not built, skipped deploy zip (run npm run build first).');
}
