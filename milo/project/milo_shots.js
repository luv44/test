// ======================= MILO SHOTS =======================
for (const k of ['day', 'gold', 'atk']) skyTex[k] = skyRain;
const PM = {
  rain: { hemi: [0xb9cbe0, 0x4e565f, 1.25], sun: [0xcfdcf0, 0.9, [10, 22, 14]], fog: [0x9aa6b6, 18, 105], exp: 1.0 },
  sun: { hemi: [0xfff4dc, 0x6c8d4c, 1.15], sun: [0xffefc0, 2.5, [-14, 26, 18]], fog: [0xd2e8f6, 45, 220], exp: 1.12 },
};
const rainAt = t => 1 - ss((t - 13.4) / 1.5), sunAt = t => ss((t - 14.0) / 2.2);
function applyMood(t, cx, cz) {
  const k = sunAt(t), a = PM.rain, b = PM.sun, c = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
  hemi.color.copy(c(a.hemi[0], b.hemi[0])); hemi.groundColor.copy(c(a.hemi[1], b.hemi[1])); hemi.intensity = lerp(a.hemi[2], b.hemi[2], k);
  sun.color.copy(c(a.sun[0], b.sun[0])); sun.intensity = lerp(a.sun[1], b.sun[1], k);
  const p = [0, 1, 2].map(i => lerp(a.sun[2][i], b.sun[2][i], k)); sun.target.position.set(cx, 0, cz); sun.position.set(cx + p[0], p[1], cz + p[2]);
  scene.fog.color.copy(c(a.fog[0], b.fog[0])); scene.fog.near = lerp(a.fog[1], b.fog[1], k); scene.fog.far = lerp(a.fog[2], b.fog[2], k);
  renderer.toneMappingExposure = lerp(a.exp, b.exp, k); sky2.material.opacity = k; sky.visible = true; scene.background = null; rim.intensity = 0;
  rainbow.children.forEach(m => m.material.opacity = k * 0.5); shine.material.opacity = lerp(0.2, 0.34, k);
}
const SX = 6.4, SZ = 1.8;        // where the snail sits on the road
const TUFT = new V3(7.4, 0.1, 6.0);
const tired = t => ({ ...walk(t, 0.38, 6.2), y: Math.abs(Math.sin(t * 6.2)) * 0.035, hx: 0.3, tx: 0.1 });
const showMilo = (x, z, ry, pose, face, y = 0) => { put(milo, x, y, z, ry); milo.pose(pose); milo.face(face); return milo; };
const showSnail = (x, y, z, ry, t, eyes = 'normal') => { snail.visible = true; snail.position.set(x, y, z); snail.rotation.set(0, ry, 0); snail.scale.setScalar(1);
  snail.userData.hor.forEach((h, i) => { h.rotation.z = Math.sin(t * 2.6 + i * 1.7) * 0.16; h.rotation.x = Math.sin(t * 2.1 + i) * 0.14; }); snail.userData.face({ eyes, mouth: 'smile', k: 0.8 }); };
const showLeaf = (x, y, z, ry = 0, tiltX = 0, tiltZ = 0) => { bigLeaf.visible = true; bigLeaf.position.set(x, y, z); bigLeaf.rotation.set(tiltX, ry, tiltZ); };
// solve both arms (same x angle) so the middle of the hands lands on a world target (sagittal plane solver)
function reachHands(x, z, ry, pose, tgt) {
  let best = 0, bd = 1e9; const base = { ...pose };
  for (let a = -2.9; a <= 0.4; a += 0.05) { milo.pose({ ...base, aLx: a, aRx: a }); milo.root.updateMatrixWorld(true); const p = wp(milo.hands[0]).add(wp(milo.hands[1])).multiplyScalar(0.5); const d = p.distanceTo(tgt); if (d < bd) { bd = d; best = a; } }
  return { ...base, aLx: best, aRx: best, aLz: 0.2, aRz: 0.2 };
}
const handsMid = () => { milo.root.updateMatrixWorld(true); return wp(milo.hands[0]).add(wp(milo.hands[1])).multiplyScalar(0.5); };
const carX = t => t < 5.16 ? 62 : t < 6.1 ? lerp(62, 42, (t - 5.16) / 0.94) : t < 7.06 ? lerp(42, 28, (t - 6.1) / 0.96) : t < 8.55 ? lerp(28, 6.8, (t - 7.06) / 1.49) : lerp(6.8, -30, Math.min(1, (t - 8.55) / 1.1));
function showCar(t, on = true) { if (!on) return; const x = carX(t); car.visible = true; car.position.set(x, 0, 0.0); car.rotation.set(0, -PI / 2, 0); carSpot.visible = true; carSpot.intensity = 80; carSpot.position.set(x - 2.4, 1.0, 0); carSpot.target.position.set(x - 14, 0, 0.1); }

