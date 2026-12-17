// OWNER: 3D & Animation. Dev-only entry (never part of the production build).
//  capture.html            -> deterministic shots for scripts/capture.mjs (window.__capture)
//  capture.html?live       -> scroll-driven harness with fake [data-stage] sections to exercise the real runtime path
import { createExperience } from './index.js';
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('scene');
window.__captureReady = false;

if (params.has('live')) {
  document.body.style.cssText = 'margin:0;background:#0c0a08';
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:0';
  const mk = (stage, vh, opaque) => { const s = document.createElement('section'); if (stage) s.dataset.stage = stage; s.style.cssText = `height:${vh}vh;position:relative;z-index:1;${opaque ? 'background:#0c0a08' : ''}`; document.body.appendChild(s); };
  mk('hero', 100); mk('story', 100); mk('dishes', 320); mk(null, 100, true); mk('interior', 280); mk(null, 60, true);
  const reduced = params.has('reduced');
  createExperience({ canvas, reducedMotion: reduced, onProgress: (v) => { window.__progress = (window.__progress || []).concat(+v.toFixed(3)); } }).then((exp) => {
    window.__exp = exp; window.__live = { frames: 0, upd: [] };
    const loop = (t) => { const a = performance.now(); exp.update(t); window.__live.upd.push(performance.now() - a); window.__live.frames++; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.__exportGlb = async (i) => {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      const root = exp.dishRoots[i].clone(true);
      root.traverse((o) => { if (o.isMesh && o.material && o.material.map === null && o.material.type === 'MeshBasicMaterial') o.visible = false; });
      root.children = root.children.filter((c) => c.isGroup); // drop contact-shadow plane (not a real asset)
      root.visible = true; root.position.set(0, 0, 0); root.scale.setScalar(1);
      const buf = await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 512, onlyVisible: false });
      let bin = ''; const u8 = new Uint8Array(buf); for (let k = 0; k < u8.length; k += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000));
      return btoa(bin);
    };
    window.__captureReady = true;
  }).catch((e) => { window.__captureError = String((e && e.message) || e); });
} else {
  createExperience({ canvas, reducedMotion: true, onProgress: () => {}, capture: true }).then((exp) => {
    window.__exp = exp;
    window.__capture = (name, w, h) => { const info = exp.capture(name, w, h); return { ...info, data: canvas.toDataURL('image/png') }; };
    window.__exportGlb = async (i) => {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      const root = exp.dishRoots[i].clone(true);
      root.traverse((o) => { if (o.isMesh && o.material && o.material.map === null && o.material.type === 'MeshBasicMaterial') o.visible = false; });
      root.children = root.children.filter((c) => c.isGroup); // drop contact-shadow plane (not a real asset)
      root.visible = true; root.position.set(0, 0, 0); root.scale.setScalar(1);
      const buf = await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 512, onlyVisible: false });
      let bin = ''; const u8 = new Uint8Array(buf); for (let k = 0; k < u8.length; k += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000));
      return btoa(bin);
    };
    window.__captureReady = true;
  }).catch((e) => { window.__captureError = String((e && e.message) || e); });
}
