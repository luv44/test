// ======================= PARK SHOTS (Milo and the Lost Umbrella, 16:9) =======================
for (const k of ['day', 'gold', 'atk']) skyTex[k] = skyRain;
const PM = {
  rain: { hemi: [0xb9cbe0, 0x4e565f, 1.25], sun: [0xcfdcf0, 0.9, [10, 22, 14]], fog: [0x9aa6b6, 25, 130], exp: 1.0 },
  sun: { hemi: [0xfff4dc, 0x6c8d4c, 1.15], sun: [0xffefc0, 2.5, [-14, 26, 18]], fog: [0xd2e8f6, 50, 240], exp: 1.12 },
};
const sunAt = t => t < 38.9 ? 1 : t < 41.0 ? 1 - ss((t - 38.9) / 2.1) : t < 66.5 ? 0 : ss((t - 66.5) / 2.0);
const rainAt = t => t < 41.86 ? 0 : t < 64.8 ? ss((t - 41.86) / 2.2) : 1 - ss((t - 64.8) / 2.3);
function applyMood(t, cx, cz) {
  const k = sunAt(t), a = PM.rain, b = PM.sun, c = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
  hemi.color.copy(c(a.hemi[0], b.hemi[0])); hemi.groundColor.copy(c(a.hemi[1], b.hemi[1])); hemi.intensity = lerp(a.hemi[2], b.hemi[2], k);
  sun.color.copy(c(a.sun[0], b.sun[0])); sun.intensity = lerp(a.sun[1], b.sun[1], k);
  const p = [0, 1, 2].map(i => lerp(a.sun[2][i], b.sun[2][i], k)); sun.target.position.set(cx, 0, cz); sun.position.set(cx + p[0], p[1], cz + p[2]);
  scene.fog.color.copy(c(a.fog[0], b.fog[0])); scene.fog.near = lerp(a.fog[1], b.fog[1], k); scene.fog.far = lerp(a.fog[2], b.fog[2], k);
  renderer.toneMappingExposure = lerp(a.exp, b.exp, k); sky2.material.opacity = k; scene.background = null; rim.intensity = 0;
  const rb = ss((t - 66.5) / 2.0) * 0.55; rainbow.children.forEach(m => m.material.opacity = rb); shine.material.opacity = lerp(0.2, 0.34, k);
}
function updateRip2(t, cx, cz, amt) { ripples.forEach((m, i) => { const ph = (t * (0.9 + hash(i + 70) * 0.8) + hash(i + 71)) % 1; m.visible = amt > 0.02; m.position.set(cx + (hash(i + 72) - 0.5) * 14, 0.07, cz + (hash(i + 73) - 0.5) * 8); const s = 0.1 + ph * 0.5; m.scale.set(s, s, s); m.material.opacity = (1 - ph) * 0.5 * amt; }); }
const MZ = 10.6;                                // Milo's walking line
const skip = t => ({ ...walk(t, 0.9, 11), y: Math.abs(Math.sin(t * 11)) * 0.12 });
const slump = t => ({ ...walk(t, 0.3, 6), tx: 0.12, hx: 0.4, y: Math.abs(Math.sin(t * 6)) * 0.02 });
const showMilo = (x, z, ry, pose, face, y = 0) => { put(milo, x, y, z, ry); milo.pose(pose); milo.face(face); return milo; };
const handOf = (r, i = 1) => { r.root.updateMatrixWorld(true); return wp(r.hands[i]); };
const holdUmb = (r, open = 0, scale = 1) => { const h = handOf(r, 1); showUmb(h.x, h.y - 0.1, h.z, 0, open, scale, 0.15); };
const happy = { eyes: 'happy', mouth: 'smile', blush: true };
const S = []; const shot = (t0, t1, fn) => S.push({ t0, t1, fn });
const bx = (x0, y0, z0, x1, y1, z1) => ptsBox([[x0, y0, z0], [x1, y1, z1]]);
const umbOnBench = () => { umb.visible = true; umb.position.set(-1.0, 1.0, 9.05); umb.rotation.set(0, 0, -PI / 2); umb.scale.setScalar(1); umb.userData.closed.visible = true; umb.userData.open.visible = false; };

