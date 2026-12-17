// OWNER: 3D & Animation. Quality tiers + adaptive-resolution controller.
export const TIERS = {
  low: {
    name: 'low', dprCap: 1.15, dprMin: 0.7, shadows: false, antialias: false, texSize: 256, aniso: 2,
    floaters: 80, embers: 150, roomEmbers: 40, seg: 0.5, spots: 0, cubeEnv: 0, bokeh: 6, shadowMap: 0,
    tables: 4, bottles: 10,
  },
  medium: {
    name: 'medium', dprCap: 1.5, dprMin: 0.8, shadows: false, antialias: true, texSize: 512, aniso: 4,
    floaters: 220, embers: 450, roomEmbers: 100, seg: 0.8, spots: 2, cubeEnv: 64, bokeh: 10, shadowMap: 0,
    tables: 6, bottles: 24,
  },
  high: {
    name: 'high', dprCap: 2, dprMin: 1, shadows: true, antialias: true, texSize: 1024, aniso: 8,
    floaters: 400, embers: 900, roomEmbers: 180, seg: 1, spots: 3, cubeEnv: 128, bokeh: 14, shadowMap: 1024,
    tables: 7, bottles: 36,
  },
};

export function detectTier() {
  const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  const forced = q.get('tier');
  if (forced && TIERS[forced]) return forced;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const ua = nav.userAgent || '';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(ua);
  const mem = nav.deviceMemory || 8;
  const cores = nav.hardwareConcurrency || 8;
  const minSide = typeof screen !== 'undefined' ? Math.min(screen.width, screen.height) : 1080;
  if ((mobileUA || coarse) && (mem <= 4 || cores <= 4 || minSide < 500)) return 'low';
  if (mobileUA || coarse || minSide < 700) return 'medium';
  if (mem <= 4 || cores <= 2) return 'medium';
  return 'high';
}

/** Rolling frame-time monitor. Returns suggested action every `window` frames. */
export class AdaptiveQuality {
  constructor(window = 90) { this.win = window; this.n = 0; this.sum = 0; this.good = 0; this.bad = 0; }
  /** @returns {'down'|'up'|'degrade'|null} */
  push(dtMs) {
    if (dtMs > 250 || dtMs <= 0) return null; // tab switch / pause
    this.sum += dtMs; this.n++;
    if (this.n < this.win) return null;
    const avg = this.sum / this.n; this.n = 0; this.sum = 0;
    if (avg > 1000 / 40) { this.good = 0; this.bad++; return this.bad >= 3 ? 'degrade' : 'down'; }
    this.bad = 0;
    if (avg < 1000 / 56) { this.good++; if (this.good >= 4) { this.good = 0; return 'up'; } }
    else this.good = 0;
    return null;
  }
}

export const SOFT = { ...TIERS.low, name: 'low', software: true, dprCap: 0.6, dprMin: 0.45, floaters: 24, embers: 50, roomEmbers: 14, bokeh: 3, tables: 3, bottles: 6, texSize: 256 };

let _soft = null;
/** True for software / blocklisted renderers (SwiftShader, llvmpipe, Basic Render Driver...). ?software forces it, ?software=0 disables. */
export function isSoftwareRenderer() {
  if (_soft !== null) return _soft;
  const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  if (q.has('software')) return (_soft = q.get('software') !== '0');
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return (_soft = false);
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _soft = /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|basic render driver/i.test(r);
  } catch (e) { _soft = false; }
  return _soft;
}

/** Same check, but reuses an already created context (avoids a second, expensive context creation). */
export function isSoftwareGL(gl) {
  const f = new URLSearchParams(location.search);
  if (f.has('software')) return f.get('software') !== '0';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    return /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|basic render driver/i.test(r);
  } catch (e) { return false; }
}
