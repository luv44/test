// ======================= MILO WORLD (appended after engine.js) =======================
town.visible = false; sky.visible = true;
const ss = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const cl = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const DEF = { yaw: 0, pitch: 0.1, zoom: 1, fov: 35, roll: 0 };
function mv(box, k, a, b = {}, hand = 0) {
  const q = ss(k), o = {};
  for (const key in DEF) { const va = a[key] ?? DEF[key], vb = b[key] ?? va; o[key] = va + (vb - va) * q; }
  if (hand) { o.yaw += Math.sin(T * 1.3) * 0.025 * hand; o.pitch += Math.sin(T * 1.7 + 1) * 0.018 * hand; }
  return fit(box, o);
}
function camLerp(a, b, k, hand = 0) { const q = ss(k); const pos = new V3(...a.pos).lerp(new V3(...b.pos), q), look = new V3(...a.look).lerp(new V3(...b.look), q);
  if (hand) { pos.x += Math.sin(T * 1.3) * 0.03 * hand; pos.y += Math.sin(T * 1.7) * 0.02 * hand; }
  return cam([pos.x, pos.y, pos.z], [look.x, look.y, look.z], lerp(a.fov ?? 40, b.fov ?? 40, q), lerp(a.roll ?? 0, b.roll ?? 0, q)); }
function shk(c, amp) { if (amp > 0) c.pos.add(new V3((hash(T * 97.3) - 0.5) * amp, (hash(T * 89.1 + 3) - 0.5) * amp, (hash(T * 83.7 + 7) - 0.5) * amp)); return c; }
const walk = (t, amp = 0.6, f = 9) => ({ lL: Math.sin(t * f) * amp, lR: -Math.sin(t * f) * amp, aLx: -Math.sin(t * f) * amp * 0.8, aRx: Math.sin(t * f) * amp * 0.8 });
const lerpPose = (a, b, k) => { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = lerp(a[key] ?? (key === 'aLz' || key === 'aRz' ? 0.07 : 0), b[key] ?? (key === 'aLz' || key === 'aRz' ? 0.07 : 0), k); return o; };

// ---------- sky (rain gray -> sunny blue, cross-faded), no textures from outside ----------
const skyRain = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#59647a'); gr.addColorStop(0.35, '#8693a6'); gr.addColorStop(0.5, '#b3bdc9'); gr.addColorStop(1, '#b3bdc9'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const skySun = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f9be8'); gr.addColorStop(0.35, '#86c8f4'); gr.addColorStop(0.5, '#d8f0fb'); gr.addColorStop(1, '#d8f0fb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
sky.material.map = skyRain; sky.material.needsUpdate = true;
const sky2 = new THREE.Mesh(new THREE.SphereGeometry(390, 32, 16), basic(0xffffff, { side: THREE.BackSide, fog: false, map: skySun, transparent: true, opacity: 0, depthWrite: false })); scene.add(sky2);
scene.fog = new THREE.Fog(0x9aa6b6, 20, 110);