// 1 "It was a sunny day, and I was happy."
shot(0, 3.22, (u, t, k) => { const x = lerp(-9, -2.4, k); showMilo(x, MZ, PI / 2, skip(t), happy); umbOnBench();
  return { cam: mv(bx(x - 3, 0, 7.5, x + 8, 5, 11), k, { yaw: -0.3, pitch: 0.1, fov: 40 }, { yaw: 0.15, pitch: 0.08, fov: 40 }, 1) }; });
// 2 "Then I saw something strange."
shot(3.22, 6.18, (u, t, k) => { showMilo(-2.4, MZ, lerp(PI / 2, 2.1, ss(k * 1.5)), { hx: -0.1, aLz: 0.07 }, { eyes: 'wide', mouth: 'o', brow: 'up', lx: 0, ly: 0 }); umbOnBench();
  return { cam: mv(bx(-4.5, 0, 8.5, 2.5, 4.2, 11.5), k, { yaw: PI - 0.5, pitch: 0.08, fov: 38 }, { yaw: PI - 0.3, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 3 "A little red umbrella, all alone on a bench."
shot(6.18, 10.53, (u, t, k) => { umbOnBench(); showMilo(-2.8, MZ + 0.5, 2.1, { hx: 0.1 }, { eyes: 'normal', mouth: 'smile' });
  return { cam: mv(bx(-2.3, 0, 8.6, 2.2, 2.3, 9.6), k, { yaw: PI - 0.55, pitch: 0.22, fov: 30 }, { yaw: PI + 0.25, pitch: 0.12, zoom: 0.92 }, 1) }; });
// 4 "I looked around. Nobody was there."
shot(10.53, 13.4, (u, t, k) => { umbOnBench(); showMilo(-1.5, MZ, 0, { hy: Math.sin(t * 2.4) * 0.8, aLz: 0.07 }, { eyes: 'normal', mouth: 'flat', brow: 'sad', lx: Math.sin(t * 2.4), ly: 0 });
  return { cam: mv(bx(-8, 0, 7, 6, 5, 12), k, { yaw: 0.25, pitch: 0.1, fov: 38 }, { yaw: -0.1, pitch: 0.08, zoom: 0.92 }, 1) }; });
// 5 "Whose umbrella is this? I asked."
shot(13.4, 16.36, (u, t, k) => { umbOnBench(); showMilo(-1.5, MZ, 0, { hx: 0.1, hz: Math.sin(t * 2) * 0.08 }, { eyes: 'normal', mouth: t < 15.5 ? talkM(t) : 'smile', brow: 'up' });
  const b = new THREE.Box3().union(headBox(milo)).expandByScalar(0.9); return { cam: mv(b, k, { yaw: 0.2, pitch: 0.05, fov: 30 }, { yaw: 0.05, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 6a "A pigeon looked at me."
const pigeonAt = (t, x, face) => { pigeon.visible = true; pigeon.position.set(x, 0, 11.2); pigeon.rotation.set(0, PI + face, 0); pigeon.userData.head.rotation.set(0, 0, Math.sin(t * 5) * 0.25); pigeon.position.y = Math.abs(Math.sin(t * 7)) * 0.03; };
shot(16.36, 17.99, (u, t, k) => { umbOnBench(); showMilo(2.2, MZ + 0.4, PI / 2, { hx: 0.45, tx: 0.2 }, { eyes: 'normal', mouth: 'smile', brow: 'up' }); pigeonAt(t, 4.6, 0.3);
  return { cam: mv(bx(1.0, 0, 9.5, 5.2, 3.8, 12), k, { yaw: 0.45, pitch: 0.08, fov: 34 }, { yaw: 0.3, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 6b "It did not know either."
shot(17.99, 19.94, (u, t, k) => { umbOnBench(); showMilo(2.2, MZ + 0.4, PI / 2, { hx: 0.1, aLz: 0.7, aRz: 0.7, hz: 0.1 }, { eyes: 'normal', mouth: 'wavy', brow: 'sad' }); pigeonAt(t, 4.6, 0.3); pigeon.userData.head.rotation.y = Math.sin(t * 12) * 0.9;
  if (t > 19.5) { pigeon.position.y += (t - 19.5) * 6; }
  return { cam: mv(bx(1.0, 0, 9.5, 5.2, 3.8, 12), k, { yaw: 0.3, pitch: 0.08, fov: 34 }, { yaw: 0.2, pitch: 0.08, zoom: 0.95 }, 1) }; });
// 7 "So I picked it up. I had to find the owner."
shot(19.94, 23.72, (u, t, k) => {
  const pick = ss((t - 20.2) / 0.8), x = t < 21.6 ? -1.2 : lerp(-1.2, 5.0, ss((t - 21.6) / 2.1)), walking = t >= 21.6;
  const pose = walking ? { ...walk(t, 0.7, 10), aRx: -0.2 } : { aRx: lerp(-1.2, -0.3, pick), tx: lerp(0.35, 0.1, pick), hx: 0.2 };
  showMilo(x, MZ, walking ? PI / 2 : 0.6, pose, { eyes: 'normal', mouth: 'flat', brow: 'angry' });
  const h = handOf(milo, 1); if (pick < 1 && !walking) { const bp = new V3(-1.0, 1.0, 9.05); showUmb(lerp(bp.x, h.x, pick), lerp(bp.y, h.y - 0.1, pick), lerp(bp.z, h.z, pick), 0, 0, 1, lerp(1.2, 0.15, pick)); } else holdUmb(milo);
  return { cam: mv(bx(x - 3.5, 0, 8, x + 5, 4.6, 12), k, { yaw: 0.3, pitch: 0.08, fov: 38 }, { yaw: 0.45, pitch: 0.08, fov: 38 }, 1) }; });
// extras: idle positions, overridable per shot
const EXPOS = { ice: [10.5, 8.5], old: [19, 9.15], boy: [27, 10.2] };
function runner(t, name, r, x0, z0) { const q = (t - 45.82) * 7.5; if (q < 0 || t > 49.4) return false; put(r, x0 + q, 0, z0, PI / 2); r.pose({ ...run(t, 1.1, 14), y: Math.abs(Math.sin(t * 14)) * 0.07 }); r.face({ eyes: 'wide', mouth: 'open', brow: 'up' }); return true; }
function extras(t) {
  if (t >= 45.82 && t < 49.4) { runner(t, 'ice', iceMan, 10.5, 8.5); const ro = runner(t, 'old', oldMan, 19, 9.6); if (ro) { const h = wp(oldMan.head); paper.visible = true; paper.position.set(h.x, h.y + 0.9, h.z); paper.rotation.set(-0.3, PI / 2, 0); } const rb = runner(t, 'boy', boy, 27, 10.2); if (rb) { const h = handOf(boy, 0); ball.visible = true; ball.position.set(h.x, h.y, h.z + 0.2); } return; }
  if (t >= 49.4) return;
  put(iceMan, ...[EXPOS.ice[0], 0, EXPOS.ice[1]], 0); iceMan.pose({ aLz: 0.07, hz: Math.sin(t * 1.5) * 0.05 }); iceMan.face({ eyes: 'normal', mouth: 'smile' }); cart.visible = true;
  put(oldMan, EXPOS.old[0], 0, EXPOS.old[1], 0); oldMan.pose({ y: -0.25, lL: -1.45, lR: -1.45, tx: -0.03, hx: 0.12 }); oldMan.face({ eyes: 'half', mouth: 'flat' });
  paper.visible = true; paper.position.set(19, 2.45, 9.8); paper.rotation.set(-0.15, 0, 0);
  put(boy, EXPOS.boy[0], 0, EXPOS.boy[1], 0); const kk = Math.sin(t * 4); boy.pose({ lR: Math.max(0, kk) * 1.1, aLx: -kk * 0.5, aRx: kk * 0.5 }); boy.face({ eyes: 'happy', mouth: 'grin' });
  ball.visible = true; ball.position.set(27.3 + 0.7 * Math.max(0, kk), 0.5 + Math.abs(Math.sin(t * 4)) * 1.3, 11.2);
}
// 8a "I asked the ice cream man."
shot(23.72, 25.45, (u, t, k) => { const x = lerp(5.0, 8.3, ss(k)); showMilo(x, MZ, PI / 2, { ...walk(t, 0.7, 10), aRx: -0.2 }, { eyes: 'normal', mouth: 'smile' }); holdUmb(milo);
  return { cam: mv(bx(x - 2.5, 0, 7.8, 13, 5, 11.8), k, { yaw: 0.4, pitch: 0.08, fov: 36 }, { yaw: 0.2, pitch: 0.08, zoom: 0.95 }, 1) }; });
// 8b "Not mine, he said."
shot(25.45, 27.27, (u, t, k) => { showMilo(8.3, MZ, PI / 2, { tx: 0.08, hx: 0.3 }, { eyes: 'normal', mouth: 'smile', brow: 'sad' }); holdUmb(milo);
  const sh = t > 25.6 && t < 26.9; iceMan.pose({ aLz: sh ? 0.8 : 0.07, aRz: sh ? 0.8 : 0.07, hy: sh ? Math.sin(t * 10) * 0.5 : 0 }); iceMan.face({ eyes: 'normal', mouth: sh ? talkM(t) : 'frown', brow: 'sad' });
  return { cam: mv(bx(6.8, 0, 7.8, 12.6, 5.2, 11.5), k, { yaw: 0.35, pitch: 0.07, fov: 36 }, { yaw: 0.2, pitch: 0.07, zoom: 0.95 }, 1) }; });
// 9a "I asked the old man with the newspaper."
shot(27.27, 29.37, (u, t, k) => { const x = lerp(8.6, 16.3, ss(k)); showMilo(x, MZ, PI / 2, { ...walk(t, 0.8, 11), aRx: -0.2 }, { eyes: 'normal', mouth: 'smile' }); holdUmb(milo);
  return { cam: mv(bx(x - 3.5, 0, 7.8, x + 5.5, 5, 11.8), k, { yaw: 0.3, pitch: 0.08, fov: 38 }, { yaw: 0.15, pitch: 0.08 }, 1) }; });
// 9b "Not mine."
shot(29.37, 30.84, (u, t, k) => { showMilo(16.7, MZ, PI / 2, { tx: 0.08, hx: 0.3 }, { eyes: 'normal', mouth: 'smile', brow: 'sad' }); holdUmb(milo);
  const dn = ss((t - 29.4) / 0.3); paper.position.set(19, lerp(2.45, 1.5, dn), 9.8); paper.rotation.set(-0.15 - dn * 0.5, 0, 0);
  oldMan.face({ eyes: 'normal', mouth: t < 30.4 ? talkM(t) : 'frown', brow: 'sad' }); oldMan.pose({ y: -0.25, lL: -1.45, lR: -1.45, hx: 0.12, hy: Math.sin(t * 9) * 0.4 * (t < 30.4 ? 1 : 0) });
  return { cam: mv(bx(15.2, 0, 8.3, 21, 4.4, 11.6), k, { yaw: 0.3, pitch: 0.08, fov: 36 }, { yaw: 0.15, pitch: 0.08, zoom: 0.95 }, 1) }; });
// 10a "I asked the boy with the football."
shot(30.84, 32.71, (u, t, k) => { const x = lerp(17, 24.4, ss(k)); showMilo(x, MZ + 0.2, PI / 2, { ...walk(t, 0.8, 11), aRx: -0.2 }, { eyes: 'normal', mouth: 'smile' }); holdUmb(milo);
  return { cam: mv(bx(x - 3.5, 0, 8, x + 6.5, 5, 12.4), k, { yaw: 0.3, pitch: 0.08, fov: 38 }, { yaw: 0.15, pitch: 0.08 }, 1) }; });
// 10b "Not mine, sorry!"
shot(32.71, 34.65, (u, t, k) => { showMilo(24.6, MZ + 0.2, PI / 2, { tx: 0.08, hx: 0.3 }, { eyes: 'normal', mouth: 'smile', brow: 'sad' }); holdUmb(milo);
  boy.pose({ aLz: 0.8, aRz: 0.8, hz: 0.12 }); boy.face({ eyes: 'normal', mouth: t < 33.8 ? talkM(t) : 'frown', brow: 'sad' }); ball.position.set(27.0, 0.45, 11.4);
  return { cam: mv(bx(23, 0, 8.3, 29.6, 4.6, 12.2), k, { yaw: 0.3, pitch: 0.07, fov: 36 }, { yaw: 0.15, pitch: 0.07, zoom: 0.95 }, 1) }; });
// 11a "I was tired, and I was about to give up."
shot(34.65, 36.8, (u, t, k) => { const x = lerp(24.6, 23.0, ss(k)); showMilo(x, MZ + 0.3, -PI / 2 + 0.2, slump(t), { eyes: 'half', mouth: 'frown', brow: 'sad' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 1.1);
  return { cam: mv(bx(x - 2.5, 0, 8.5, x + 2.5, 4.2, 12.4), k, { yaw: 0.0, pitch: 0.08, fov: 34 }, { yaw: -0.25, pitch: 0.06, zoom: 0.95 }, 1) }; });
shot(36.8, 38.91, (u, t, k) => { showMilo(23.0, MZ + 0.3, 0.1, { tx: 0.1, hx: 0.45 + Math.sin(t * 2) * 0.03, y: 0 }, { eyes: 'half', mouth: 'frown', brow: 'sad' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 1.1);
  const b = new THREE.Box3().union(boxOf([milo])); b.min.y = 0.3; return { cam: mv(b, k, { yaw: 0.1, pitch: 0.05, fov: 32 }, { yaw: -0.1, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 12 "Then the sky turned grey."
shot(38.91, 41.86, (u, t, k) => { showMilo(23.0, MZ + 0.3, 0.1, { hx: lerp(0.3, -0.55, ss(k * 2)), tx: -0.05 }, { eyes: 'wide', mouth: 'o', brow: 'up' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  return { cam: camLerp({ pos: [20.8, 0.8, 17], look: [23, 4.2, 9], fov: 42 }, { pos: [21.6, 0.8, 17], look: [23.2, 5.6, 9], fov: 42 }, k, 1) }; });
// 13a "Drip. Drip. Drip."
shot(41.86, 43.6, (u, t, k) => { showMilo(23.0, MZ + 0.3, 0.1, { hx: 0.0, tx: 0.0 }, { eyes: (t * 3) % 1 < 0.08 ? 'closed' : 'wide', mouth: 'o', brow: 'up' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  const b = new THREE.Box3().union(headBox(milo)).expandByScalar(0.8); return { cam: mv(b, k, { yaw: 0.1, pitch: 0.05, fov: 28 }, { yaw: 0.0, pitch: 0.05, zoom: 0.92 }, 1) }; });
shot(43.6, 45.82, (u, t, k) => { showMilo(23.0, MZ + 0.3, 0.1, { hx: 0.3 }, { eyes: 'half', mouth: 'frown', brow: 'sad' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  return { cam: camLerp({ pos: [23.6, 0.4, 13.6], look: [23.1, 0.5, 10.6], fov: 34 }, { pos: [23.2, 1.2, 14.6], look: [23.0, 1.8, 10.6], fov: 36 }, k, 1) }; });
// 14a "The rain started, and everyone ran to find a place to hide."
shot(45.82, 47.9, (u, t, k) => { showMilo(23.0, MZ + 0.5, 0.1, { hx: 0.1, hy: Math.sin(t * 3) * 0.5 }, { eyes: 'wide', mouth: 'o', brow: 'up' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  return { cam: camLerp({ pos: [23, 4.0, 24], look: [23, 1.8, 9], fov: 58 }, { pos: [25, 3.4, 22], look: [24, 1.8, 9], fov: 56 }, k, 1) }; });
shot(47.9, 50.02, (u, t, k) => { showMilo(23.0, MZ + 0.5, 0.1 + Math.sin(t * 2) * 0.5, { hx: 0.1 }, { eyes: 'wide', mouth: 'wavy', brow: 'sad' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  const b = new THREE.Box3().union(boxOf([milo])); return { cam: mv(b, k, { yaw: 0.15, pitch: 0.06, fov: 34 }, { yaw: -0.1, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 15 "Then I saw her."
shot(50.02, 52.3, (u, t, k) => { showMilo(23.0, MZ + 0.5, lerp(0.1, 1.3, ss(k * 1.5)), { hx: 0.0 }, { eyes: 'wide', mouth: 'o', brow: 'up', lx: 1, ly: 0 }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5);
  const b = new THREE.Box3().union(headBox(milo)).expandByScalar(1.2); return { cam: mv(b, k, { yaw: 0.35, pitch: 0.05, fov: 32 }, { yaw: 0.15, pitch: 0.05, zoom: 0.93 }, 1) }; });
// 16 "A small girl stood under a tree, crying, with wet shoes."
const girlIdle = t => { put(girl, 36, 0, 9.6, 0); girl.pose({ hx: 0.35, aLx: -0.5, aRx: -0.5, aLz: 0.2, aRz: 0.2, tx: 0.05 }); girl.face({ eyes: 'closed', mouth: 'frown', brow: 'sad', tear: true }); puddle.material.opacity = 0.6; };
shot(52.3, 56.29, (u, t, k) => { showMilo(23.0, MZ + 0.5, 1.3, { hx: 0 }, { eyes: 'normal', mouth: 'o', brow: 'up' }); const h = handOf(milo, 1); showUmb(h.x, h.y - 0.9, h.z, 0, 0, 1, 0.5); girlIdle(t);
  return { cam: camLerp({ pos: [28.5, 2.0, 16.5], look: [36, 2.2, 9], fov: 40 }, { pos: [33.5, 1.8, 15.2], look: [36, 2.3, 9.4], fov: 32 }, k, 1) }; });
// 17 "I ran to her."
shot(56.29, 57.55, (u, t, k) => { const x = lerp(23.0, 33.8, ss(k)); showMilo(x, MZ, PI / 2, { ...run(t, 1.0, 14), y: Math.abs(Math.sin(t * 14)) * 0.07 }, { eyes: 'wide', mouth: 'open', brow: 'up' }); holdUmb(milo); girlIdle(t);
  return { cam: mv(bx(x - 3, 0, 8, 38, 5, 12), k, { yaw: 0.3, pitch: 0.08, fov: 40 }, { yaw: 0.15, pitch: 0.08 }, 1) }; });
// 18 "Is this yours?"
shot(57.55, 59.25, (u, t, k) => { showMilo(34.4, MZ - 0.2, PI / 2, { aRx: -1.1, aLx: -0.3, tx: 0.05 }, { eyes: 'normal', mouth: t < 58.4 ? talkM(t) : 'smile', brow: 'up' }); const h = handOf(milo, 1); showUmb(h.x + 0.2, h.y - 0.1, h.z, 0, 0, 1, 1.0);
  girlIdle(t); put(girl, 36.2, 0, 9.6, -PI / 2); girl.pose({ hx: -0.1, aLx: -0.2 }); girl.face({ eyes: 'wide', mouth: 'o', brow: 'up', tear: true });
  return { cam: mv(bx(32.6, 0, 8.6, 37.8, 4.4, 11.4), k, { yaw: 0.2, pitch: 0.06, fov: 34 }, { yaw: 0.05, pitch: 0.06, zoom: 0.95 }, 1) }; });
// 19 "She smiled and opened her umbrella."
shot(59.25, 62.45, (u, t, k) => { showMilo(34.8, MZ - 0.2, PI / 2, { aLz: 0.07, hz: 0.05 }, happy);
  put(girl, 36.2, 0, 9.6, -PI / 2 + 0.3 * ss((t - 60) / 0.6)); const up = ss((t - 60.0) / 0.7); girl.pose({ aRx: lerp(-0.7, -2.3, up), aLx: -0.2, hx: lerp(0.0, -0.12, up) }); girl.face({ eyes: 'happy', mouth: 'grin', blush: true });
  const open = ss((t - 60.4) / 0.35), h = handOf(girl, 1); showUmb(h.x, h.y - 0.1 + 0.2 * open, h.z, 0, open, 1, lerp(0.25, 0, open)); if (open > 0.5) umb.position.y = h.y;
  return { cam: mv(bx(32.6, 0, 7.6, 38.6, 6.0, 12), k, { yaw: 0.2, pitch: 0.08, fov: 36 }, { yaw: 0.05, pitch: 0.06, zoom: 0.97 }, 1) }; });
// 20 "There was room for two, so we walked home together."
shot(62.45, 66.82, (u, t, k) => { const x = lerp(35.2, 45.5, ss(k)); const wp0 = { ...walk(t, 0.5, 9), y: Math.abs(Math.sin(t * 9)) * 0.03 };
  showMilo(x, MZ - 0.5, PI / 2, { ...wp0, aRx: -0.2 }, happy); put(girl, x + 0.2, 0, MZ + 0.6, PI / 2); girl.pose({ ...wp0, aRx: -2.3, aRz: 0.15 }); girl.face(happy);
  const h = handOf(girl, 1); showUmb(h.x, h.y + 0.2, h.z, 0, 1, 1.15, 0); 
  return { cam: mv(bx(x - 3.5, 0, 7.5, x + 4.5, 6.2, 12.4), k, { yaw: 0.65, pitch: 0.1, fov: 40 }, { yaw: 0.35, pitch: 0.08, fov: 40 }, 1) }; });
// 21 "Small kindness always finds its way back." sun and rainbow
const pair = (t, wave) => { showMilo(44.3, MZ, 0.1, wave ? { aRx: -2.75, aRz: 0.28 + 0.4 * Math.sin(t * 9), y: Math.abs(Math.sin(t * 4.5)) * 0.04 } : { y: Math.abs(Math.sin(t * 4)) * 0.03 }, { eyes: 'happy', mouth: 'laugh', blush: true });
  put(girl, 46.5, 0, MZ + 0.1, -0.15); girl.pose(wave ? { aRx: -2.7, aRz: 0.28 + 0.4 * Math.sin(t * 9 + 1), y: Math.abs(Math.sin(t * 4.5 + 1)) * 0.04 } : { y: Math.abs(Math.sin(t * 4 + 1)) * 0.03 }); girl.face({ eyes: 'happy', mouth: 'laugh', blush: true });
  umb.visible = false; if (!wave) { const h = handOf(girl, 0); showUmb(h.x, h.y - 0.1, h.z, 0, 0, 0.9, 0.15); } };
shot(66.82, 70.43, (u, t, k) => { pair(t, false); return { cam: mv(bx(42.4, 0, 9, 48.8, 5.2, 11.6), k, { yaw: -0.15, pitch: 0.05, fov: 34 }, { yaw: 0.1, pitch: 0.08, zoom: 0.95 }, 1), fx: () => sunFx(t) }; });
// 22 subscribe
shot(70.43, 74.93, (u, t, k) => { pair(t, true); return { cam: mv(bx(42.4, 0, 9, 48.8, 5.6, 11.6), k, { yaw: 0.1, pitch: 0.06, zoom: 1.02, fov: 34 }, { yaw: -0.08, pitch: 0.06, zoom: 0.96 }, 1), fx: () => { sunFx(t); subscribeFx(t); } }; });
// 23 "More Milo stories are coming. See you next time!"
shot(74.93, 99, (u, t, k0) => { const k = cl((t - 74.93) / 2.7); pair(t, true); return { cam: camLerp({ pos: [45.4, 2.6, 19], look: [45.4, 2.4, 10], fov: 34 }, { pos: [43.4, 4.4, 27], look: [45.4, 3.4, 10], fov: 40 }, k, 1), fx: () => { sunFx(t); subscribeFx(t); } }; });

function glare() {}
function sunFx(t) { const a = sunAt(t) * 0.18; if (a < 0.01) return; const g = octx, gr = g.createRadialGradient(W * 0.9, 0, 10, W * 0.9, 0, H * 0.9); gr.addColorStop(0, `rgba(255,244,190,${a * 2})`); gr.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
function subscribeFx(t) {
  const t0 = 70.9; if (t < t0 || t > 77.2) return; const a = cl((t - t0) / 0.25) * (1 - cl((t - 76.9) / 0.3)), g = octx;
  const press = t > 72.0 && t < 72.2 ? 0.94 : 1, red = t > 72.1; const w = 292, h = 66, x = W - w - 40, y = 36;
  g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(press * (1 + 0.04 * ss(a)), press * (1 + 0.04 * ss(a))); g.translate(-w / 2, -h / 2);
  g.fillStyle = red ? '#d92b2b' : '#ff3d3d'; g.strokeStyle = '#121218'; g.lineWidth = 6; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 30px InterB, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(red ? 'SUBSCRIBED' : 'SUBSCRIBE', w / 2, h / 2 + 2); g.restore();
  const bx2 = x - 54, by = y + h / 2, ring = t > 74.02 ? Math.sin((t - 74.02) * 30) * Math.max(0, 1 - (t - 74.02) / 0.9) * 0.55 : 0;
  g.save(); g.globalAlpha = a; g.translate(bx2, by - 10); g.rotate(ring); g.fillStyle = '#ffd21f'; g.strokeStyle = '#121218'; g.lineWidth = 5; g.beginPath(); g.moveTo(-20, 20); g.quadraticCurveTo(-20, -22, 0, -22); g.quadraticCurveTo(20, -22, 20, 20); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 26, 7, 0, PI); g.fill(); g.stroke(); g.restore();
}
// ---------- frame loop ----------
const END = AUDIO_DUR, DUR = Math.round((AUDIO_DUR + 0.5) * 100) / 100;
window.SHOT_COUNT = S.length; window.SHOTS = S.map(s => [s.t0, Math.min(s.t1, END)]); window.DUR = DUR;
function draw(t) {
  T = t; octx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  if (t >= END) { octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); return; }
  const s = S.find(s => t >= s.t0 && t < s.t1) || S[S.length - 1];
  reset(); snail.visible = false; bigLeaf.visible = false; car.visible = false; carSpot.visible = false; carSpot.intensity = 0;
  umb.visible = false; pigeon.visible = false; paper.visible = false; ball.visible = false; puddle.material.opacity = 0; cart.visible = true;
  extras(t);
  const u = t - s.t0, k = cl(u / (Math.min(s.t1, END) - s.t0)); const r = s.fn(u, t, k);
  const look = r.cam.look; applyMood(t, look.x, look.z);
  const ra = rainAt(t); updateRain(t, look.x, look.z, ra); updateRip2(t, look.x, look.z, ra); updateSparkles(t, look.x, look.y, look.z, sunAt(t) * (t > 66.8 ? 1 : 0));
  winMats.forEach(m => m.color.set(0xffd98a).lerp(new THREE.Color(0xfff4dc), sunAt(t)));
  ACT.forEach((a, i) => { if (a.kind === 'human' && a.root.visible) a.head.rotation.z += Math.sin(t * 1.6 + i) * 0.02; });
  applyCam(r.cam); renderer.render(scene, camera);
  octx.drawImage(renderer.domElement, 0, 0, W, H); vignette(); r.fx && r.fx(); caption(t);
  if (t > END - 0.5) { octx.fillStyle = `rgba(0,0,0,${ss((t - (END - 0.5)) / 0.5)})`; octx.fillRect(0, 0, W, H); }
}
window.renderFrame = t => { draw(t); return out.toDataURL('image/jpeg', 0.92); };
document.fonts.load('900 60px InterB').then(() => { window.ready = true; });