const calm = { eyes: 'normal', mouth: 'smile' };
const S = []; const shot = (t0, t1, fn) => S.push({ t0, t1, fn });

// 1 "It was a rainy day." wide establishing, Milo trudging in the rain
shot(0.00, 1.85, (u, t, k) => {
  const x = lerp(-0.6, 2.6, k); showMilo(x, SZ, PI / 2, tired(t), { eyes: 'half', mouth: 'flat', brow: 'sad' });
  return { cam: camLerp({ pos: [9.5, 1.9, 9.5], look: [1.0, 1.9, 1.8], fov: 40 }, { pos: [8.0, 1.7, 8.0], look: [2.2, 1.8, 1.8], fov: 38 }, k, 1) };
});
// 2 "I saw a tiny snail" - Milo stops and notices
shot(1.85, 3.49, (u, t, k) => {
  const x = lerp(2.6, 4.3, ss(k * 1.3)); const stop = ss((k - 0.35) / 0.4);
  const pose = lerpPose(tired(t), { hx: 0.55, tx: 0.2, aLz: 0.07 }, stop); showMilo(x, SZ, PI / 2, pose, { eyes: 'wide', mouth: 'o', brow: 'up', lx: 0.8, ly: 0.9 });
  showSnail(SX, 0, SZ, 0.3, t); showLeaf(SX + 0.9, 0.03, SZ + 0.45, 0.4);
  const b = ptsBox([[x - 1.6, 0, -0.5], [SX + 1.8, 3.8, 4]]);
  return { cam: mv(b, k, { yaw: 0.8, pitch: 0.1, zoom: 1.0, fov: 36 }, { yaw: 0.6, pitch: 0.06, zoom: 0.95 }, 1) };
});
// 3 "on the road." extreme close on the tiny snail, big green bigLeaf beside it
shot(3.49, 5.16, (u, t, k) => {
  showSnail(SX + k * 0.12, 0, SZ, 0.1, t); showLeaf(SX + 1.1, 0.03, SZ + 0.2, 0.5);
  const b = ptsBox([[SX - 0.5, 0, SZ - 0.4], [SX + 2.0, 0.9, SZ + 0.9]]);
  showMilo(4.3, SZ, PI / 2, { hx: 0.55, tx: 0.2 }, { eyes: 'wide', mouth: 'o', brow: 'up' });
  return { cam: mv(b, k, { yaw: 0.35, pitch: 0.1, zoom: 1.0, fov: 30 }, { yaw: 0.1, pitch: 0.16, zoom: 0.9 }, 1) };
});
// 4a "A car was coming!" low road-level cam, headlights far away and growing
shot(5.16, 6.1, (u, t, k) => {
  showSnail(SX + 0.12, 0, SZ, 0.1, t); showLeaf(SX + 1.1, 0.03, SZ + 0.2, 0.5); showCar(t);
  showMilo(4.3, SZ, PI / 2, { hx: 0.4, tx: 0.1 }, { eyes: 'wide', mouth: 'o', brow: 'up' });
  return { cam: camLerp({ pos: [3.4, 0.55, 3.1], look: [30, 1.3, 0.6], fov: 34 }, { pos: [3.6, 0.6, 3.0], look: [30, 1.5, 0.5], fov: 30 }, k, 1), fx: () => glare(t, 0.15 + 0.3 * k) };
});
// 4b Milo worried close-up
shot(6.1, 7.06, (u, t, k) => {
  showMilo(4.3, SZ, PI / 2, { hx: 0.15, hy: -0.35, tx: 0.05, hz: 0.06 }, { eyes: 'wide', mouth: 'wavy', brow: 'sad', sweat: true, lx: 1, ly: 0 }); showCar(t);
  showSnail(SX + 0.12, 0, SZ, 0.1, t); showLeaf(SX + 1.1, 0.03, SZ + 0.2, 0.5);
  const b = new THREE.Box3().union(headBox(milo)).expandByScalar(0.75);
  return { cam: shk(mv(b, k, { yaw: 0.95, pitch: 0.05, zoom: 1.0, fov: 30, roll: 0.06 }, { yaw: 0.8, pitch: 0.08, roll: -0.04 }, 1), 0.05), fx: () => glare(t, 0.35 + 0.35 * k) };
});
// 5a "I picked it up very gently." Milo steps in and kneels toward the snail
const LEAF_ROAD = new V3(SX + 1.1, 0.03, SZ + 0.2);
const kneelPose = { y: -0.45, lL: -1.2, lR: 0.7, tx: 0.55, hx: 0.25 };
shot(7.06, 8.4, (u, t, k) => {
  const x = lerp(4.3, 4.75, ss(k)); const p0 = { hx: 0.2, tx: 0.05 }; const kn = lerpPose(p0, kneelPose, ss(k * 1.1));
  const tgt = new V3(SX - 0.1, 0.55, SZ + 0.1); const pose = k < 0.15 ? kn : reachHands(x, SZ, PI / 2, kn, tgt);
  showMilo(x, SZ, PI / 2, { ...kn, aLx: lerp(0, pose.aLx ?? 0, ss(k * 1.2)), aRx: lerp(0, pose.aRx ?? 0, ss(k * 1.2)) }, { eyes: 'normal', mouth: 'smile', brow: 'sad' });
  showSnail(SX + 0.12, 0, SZ, 0.1, t); showLeaf(LEAF_ROAD.x, LEAF_ROAD.y, LEAF_ROAD.z, 0.5); showCar(t);
  const b = ptsBox([[x - 1.8, 0, -0.4], [SX + 2.2, 3.4, 4.0]]);
  return { cam: mv(b, k, { yaw: 0.7, pitch: 0.08, zoom: 1.0, fov: 34 }, { yaw: 0.55, pitch: 0.06, zoom: 0.92 }, 1) };
});
// 5b hands lift the snail on the bigLeaf while the car whooshes past behind
shot(8.4, 9.45, (u, t, k) => {
  const x = 4.75; const lift = ss(k * 1.1);
  const kn = lerpPose(kneelPose, { y: -0.12, lL: -0.3, lR: 0.2, tx: 0.35, hx: 0.3 }, lift);
  const tgt = new V3(lerp(SX - 0.1, 5.9, lift), lerp(0.55, 1.15, lift), lerp(SZ + 0.1, SZ + 0.05, lift)); const pose = reachHands(x, SZ, PI / 2, kn, tgt);
  showMilo(x, SZ, PI / 2, pose, { eyes: 'happy', mouth: 'smile', blush: true }); const hm = handsMid(); showCar(t);
  showLeaf(hm.x, hm.y + 0.05, hm.z, PI / 2); showSnail(hm.x, hm.y + 0.1, hm.z, PI / 2, t);
  const b = new THREE.Box3().union(headBox(milo)).union(ptsBox([[hm.x - 0.7, hm.y - 0.3, hm.z - 0.7], [hm.x + 0.9, hm.y + 0.5, hm.z + 0.7]]));
  return { cam: mv(b, k, { yaw: 0.65, pitch: 0.12, zoom: 1.05, fov: 32 }, { yaw: 0.45, pitch: 0.1, zoom: 1.0 }, 1) };
});
// 6 "I kept the rain off its shell." carrying the bigLeaf toward the grass, bent over it like a roof
shot(9.45, 11.71, (u, t, k) => {
  const z = lerp(SZ + 0.1, 4.5, k), x = lerp(4.75, 5.7, k); const pose = { ...walk(t, 0.28, 6.5), y: Math.abs(Math.sin(t * 6.5)) * 0.03, tx: 0.28, hx: 0.38 };
  const w = { ...pose, aLx: -1.45, aRx: -1.45, aLz: 0.2, aRz: 0.2 };
  showMilo(x, z, 0.1, w, { eyes: 'normal', mouth: 'smile', brow: 'sad' }); const hm = handsMid(); showLeaf(hm.x, hm.y + 0.05, hm.z, 0.1); showSnail(hm.x, hm.y + 0.1, hm.z, 0.1 + PI / 2 - PI / 2 * 0, t);
  const b = new THREE.Box3().union(boxOf([milo]));
  return { cam: mv(b, k, { yaw: -0.4, pitch: 0.1, zoom: 1.0, fov: 36 }, { yaw: -0.15, pitch: 0.12, zoom: 0.96 }, 1) };
});
// 7 "I put it on the grass." kneel and set the snail on the clover
shot(11.71, 13.65, (u, t, k) => {
  const x = 6.0, z = 4.55, ry = 0.78; const kn = lerpPose({ tx: 0.28, hx: 0.38 }, { y: -0.4, lL: -1.1, lR: 0.6, tx: 0.5, hx: 0.3 }, ss(k * 1.4));
  const tgt = new V3(lerp(6.6, 7.05, ss(k)), lerp(1.0, 0.35, ss(k * 1.2)), lerp(5.2, 5.75, ss(k))); const pose = reachHands(x, z, ry, kn, tgt);
  showMilo(x, z, ry, pose, { eyes: 'happy', mouth: 'smile', blush: true }); const hm = handsMid(); const down = ss((k - 0.55) / 0.35);
  const sx = lerp(hm.x, TUFT.x, down), sy = lerp(hm.y + 0.1, TUFT.y + 0.05, down), sz = lerp(hm.z, TUFT.z, down);
  showLeaf(hm.x + (down > 0 ? 0.0 : 0), hm.y + 0.05 + (k > 0.85 ? (k - 0.85) * 3 : 0), hm.z, ry); showSnail(sx, sy, sz, ry, t);
  const b = ptsBox([[x - 1.3, 0, z - 1.0], [TUFT.x + 1.0, 3.0, TUFT.z + 0.8]]);
  return { cam: mv(b, k, { yaw: -0.5, pitch: 0.1, zoom: 1.0, fov: 34 }, { yaw: -0.35, pitch: 0.08, zoom: 0.93 }, 1) };
});
// 8 "It looked at me and smiled." snail close-up, rain fading, sun breaking through
shot(13.65, 15.9, (u, t, k) => {
  showMilo(6.0, 4.55, 0.78, { ...kneelPose, aLx: -1.3, aRx: -1.3, y: -0.4 }, { eyes: 'happy', mouth: 'smile', blush: true });
  showSnail(TUFT.x, TUFT.y, TUFT.z, -PI / 2 + 0.25, t, t > 14.7 ? 'happy' : 'normal');
  const b = ptsBox([[TUFT.x - 0.6, 0, TUFT.z - 0.4], [TUFT.x + 0.6, 0.9, TUFT.z + 0.5]]);
  return { cam: mv(b, k, { yaw: 0.15, pitch: 0.05, zoom: 1.0, fov: 26 }, { yaw: -0.05, pitch: 0.1, zoom: 0.92 }, 1), fx: () => sunFx(t) };
});
// 9a rise from the snail to a standing Milo, rainbow behind
shot(15.9, 17.55, (u, t, k) => {
  const st = ss(k * 1.2); const pose = lerpPose({ ...kneelPose, aLx: -1.3, aRx: -1.3 }, { hx: -0.05 }, st);
  showMilo(6.0, 4.55, lerp(0.78, 0.1, st), pose, { eyes: 'happy', mouth: 'grin', blush: true }); showSnail(TUFT.x, TUFT.y, TUFT.z, -PI / 2 + 0.25, t, 'happy');
  return { cam: camLerp({ pos: [8.6, 0.55, 9.2], look: [7.2, 0.5, 6.0], fov: 34 }, { pos: [7.2, 1.7, 11.2], look: [6.2, 2.1, 4.6], fov: 36 }, k, 1), fx: () => sunFx(t) };
});
// 9b "Small kindness makes a big day." joyful medium shot
shot(17.55, 19.48, (u, t, k) => {
  const pose = { aLz: 0.12, aRz: 0.12, y: Math.abs(Math.sin(t * 5)) * 0.05, hz: Math.sin(t * 2) * 0.05 };
  showMilo(6.0, 4.55, 0.1 - k * 0.1, pose, { eyes: 'happy', mouth: 'laugh', blush: true }); showSnail(TUFT.x, TUFT.y, TUFT.z, -PI / 2 + 0.25, t, 'happy');
  const b = new THREE.Box3().union(boxOf([milo])).union(ptsBox([[TUFT.x - 0.4, 0, TUFT.z - 0.4], [TUFT.x + 0.5, 0.8, TUFT.z + 0.4]]));
  return { cam: mv(b, k, { yaw: -0.15, pitch: 0.06, zoom: 1.05, fov: 30 }, { yaw: 0.08, pitch: 0.04, zoom: 0.98 }, 1), fx: () => sunFx(t) };
});
// 10 subscribe: Milo waves at the camera
shot(19.48, 23.0, (u, t, k) => {
  const wv = { aRx: -2.75, aRz: 0.28 + 0.4 * Math.sin(t * 9), aLz: 0.1, y: Math.abs(Math.sin(t * 4.5)) * 0.04, hz: Math.sin(t * 2.2) * 0.06 };
  showMilo(6.0, 4.55, 0.0, wv, { eyes: 'happy', mouth: 'laugh', blush: true }); showSnail(TUFT.x, TUFT.y, TUFT.z, -PI / 2 + 0.25, t, 'happy');
  const b = new THREE.Box3().union(boxOf([milo])).union(ptsBox([[TUFT.x - 0.4, 0, TUFT.z - 0.4], [TUFT.x + 0.5, 0.8, TUFT.z + 0.4]])); b.max.y += 1.0;
  return { cam: mv(b, k, { yaw: -0.08, pitch: 0.05, zoom: 1.08, fov: 32 }, { yaw: 0.1, pitch: 0.08, zoom: 1.0 }, 1), fx: () => { sunFx(t); subscribeFx(t); } };
});
// 11 "More stories are coming." pull back wide, rainbow, wave goodbye
shot(23.0, 99, (u, t, k0) => {
  const k = cl((t - 23.0) / 2.44);
  const wv = { aRx: -2.75, aRz: 0.28 + 0.4 * Math.sin(t * 8), aLz: 0.1, y: Math.abs(Math.sin(t * 4.5)) * 0.03 };
  showMilo(6.0, 4.55, lerp(0, -0.3, k), wv, { eyes: 'happy', mouth: 'grin', blush: true }); showSnail(TUFT.x, TUFT.y, TUFT.z, -PI / 2 + 0.25, t, 'happy');
  return { cam: camLerp({ pos: [6.8, 2.0, 11.0], look: [6.4, 2.0, 4.8], fov: 36 }, { pos: [4.5, 3.8, 22.0], look: [5.8, 3.3, 4.2], fov: 40 }, k, 1), fx: () => { sunFx(t); subscribeFx(t); } };
});