// ---------- street ----------
const street = new THREE.Group(); scene.add(street);
const tex = (w, h, f) => { const t = canvasTex(w, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const asphaltT = tex(256, 256, (g, w) => { g.fillStyle = '#4a4f5a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},${0.04 + hash(i + 3) * 0.05})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * w, 2 + hash(i + 4) * 4, 2 + hash(i + 5) * 3); } });
asphaltT.repeat.set(30, 5);
const road = new THREE.Mesh(new THREE.PlaneGeometry(180, 9), new THREE.MeshToonMaterial({ color: 0xffffff, map: asphaltT, gradientMap: grad })); road.rotation.x = -PI / 2; road.position.set(0, 0.0, -1.5); road.receiveShadow = true; street.add(road);
const shine = new THREE.Mesh(new THREE.PlaneGeometry(180, 9), basic(0xcfe0f4, { transparent: true, opacity: 0.2, fog: true })); shine.rotation.x = -PI / 2; shine.position.set(0, 0.012, -1.5); street.add(shine);
const sideWalk = new THREE.Mesh(new THREE.PlaneGeometry(180, 1.6), toon(0xb9bcc2)); sideWalk.rotation.x = -PI / 2; sideWalk.position.set(0, 0.04, 3.8); sideWalk.receiveShadow = true; street.add(sideWalk);
const kerb = M(RB(180, 0.14, 0.2, 0.04), 0xd6d8dc, 0.01); kerb.position.set(0, 0.05, 3.0); street.add(kerb);
const grassM = new THREE.Mesh(new THREE.PlaneGeometry(180, 60), toon(0x6fb04e)); grassM.rotation.x = -PI / 2; grassM.position.set(0, 0.03, 34.6); grassM.receiveShadow = true; street.add(grassM);
const grassNear = new THREE.Mesh(new THREE.PlaneGeometry(180, 9), toon(0x6fb04e)); grassNear.rotation.x = -PI / 2; grassNear.position.set(0, 0.035, 8.8); grassNear.receiveShadow = true; street.add(grassNear);
const farWalk = new THREE.Mesh(new THREE.PlaneGeometry(180, 2), toon(0xb9bcc2)); farWalk.rotation.x = -PI / 2; farWalk.position.set(0, 0.04, -7.2); street.add(farWalk);
const farGrass = new THREE.Mesh(new THREE.PlaneGeometry(180, 60), toon(0x68a84b)); farGrass.rotation.x = -PI / 2; farGrass.position.set(0, 0.03, -38), street.add(farGrass);
for (let i = -12; i < 12; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.22), basic(0xf2e7a3)); d.rotation.x = -PI / 2; d.position.set(i * 5.2, 0.02, -1.6); street.add(d); }
// houses (box + roof + windows), colorful
const houseCols = [0xf08a7a, 0x8ec5e8, 0xf6d36b, 0xa4d98a, 0xd7a6e8, 0xf4b07a];
const winMats = [];
function house(x, z, ry, i) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const w = 7 + hash(i) * 3, h = 5 + hash(i + 1) * 2.5;
  const b = M(RB(w, h, 6, 0.2), houseCols[i % 6], 0.05); b.position.y = h / 2; g.add(b);
  const r = M(new THREE.ConeGeometry(w * 0.78, 3, 4), [0xb8473a, 0x5a6a8a, 0x7a5a3a][i % 3], 0.05); r.rotation.y = PI / 4; r.position.y = h + 1.5; r.scale.z = 0.8; g.add(r);
  const d = M(RB(1.3, 2.4, 0.3, 0.05), 0x6b4a3a, 0.03); d.position.set(0, 1.2, 3.05); g.add(d);
  for (const s of [-1, 1]) { const m = basic(0xffd98a); winMats.push(m); const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), m); wn.position.set(s * w * 0.28, h * 0.55, 3.03); g.add(wn); const fr = M(RB(1.8, 2.0, 0.12, 0.03), 0xffffff, 0.01); fr.position.set(s * w * 0.28, h * 0.55, 3.0); g.add(fr); }
  street.add(g); return g;
}
for (let i = 0; i < 9; i++) { house(-40 + i * 10.5, 40 + hash(i + 50) * 3, PI, i); house(-44 + i * 10.5, -20 - hash(i + 60) * 3, 0, i + 3); }
function tree2(x, z, s = 1) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); const t = M(new THREE.CylinderGeometry(0.28, 0.38, 2.6, 10), 0x7a5232, 0.04); t.position.y = 1.3; g.add(t); for (const [a, b, c, r, col] of [[0, 3.8, 0, 1.7, 0x4f9a43], [0.8, 3.2, 0.3, 1.2, 0x5aa84a], [-0.8, 3.3, -0.2, 1.3, 0x4a9040]]) { const f = M(SPH(r), col, 0.05); f.position.set(a, b, c); g.add(f); } street.add(g); return g; }
[[-26, 34], [30, 34], [-40, 34], [44, 34], [8, 34], [-14, -10], [10, -10], [30, -10], [-30, -10]].forEach(([x, z], i) => tree2(x, z, 0.9 + hash(i) * 0.4));
function lamp(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); const p = M(new THREE.CylinderGeometry(0.1, 0.14, 5.4, 8), 0x3a3f4a, 0.03); p.position.y = 2.7; g.add(p); const a = M(RB(1.4, 0.12, 0.12, 0.03), 0x3a3f4a, 0.01); a.position.set(-0.6, 5.4, 0); g.add(a); const l = new THREE.Mesh(SPH(0.3, 14), basic(0xfff2c4)); l.position.set(-1.25, 5.25, 0); g.add(l); street.add(g); }
[-30, -10, 30, 50].forEach(x => lamp(x + 2.5, 4.6));
// fences, flowers, bushes on near grass
for (let i = 0; i < 40; i++) { const c = [0xff6fa8, 0xffd34a, 0xffffff, 0xb07be8][i % 4]; const f = new THREE.Mesh(SPH(0.11, 8), toon(c)); const x = -20 + hash(i + 400) * 44, z = 5.6 + hash(i + 401) * 5; f.position.set(x, 0.22, z); street.add(f); const st = M(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), 0x3f8a3a, 0.005); st.position.set(x, 0.11, z); street.add(st); }
for (let i = 0; i < 14; i++) { const b = M(SPH(0.8 + hash(i + 440) * 0.5), 0x4f9a43, 0.04); b.position.set(-22 + i * 3.4 + hash(i) * 1.5, 0.5, 34 + hash(i + 441) * 1.5); b.scale.y = 0.75; street.add(b); }
// clover tuft where the snail is put
const tuft = new THREE.Group(); for (let i = 0; i < 18; i++) { const c = M(SPH(0.12, 8), 0x4f9a43, 0.01); const a = i / 18 * 2 * PI; c.position.set(Math.cos(a) * (0.2 + hash(i + 7) * 0.8), 0.1, Math.sin(a) * (0.2 + hash(i + 8) * 0.8)); c.scale.set(1.2, 0.4, 1.2); tuft.add(c); } tuft.position.set(7.4, 0.04, 6.0); street.add(tuft);

