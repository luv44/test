// OWNER: 3D & Animation. Procedural, tileable CanvasTextures. No downloaded assets.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter, ClampToEdgeWrapping } from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const LAT = 256;
const lattice = (() => { const r = rng(1337), a = new Float32Array(LAT * LAT); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
const sm = (t) => t * t * (3 - 2 * t);
/** tileable value noise; x,y in lattice units, period p (integer): tiles every p. */
export function tnoise(x, y, p, q = p) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const x0 = ((xi % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((yi % q) + q) % q, y1 = (y0 + 1) % q;
  const a = lattice[(y0 & 255) * LAT + (x0 & 255)], b = lattice[(y0 & 255) * LAT + (x1 & 255)];
  const c = lattice[(y1 & 255) * LAT + (x0 & 255)], d = lattice[(y1 & 255) * LAT + (x1 & 255)];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** tileable fbm over uv in 0..1 with base frequency f (integer). */
export function fbm(u, v, f, oct = 4) {
  let s = 0, amp = 0.5, tot = 0, ff = f;
  for (let i = 0; i < oct; i++) { s += amp * tnoise(u * ff, v * ff, ff); tot += amp; amp *= 0.5; ff *= 2; }
  return s / tot;
}

function makeCanvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }

/** per-pixel painter: fn(u,v,x,y) -> [r,g,b] 0..1 */
function pixels(size, fn) {
  const c = makeCanvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = fn(x / size, y / size, x, y), i = (y * size + x) * 4;
    d[i] = Math.min(255, o[0] * 255); d[i + 1] = Math.min(255, o[1] * 255); d[i + 2] = Math.min(255, o[2] * 255); d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => sm(clamp01((x - a) / (b - a)));

export function toTexture(canvas, { srgb = true, aniso = 4, repeat = true } = {}) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = srgb ? SRGBColorSpace : '';
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping; else t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true;
  return t;
}

// ---------- paint functions (return canvas) ----------
export const paint = {
  crust(size) { // seared crust with faint grill marks and rendered fat flecks
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 6, 5), n2 = fbm(u + .3, v + .7, 14, 3);
      let c = mix3([0.2, 0.08, 0.03], [0.5, 0.22, 0.08], n);
      c = mix3(c, [0.5, 0.27, 0.11], ss(0.66, 0.85, n2) * 0.3);
      const g = ((u + v) * 3) % 1, d = Math.abs(g - 0.5);
      const mark = (1 - ss(0.08, 0.15, d)) * (0.55 + 0.45 * fbm(u, v, 20, 2)) * ss(0.2, 0.45, fbm(u + .2, v + .6, 4, 3));
      c = mix3(c, [0.03, 0.012, 0.006], mark * 0.97);
      const fleck = ss(0.78, 0.9, fbm(u + .1, v, 32, 2));
      return mix3(c, [0.7, 0.5, 0.3], fleck * 0.12 * (1 - mark));
    });
  },
  meatCut(size) { // cross-section: dark crust ring, grey-brown band, pink centre, marbling
    return pixels(size, (u, v) => {
      const dx = (u - 0.5) / 0.5, dy = (v - 0.5) / 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) + (fbm(u, v, 5, 3) - 0.5) * 0.18;
      let c = mix3([0.46, 0.15, 0.14], [0.6, 0.24, 0.21], fbm(u, v, 4, 4));
      const m = ss(0.58, 0.72, fbm(u + .5, v + .2, 7, 4));
      const m2 = ss(0.66, 0.8, fbm(u, v + .4, 15, 3));
      c = mix3(c, [0.82, 0.6, 0.5], clamp01(m * 0.4 + m2 * 0.3));
      c = mix3(c, [0.58, 0.36, 0.30], ss(0.62, 0.86, r) * 0.9);
      c = mix3(c, [0.22, 0.10, 0.05], ss(0.86, 0.96, r));
      return c;
    });
  },
  ceramicDark(size) {
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 4, 3), s = fbm(u, v, 96, 1);
      let c = mix3([0.055, 0.055, 0.06], [0.1, 0.095, 0.095], n);
      c = mix3(c, [0.45, 0.4, 0.34], ss(0.9, 0.94, s) * 0.35);
      return c;
    });
  },
  slate(size) {
    return pixels(size, (u, v) => {
      const n = fbm(u * 1, v * 6, 4, 4) , s = fbm(u, v, 48, 2);
      let c = mix3([0.09, 0.105, 0.12], [0.2, 0.22, 0.235], n);
      c = mix3(c, [0.4, 0.42, 0.43], ss(0.8, 0.9, s) * 0.3);
      return c;
    });
  },
  walnut(size) {
    return pixels(size, (u, v) => {
      const warp = tnoise(u * 3, v * 3, 3) * 0.5;
      const long = tnoise(u * 2, (v + warp * 0.08) * 48, 2, 48), fine = tnoise(u * 4, v * 180, 4, 180), ring = tnoise(u * 2, v * 10, 2, 10);
      let c = mix3([0.12, 0.06, 0.032], [0.30, 0.165, 0.08], clamp01(long * 0.5 + fine * 0.3 + ring * 0.35));
      return mix3(c, [0.06, 0.03, 0.016], ss(0.65, 0.95, fbm(u, v, 3, 3)) * 0.5);
    });
  },
  planks(size) { // wide-plank walnut floor, 6 boards along v, per-board tint, dark seams
    const boards = 6;
    return pixels(size, (u, v) => {
      const bi = Math.floor(v * boards), bf = v * boards - bi;
      const tint = 0.75 + 0.5 * ((Math.sin(bi * 78.233) * 43758.5453) % 1 + 1) % 1;
      const along = ((Math.sin(bi * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const grain = tnoise(u * 3 + along * 7, bf * 40, 40) * 0.6 + fbm((u + along) % 1, v, 6, 3) * 0.4;
      let c = mix3([0.14, 0.07, 0.035], [0.34, 0.185, 0.09], grain);
      c = [c[0] * tint, c[1] * tint, c[2] * tint];
      const seam = 1 - ss(0.0, 0.035, Math.min(bf, 1 - bf));
      const joint = Math.abs(((u * 2 + along) % 1) - 0.0) < 0.004 ? 0.6 : 0;
      return mix3(c, [0.02, 0.012, 0.008], clamp01(seam * 0.9 + joint));
    });
  },
  linen(size) {
    return pixels(size, (u, v) => {
      const w = 0.5 + 0.5 * Math.sin(u * 128 * Math.PI * 2) * Math.sin(v * 128 * Math.PI * 2);
      const slub = tnoise(u * 2, v * 64, 64) * 0.5 + tnoise(u * 64, v * 2, 64) * 0.5;
      const k = 0.86 + 0.08 * w + 0.06 * slub;
      return [0.93 * k, 0.89 * k, 0.80 * k];
    });
  },
  brick(size) { // 4 bricks across, 12 rows per tile
    const cols = 4, rows = 12;
    return pixels(size, (u, v) => {
      const ri = Math.floor(v * rows), off = (ri % 2) * 0.5;
      const uu = (u * cols + off), bi = Math.floor(uu), bf = uu - bi, vf = v * rows - ri;
      const id = (bi * 7 + ri * 13) % 17 / 17;
      const mortar = Math.min(bf, 1 - bf) < 0.045 || Math.min(vf, 1 - vf) < 0.1;
      const n = fbm(u, v, 12, 4);
      if (mortar) return mix3([0.34, 0.31, 0.27], [0.45, 0.42, 0.37], n);
      let c = mix3([0.30, 0.12, 0.085], [0.52, 0.24, 0.15], id * 0.7 + n * 0.5);
      return mix3(c, [0.12, 0.07, 0.05], ss(0.65, 0.9, fbm(u, v, 30, 2)) * 0.5);
    });
  },
  plaster(size) {
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 3, 5);
      return mix3([0.50, 0.45, 0.39], [0.72, 0.66, 0.57], n);
    });
  },
  marble(size) { // zinc/marble counter
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 3, 4), vein = 1 - Math.abs(Math.sin((u * 3 + n * 2.2 + v * 2) * Math.PI)) ;
      let c = mix3([0.62, 0.62, 0.6], [0.85, 0.85, 0.82], n);
      c = mix3(c, [0.28, 0.29, 0.3], ss(0.93, 0.995, vein) * 0.75);
      return c;
    });
  },
  appleSkin(size) { // v: 0 top pole -> 1 bottom pole of a flattened sphere
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 8, 3);
      const skin = ss(0.34, 0.46, v) * (1 - ss(0.54, 0.66, v));
      let flesh = mix3([0.97, 0.88, 0.62], [0.88, 0.7, 0.4], ss(0.1, 0.34, v) * 0.7 + n * 0.2);
      const edgeRed = mix3([0.55, 0.07, 0.06], [0.78, 0.18, 0.08], n);
      let c = mix3(flesh, edgeRed, skin);
      const caramel = ss(0.55, 0.8, fbm(u, v, 5, 3)) * (1 - skin);
      return mix3(c, [0.62, 0.3, 0.08], caramel * 0.7);
    });
  },
  pastry(size) {
    return pixels(size, (u, v) => {
      const n = fbm(u, v, 5, 4), l = 0.5 + 0.5 * Math.sin((v * 22 + n * 4) * Math.PI);
      let c = mix3([0.5, 0.28, 0.1], [0.82, 0.55, 0.24], n * 0.7 + l * 0.3);
      return mix3(c, [0.28, 0.12, 0.04], ss(0.7, 0.92, fbm(u, v, 12, 3)) * 0.5);
    });
  },
  cauliflower(size) {
    return pixels(size, (u, v) => { const n = fbm(u, v, 24, 3); return mix3([0.9, 0.86, 0.72], [0.97, 0.94, 0.84], n); });
  },
  fineBump(size) { return pixels(size, (u, v) => { const n = fbm(u, v, 24, 3); return [n, n, n]; }); },
  glow(size = 128) {
    const c = makeCanvas(size), x = c.getContext('2d'), h = size / 2;
    const g = x.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size); return c;
  },
  shadow(size = 128) {
    const c = makeCanvas(size), x = c.getContext('2d'), h = size / 2;
    const g = x.createRadialGradient(h, h, size * 0.12, h, h, h);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size); return c;
  },
};

export const tick = () => new Promise((r) => setTimeout(r));
