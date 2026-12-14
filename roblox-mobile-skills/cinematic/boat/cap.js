// Three.js caption layer: a transparent orthographic scene with one textured plane; the 2D canvas texture holds the captions + subscribe button.
import * as THREE from 'three';
import { WORDS, CHUNKS } from './data.js';
const W = 1080, H = 1920, PI = Math.PI;
const ss = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const cl = x => Math.max(0, Math.min(1, x));
const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g = c2.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
const tex = new THREE.CanvasTexture(c2); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = true; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, blending: THREE.NoBlending, toneMapped: false });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
const clean = s => s.replace(/["“”]/g, '').toUpperCase();
function caption(t) {
  let ci = -1; for (let i = 0; i < CHUNKS.length; i++) if (CHUNKS[i][0] <= t + 0.02) ci = i; if (ci < 0) return;
  const [c0, c1, idx] = CHUNKS[ci]; if (t > c1 + 0.6 && (ci + 1 >= CHUNKS.length || CHUNKS[ci + 1][0] > t + 0.6)) return;
  const words = idx.map(i => WORDS[i]); let act = 0; words.forEach((w, i) => { if (w[0] <= t) act = i; });
  let px = 96; const meas = () => { g.font = `900 ${px}px InterB, Arial Black, sans-serif`; return words.map(w => g.measureText(clean(w[2])).width); };
  let ws = meas(), gap = 46, tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1); while (tot > W - 90) { px -= 4; ws = meas(); tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1); }
  let x = (W - tot) / 2; const y = 1390; g.textBaseline = 'middle'; g.lineJoin = 'round';
  words.forEach((w, i) => { const age = Math.max(0, t - w[0]), s = i === act ? 1.04 + 0.2 * Math.pow(Math.max(0, 1 - age / 0.2), 2) : 1;
    g.save(); g.translate(x + ws[i] / 2, y); g.scale(s, s); g.textAlign = 'center'; g.lineWidth = 24; g.strokeStyle = '#121218'; g.strokeText(clean(w[2]), 0, 0); g.fillStyle = i === act ? '#ffd21f' : '#ffffff'; g.fillText(clean(w[2]), 0, 0); g.restore(); x += ws[i] + gap; });
}
function subscribe(t) {
  const t0 = 25.0; if (t < t0 || t > 29.3) return; const a = cl((t - t0) / 0.25) * (1 - cl((t - 29.0) / 0.3));
  const press = t > 26.45 && t < 26.65 ? 0.94 : 1, red = t > 26.55; const w = 450, h = 100, x = W / 2 - w / 2 + 40, y = 150;
  g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(press * (1 + 0.04 * ss(a)), press * (1 + 0.04 * ss(a))); g.translate(-w / 2, -h / 2);
  g.fillStyle = red ? '#d92b2b' : '#ff3d3d'; g.strokeStyle = '#121218'; g.lineWidth = 9; g.beginPath(); g.roundRect(0, 0, w, h, 26); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 46px InterB, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(red ? 'SUBSCRIBED' : 'SUBSCRIBE', w / 2, h / 2 + 3); g.restore();
  const bx = x - 80, by = y + h / 2, ring = t > 28.4 ? Math.sin((t - 28.4) * 30) * Math.max(0, 1 - (t - 28.4) / 0.9) * 0.55 : 0;
  g.save(); g.globalAlpha = a; g.translate(bx, by - 14); g.rotate(ring); g.fillStyle = '#ffd21f'; g.strokeStyle = '#121218'; g.lineWidth = 7; g.beginPath(); g.moveTo(-30, 30); g.quadraticCurveTo(-30, -33, 0, -33); g.quadraticCurveTo(30, -33, 30, 30); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 39, 10, 0, PI); g.fill(); g.stroke(); g.restore();
}
window.renderCap = t => { g.clearRect(0, 0, W, H); caption(t); subscribe(t); tex.needsUpdate = true; renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); };
document.fonts.load('900 60px InterB').then(() => { window.ready = true; });