// ---------- rainbow (far background, appears with the sun) ----------
const rainbow = new THREE.Group();
['#ff4d4d', '#ff9a3d', '#ffe14a', '#6ee06e', '#4ab3ff', '#6a5cff', '#b45cff'].forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(46 - i * 1.5, 0.85, 8, 64, PI), basic(new THREE.Color(c), { transparent: true, opacity: 0, fog: false, depthWrite: false })); rainbow.add(m); });
rainbow.position.set(-14, -2, -170); scene.add(rainbow);

// ---------- raincoat Milo ----------
const milo = human({ name: 'milo', shirt: 0xffc81e, sleeve: 0xffc81e, pants: 0x3b5b8a, shoe: 0xd93a2b, hair: 0x6b3f1d, hairStyle: 'none', skin: 0xf1c27d });
{ // coat skirt, buttons, collar
  const sk = M(RB(1.12, 0.34, 0.66, 0.1), 0xffc81e); sk.position.set(0, -0.08, 0); milo.torso.add(sk);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(SPH(0.06, 8), toon(0x3a2a10)); b.position.set(0, 0.2 + i * 0.28, 0.3); milo.torso.add(b); }
  const hy = 0x3b3d46; for (const s of [1, -1]) { const st = M(RB(0.5, 0.1, 0.46, 0.04), hy, 0.01); st.position.set(0.74 * s, 0.24, 0); milo.torso.add(st); }
  // hood: dome on top and back, brim over the forehead, face stays free
  const hoodG = new THREE.Group(); milo.head.add(hoodG);
  const top = M(RB(1.0, 0.34, 1.0, 0.16), 0xffc81e, 0.03); top.position.set(0, 0.9, -0.02); hoodG.add(top);
  const back = M(RB(1.0, 0.95, 0.3, 0.14), 0xffc81e, 0.03); back.position.set(0, 0.5, -0.4); hoodG.add(back);
  for (const s of [1, -1]) { const side = M(RB(0.15, 0.9, 0.74, 0.07), 0xffc81e, 0.03); side.position.set(0.5 * s, 0.5, -0.06); hoodG.add(side); }
  const brim = M(RB(1.0, 0.1, 0.34, 0.04), 0xf0a900, 0.02); brim.position.set(0, 0.86, 0.44); hoodG.add(brim);
  for (const s of [-1, 1]) { const f = M(RB(0.22, 0.2, 0.2, 0.07), 0x6b3f1d); f.position.set(s * 0.22, 0.8, 0.4); f.rotation.z = -s * 0.2; hoodG.add(f); }
  milo.root.userData.hood = hoodG;
}
// ---------- snail ----------
const snail = new THREE.Group(); { const bodyM = 0xe0cf9f;
  const bd = M(RB(0.78, 0.17, 0.3, 0.08), bodyM, 0.012); bd.position.set(0, 0.1, 0); snail.add(bd);
  const hd = M(SPH(0.17, 14), bodyM, 0.012); hd.position.set(0.36, 0.2, 0); snail.add(hd);
  const sh = M(SPH(0.27, 18), 0xc77830, 0.014); sh.position.set(-0.08, 0.34, 0); sh.scale.set(1, 1, 0.82); snail.add(sh);
  for (const [r, s] of [[0.2, 0.9], [0.12, 0.7]]) { const tr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 20), toon(0x8a4a1c)); tr.position.set(-0.08, 0.34, 0.2); tr.scale.set(1, 1, 1); snail.add(tr); const tr2 = tr.clone(); tr2.position.z = -0.2; snail.add(tr2); }
  const hor = [];
  for (const z of [0.07, -0.07]) { const g = new THREE.Group(); g.position.set(0.4, 0.32, z); const st = M(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 6), bodyM, 0.008); st.position.y = 0.14; g.add(st); const bl = new THREE.Mesh(SPH(0.055, 8), toon(0x16161c)); bl.position.y = 0.3; g.add(bl); snail.add(g); hor.push(g); }
  const fs2 = faceSlot(0.26, 0.0, 0, '#e0cf9f'); fs2.mesh.position.set(0.53, 0.2, 0); fs2.mesh.rotation.y = PI / 2; snail.add(fs2.mesh);
  snail.userData = { hor, face: fs2.set };
  snail.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); }