function glare(t, a) { const g = octx, gr = g.createRadialGradient(W * 0.62, H * 0.44, 20, W * 0.62, H * 0.44, W * 0.9); gr.addColorStop(0, `rgba(255,248,200,${a})`); gr.addColorStop(1, 'rgba(255,248,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
function sunFx(t) { const a = sunAt(t) * 0.22; if (a < 0.01) return; const g = octx, gr = g.createRadialGradient(W * 0.9, 0, 10, W * 0.9, 0, H * 0.7); gr.addColorStop(0, `rgba(255,244,190,${a * 2})`); gr.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }

// ---------- subscribe overlay (no quotation characters anywhere) ----------
function subscribeFx(t) {
  const t0 = 19.62; if (t < t0 || t > 24.2) return; const a = cl((t - t0) / 0.25) * (1 - cl((t - 23.9) / 0.3)), g = octx;
  const press = t > 21.0 && t < 21.2 ? 0.94 : 1, red = t > 21.1; const w = 292, h = 66, x = W / 2 - w / 2 + 28, y = 78;
  g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(press * (1 + 0.04 * ss(a)), press * (1 + 0.04 * ss(a))); g.translate(-w / 2, -h / 2);
  g.fillStyle = red ? '#d92b2b' : '#ff3d3d'; g.strokeStyle = '#121218'; g.lineWidth = 6; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 30px InterB, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(red ? 'SUBSCRIBED' : 'SUBSCRIBE', w / 2, h / 2 + 2); g.restore();
  const bx = x - 54, by = y + h / 2, ring = t > 22.62 ? Math.sin((t - 22.62) * 30) * Math.max(0, 1 - (t - 22.62) / 0.9) * 0.55 : 0;
  g.save(); g.globalAlpha = a; g.translate(bx, by - 10); g.rotate(ring); g.fillStyle = '#ffd21f'; g.strokeStyle = '#121218'; g.lineWidth = 5; g.beginPath(); g.moveTo(-20, 20); g.quadraticCurveTo(-20, -22, 0, -22); g.quadraticCurveTo(20, -22, 20, 20); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 26, 7, 0, PI); g.fill(); g.stroke(); g.restore();
}

// ---------- frame loop ----------
const END = AUDIO_DUR, DUR = Math.round((AUDIO_DUR + 0.5) * 100) / 100;
window.SHOT_COUNT = S.length; window.SHOTS = S.map(s => [s.t0, Math.min(s.t1, END)]); window.DUR = DUR;
function draw(t) {
  T = t; octx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  if (t >= END) { octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); return; }
  const s = S.find(s => t >= s.t0 && t < s.t1) || S[S.length - 1];
  reset(); snail.visible = false; bigLeaf.visible = false; car.visible = false; carSpot.visible = false; carSpot.intensity = 0;
  const u = t - s.t0, k = cl(u / (Math.min(s.t1, END) - s.t0)); const r = s.fn(u, t, k);
  const look = r.cam.look; applyMood(t, look.x, look.z);
  const ra = rainAt(t); updateRain(t, look.x, look.z, ra); updateRipples(t, look.x, ra); updateSparkles(t, look.x, look.y, look.z, sunAt(t) * (t > 15.5 ? 1 : 0));
  winMats.forEach(m => m.color.set(0xffd98a).lerp(new THREE.Color(0xfff4dc), sunAt(t)));
  ACT.forEach((a, i) => { if (a.kind === 'human' && a.root.visible) a.head.rotation.z += Math.sin(t * 1.6 + i) * 0.02; });
  applyCam(r.cam); renderer.render(scene, camera);
  octx.drawImage(renderer.domElement, 0, 0, W, H); vignette(); r.fx && r.fx(); caption(t);
  if (t > END - 0.5) { octx.fillStyle = `rgba(0,0,0,${ss((t - (END - 0.5)) / 0.5)})`; octx.fillRect(0, 0, W, H); }
}
window.renderFrame = t => { draw(t); return out.toDataURL('image/jpeg', 0.92); };
document.fonts.load('900 60px InterB').then(() => { window.ready = true; });