snail.userData.face({ eyes: 'normal', mouth: 'smile', k: 0.8 });
scene.add(snail);
// ---------- bigLeaf ----------
const bigLeaf = new THREE.Group(); { const sh = new THREE.Shape(); sh.moveTo(-1.0, 0); sh.bezierCurveTo(-0.6, 0.75, 0.6, 0.75, 1.0, 0); sh.bezierCurveTo(0.6, -0.75, -0.6, -0.75, -1.0, 0);
  const lm = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), new THREE.MeshToonMaterial({ color: 0x3fa14a, gradientMap: grad, side: THREE.DoubleSide })); lm.rotation.x = -PI / 2; bigLeaf.add(lm);
  const vn = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.05), basic(0x2a7a35, { side: THREE.DoubleSide })); vn.rotation.x = -PI / 2; vn.position.y = 0.01; bigLeaf.add(vn); bigLeaf.scale.setScalar(0.85); }
scene.add(bigLeaf);
// ---------- car ----------
const car = new THREE.Group(); { const body = M(RB(2.3, 0.9, 5.0, 0.3), 0xd94a3d, 0.05); body.position.y = 0.85; car.add(body); const cab = M(RB(2.0, 0.8, 2.6, 0.3), 0xc83a30, 0.05); cab.position.set(0, 1.55, -0.3); car.add(cab);
  const gl = new THREE.Mesh(RB(2.02, 0.5, 2.2, 0.2), toon(0x9ad2f0)); gl.position.set(0, 1.58, -0.3); car.add(gl);
  for (const [x, z] of [[1.1, 1.5], [-1.1, 1.5], [1.1, -1.5], [-1.1, -1.5]]) { const w = M(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16), 0x1d1f26, 0.02); w.rotation.z = PI / 2; w.position.set(x, 0.45, z); car.add(w); }
  car.userData.lights = []; for (const s of [1, -1]) { const hl = new THREE.Mesh(SPH(0.24, 12), basic(0xfff6c8)); hl.position.set(0.7 * s, 0.95, 2.5); car.add(hl); car.userData.lights.push(hl); }
  const glowT = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,248,210,1)'); gr.addColorStop(0.25, 'rgba(255,240,170,0.55)'); gr.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  car.userData.glow = []; for (const s of [1, -1]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.position.set(0.7 * s, 0.95, 2.7); sp.scale.setScalar(3.2); car.add(sp); car.userData.glow.push(sp); }
  car.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
scene.add(car);
const carSpot = new THREE.SpotLight(0xfff0c0, 0, 40, 0.5, 0.5, 1.2); scene.add(carSpot, carSpot.target);

// ---------- rain (deterministic: position = f(time)) ----------
const RN = 1400;
const rainGeo = new THREE.BoxGeometry(0.016, 0.7, 0.016);
const rainMesh = new THREE.InstancedMesh(rainGeo, new THREE.MeshBasicMaterial({ color: 0xdfeeff, transparent: true, opacity: 0.55, fog: false, depthWrite: false }), RN);
rainMesh.frustumCulled = false; scene.add(rainMesh);
const dummy = new THREE.Object3D();
function updateRain(t, cx, cz, amt) {
  const n = Math.round(RN * amt); rainMesh.count = n; if (!n) return;
  for (let i = 0; i < n; i++) {
    const x = cx + (hash(i + 1) - 0.5) * 36, z = cz + (hash(i + 2) - 0.5) * 36, sp = 17 + hash(i + 3) * 5, y = 14 - (((t * sp) + hash(i + 4) * 14) % 14);
    dummy.position.set(x - (14 - y) * 0.08, y, z); dummy.rotation.set(0, 0, 0.08); dummy.scale.set(1, 0.7 + hash(i + 5) * 0.8, 1); dummy.updateMatrix(); rainMesh.setMatrixAt(i, dummy.matrix);
  }
  rainMesh.instanceMatrix.needsUpdate = true;
}
// puddle ripples
const RIP = 34; const ripGeo = new THREE.RingGeometry(0.85, 1, 24); const ripples = [];
for (let i = 0; i < RIP; i++) { const m = new THREE.Mesh(ripGeo, basic(0xe8f4ff, { transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -PI / 2; scene.add(m); ripples.push(m); }
function updateRipples(t, cx, amt) {
  ripples.forEach((m, i) => { const ph = (t * (0.9 + hash(i + 70) * 0.8) + hash(i + 71)) % 1, x = cx + (hash(i + 72) - 0.5) * 22, z = -5 + hash(i + 73) * 8; m.visible = amt > 0.02; m.position.set(x, 0.03, z); const s = 0.1 + ph * 0.55; m.scale.set(s, s, s); m.material.opacity = (1 - ph) * 0.55 * amt; });
}
// sparkles in the sun
const SPK = 40; const spk = []; for (let i = 0; i < SPK; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), basic(0xfff3a0, { transparent: true, opacity: 0 })); scene.add(m); spk.push(m); }
function updateSparkles(t, cx, cy, cz, amt) { spk.forEach((m, i) => { const ph = (t * 0.5 + hash(i + 90)) % 1; m.visible = amt > 0.02; m.position.set(cx + (hash(i + 91) - 0.5) * 7, cy + (hash(i + 92) - 0.3) * 4 + ph * 0.8, cz + (hash(i + 93) - 0.5) * 3); const s = Math.sin(ph * PI); m.scale.setScalar(s * 1.6); m.material.opacity = s * amt; m.rotation.y = t * 3 + i; }); }
