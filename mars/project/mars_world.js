// ======================= MARS WORLD (appended after engine.js) =======================
town.visible = false; sky.visible = true;
const ss = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const cl = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const L3 = (a, b, k) => new V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const DEF = { yaw: 0, pitch: 0.1, zoom: 1, fov: 35, roll: 0 };
function mv(box, k, a, b = {}, hand = 0) {
  const q = ss(k), o = {};
  for (const key in DEF) { const va = a[key] ?? DEF[key], vb = b[key] ?? va; o[key] = va + (vb - va) * q; }
  if (hand) { o.yaw += Math.sin(T * 1.3) * 0.025 * hand; o.pitch += Math.sin(T * 1.7 + 1) * 0.018 * hand; }
  return fit(box, o);
}
const lerpBox = (a, b, k) => new THREE.Box3(a.min.clone().lerp(b.min, k), a.max.clone().lerp(b.max, k));
function shk(c, amp) { if (amp > 0) c.pos.add(new V3((hash(T * 97.3) - 0.5) * amp, (hash(T * 89.1 + 3) - 0.5) * amp, (hash(T * 83.7 + 7) - 0.5) * amp)); return c; }
const envAt = t => ENV[Math.min(ENV.length - 1, Math.max(0, Math.round(t * 30)))];
const talk = t => { const e = envAt(t); return e > 0.42 ? 'talk' : e > 0.14 ? 'o' : 'flat'; };
const walk = (t, amp = 0.6, f = 9) => ({ lL: Math.sin(t * f) * amp, lR: -Math.sin(t * f) * amp, aLx: -Math.sin(t * f) * amp * 0.8, aRx: Math.sin(t * f) * amp * 0.8 });
const MARS = { sand: 0xc2623a, dark: 0x8c3b24, rock: 0x7b3a28, rock2: 0x9b4f33, dust: 0xe0a070 };

// ---------- sky + terrain ----------
const skyT = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6e78a8'); gr.addColorStop(0.3, '#b98aa0'); gr.addColorStop(0.45, '#f0b88a'); gr.addColorStop(0.5, '#f6d0a0'); gr.addColorStop(1, '#f6d0a0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
sky.material.map = skyT; sky.material.needsUpdate = true;
for (const k of ['day', 'gold', 'atk']) skyTex[k] = skyT;
scene.fog = new THREE.Fog(0xe9b88e, 50, 330);
const CRATERS = [[28, -18, 9], [-34, -30, 12], [60, 14, 14], [-58, 20, 10], [-20, -70, 16], [90, -60, 18], [14, 52, 11], [-90, -20, 15]];
const FLAT = [[0, 0, 26], [140, 0, 30], [-5, -8, 14]];
function hgt(x, z) {
  let h = 0.8 * Math.sin(x * 0.045) * Math.cos(z * 0.05) + 0.5 * Math.sin(x * 0.11 + z * 0.07) + 0.25 * Math.sin(z * 0.23 + x * 0.19);
  h += Math.max(0, (Math.hypot(x, z - 40) - 60)) * 0.04 * (0.5 + 0.5 * Math.sin(x * 0.02));
  for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.5) h += d < 1 ? -3.2 * (1 - d * d) * (r / 12) : 0.0; if (d >= 0.9 && d < 1.4) h += 0.9 * Math.sin((d - 0.9) / 0.5 * PI) * (r / 12); }
  let f = 1; for (const [fx, fz, fr] of FLAT) f = Math.min(f, ss((Math.hypot(x - fx, z - fz) - fr) / 14)); return h * f;
}
{ const geo = new THREE.PlaneGeometry(700, 700, 230, 230); geo.rotateX(-PI / 2); const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = hgt(x, z); p.setY(i, h); const n = 0.5 + 0.5 * Math.sin(x * 0.5) * Math.sin(z * 0.43 + 1) ; c.setHex(MARS.sand).lerp(new THREE.Color(MARS.dark), cl(0.35 - h * 0.18 + n * 0.25)).lerp(new THREE.Color(0xd98a55), cl(h * 0.25)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad })); ground.receiveShadow = true; scene.add(ground); }
// mountains ring
function mountain(x, z, r, h, c) { const g = new THREE.ConeGeometry(r, h, 7, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = hash(i * 3.1 + x); p.setX(i, p.getX(i) * (0.85 + 0.3 * k)); p.setZ(i, p.getZ(i) * (0.85 + 0.3 * hash(i * 1.7 + z))); if (p.getY(i) > 0) p.setY(i, p.getY(i) * (0.9 + 0.2 * hash(i + 9))); } g.computeVertexNormals(); const m = M(g, c, 0, new THREE.MeshToonMaterial({ color: c, gradientMap: grad, flatShading: true })); m.position.set(x, h / 2 - 1, z); scene.add(m); return m; }
for (let i = 0; i < 26; i++) { const a = -PI * 0.95 + (i / 25) * PI * 1.9, d = 230 + hash(i) * 60; const x = Math.sin(a) * d, z = -Math.cos(a) * d * 0.95; if (z > 60 && Math.abs(x) < 200) continue; mountain(x, z, 34 + hash(i + 5) * 40, 38 + hash(i + 7) * 55, [0x9b4a34, 0xa85a3c, 0x8a4030][i % 3]); }
for (let i = 0; i < 7; i++) mountain(-70 + i * 28 + hash(i) * 10, -120 - hash(i + 3) * 30, 22 + hash(i + 4) * 14, 22 + hash(i + 8) * 20, 0xa24f35);
// rocks
const ROCKS = new THREE.Group(); scene.add(ROCKS);
for (let i = 0; i < 90; i++) { const a = hash(i * 2) * PI * 2, d = 6 + hash(i * 2 + 1) * 120, x = Math.cos(a) * d, z = Math.sin(a) * d - 10; if (Math.hypot(x, z - 1) < 12 || Math.hypot(x + 6, z + 10) < 9 || Math.hypot(x - 140, z) < 22) continue; const s = 0.35 + hash(i + 33) ** 2 * 3.2; const m = M(rockGeo(s), [MARS.rock, MARS.rock2, 0x6a3022][i % 3], 0.03); m.position.set(x, hgt(x, z) + s * 0.25, z); m.rotation.y = hash(i + 4) * 6; ROCKS.add(m); }
const bigRock = M(rockGeo(2.2), 0x8a4430, 0.05); bigRock.position.set(7, 0.5, -6); bigRock.rotation.y = 0.6; scene.add(bigRock);
bigRock.scale.set(1.1, 1.25, 1.1); bigRock.visible = true;
const pebblesM = new THREE.Group(); for (let i = 0; i < 70; i++) { const x = (hash(i + 5) - 0.5) * 24, z = (hash(i + 6) - 0.5) * 24 + 2; const m = M(SPH(0.08 + hash(i) * 0.14, 8), MARS.rock2, 0.01); m.position.set(x, hgt(x, z) + 0.07, z); m.scale.y = 0.6; pebblesM.add(m); } scene.add(pebblesM);
// stars (visible in storm-less gold hour)
const starsG = new THREE.Group(); for (let i = 0; i < 120; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.0, 4, 3), basic(0xffffff, { fog: false })); const a = hash(i) * PI * 2, e = 0.25 + hash(i + 1) * 1.1; m.position.set(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380); starsG.add(m); } starsG.visible = false; scene.add(starsG);

// ---------- astronaut ----------
const astro = human({ name: 'astro', shirt: 0xf2f3f8, sleeve: 0xf2f3f8, pants: 0xe4e6ee, shoe: 0x6c6f80, hairStyle: 'messy', hair: 0x3a2416, skin: 0xf1c27d });
{ const T0 = astro.torso;
  const pack = M(RB(0.82, 0.96, 0.42, 0.12), 0xc9ccd8); pack.position.set(0, 0.52, -0.46); T0.add(pack);
  for (const s of [-1, 1]) { const tk = M(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 10), 0x8e93a6); tk.position.set(0.22 * s, 0.52, -0.74); T0.add(tk); }
  const patch = M(RB(0.34, 0.2, 0.05, 0.03), 0xff7a1a, 0.012); patch.position.set(0.28, 0.72, 0.3); T0.add(patch);
  const stripe = M(RB(1.04, 0.1, 0.6, 0.03), 0xff7a1a, 0.012); stripe.position.set(0, 0.14, 0); T0.add(stripe);
  const panel = M(RB(0.36, 0.26, 0.05, 0.03), 0x3a4a6a, 0.012); panel.position.set(-0.18, 0.5, 0.3); T0.add(panel);
  for (let i = 0; i < 3; i++) { const b = M(SPH(0.032, 6), [0xff4a4a, 0x4aff7a, 0xffd34a][i], 0); b.position.set(-0.28 + i * 0.1, 0.5, 0.34); T0.add(b); }
  for (const h of astro.hands) { const g = M(RB(0.44, 0.2, 0.46, 0.08), 0xd9dbe4, 0.015); g.position.set(0, 0.1, 0); h.parent.add(g); g.position.y = -0.74; }
  const ring = M(new THREE.TorusGeometry(0.5, 0.1, 10, 24), 0xb6b9c8, 0.015); ring.rotation.x = PI / 2; ring.position.y = 0.97; T0.add(ring);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 24), new THREE.MeshPhongMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.17, shininess: 140, specular: 0xffffff, depthWrite: false, fog: false }));
  glass.position.set(0, 0.45, 0.02); glass.renderOrder = 5; astro.head.add(glass);
  const glint = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 6, 16, 1.0), basic(0xffffff, { transparent: true, opacity: 0.7, fog: false })); glint.position.set(0.05, 0.5, 0.2); glint.rotation.set(0.1, 0.35, 2.2); glint.renderOrder = 6; astro.head.add(glint);
  const ant = M(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), 0x555a6a, 0.01); ant.position.set(-0.3, 1.08, -0.5); T0.add(ant); const tip = M(SPH(0.06, 8), 0xff3a3a, 0); tip.position.set(-0.3, 1.45, -0.5); T0.add(tip); }

// ---------- friendly dust tornado ----------
function makeTornado() {
  const root = new THREE.Group(); const N = 480;
  const geo = new THREE.IcosahedronGeometry(0.13, 0);
  const mat = new THREE.MeshToonMaterial({ color: 0xe6b17f, gradientMap: grad });
  const inst = new THREE.InstancedMesh(geo, mat, N); inst.castShadow = true; inst.frustumCulled = false; root.add(inst);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.08, 1.0, 20, 1, true), new THREE.MeshToonMaterial({ color: 0xd9a073, gradientMap: grad, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })); cone.position.y = 0.5; root.add(cone);
  const fs = faceSlot(1, 0.0, 0.0, '#d9a073'); const faceG = new THREE.Group(); faceG.add(fs.mesh); root.add(faceG);
  const rig = { root, inst, cone, faceG, N, kind: "tornado" };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new V3(), sc = new V3(), e = new THREE.Euler();
  // size s = height in metres, spin = rad/s
  rig.update = (t, s = 2, spin = 5, wob = 0.1) => {
    const H = s, R0 = s * 0.34;
    for (let i = 0; i < N; i++) {
      const h = ((i * 0.6180339 + hash(i) * 0.2) % 1), rad = R0 * (0.12 + 0.88 * Math.pow(h, 0.85)) * (0.82 + 0.3 * hash(i + 3));
      const a = t * spin * (1.4 - h * 0.6) + i * 2.399 + h * 5, y = h * H;
      const sway = Math.sin(t * 2.1 + h * 3) * wob * s * h;
      p.set(Math.cos(a) * rad + sway, y, Math.sin(a) * rad); e.set(a, a * 0.7, 0); q.setFromEuler(e); const ss_ = s * (0.17 + 0.2 * hash(i + 8)) * (0.6 + 0.8 * h * 0.7); sc.set(ss_, ss_ * 0.8, ss_); m.compose(p, q, sc); inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true; cone.scale.set(s, s, s); cone.position.y = s * 0.5; cone.rotation.y = t * spin;
    faceG.position.set(0, s * 0.62, s * 0.2); faceG.scale.setScalar(s * 0.52);
  };
  rig.pose = () => { }; rig.face = o => fs.set(o); ACT.push(rig); return rig;
}
const tor = makeTornado();
// small dust sprite for "tiny spin"
const tor2 = makeTornado();

// ---------- rocket ----------
const rocket = new THREE.Group(); scene.add(rocket);
const rk = { door: null }; {
  const body = M(new THREE.CylinderGeometry(1.6, 1.8, 7.5, 28), 0xf2f3f6, 0.03); body.position.y = 5.3; rocket.add(body);
  const nose = M(new THREE.ConeGeometry(1.6, 2.8, 28), 0xe5453a, 0.03); nose.position.y = 10.4; rocket.add(nose);
  const band = M(new THREE.CylinderGeometry(1.64, 1.64, 0.7, 28), 0xe5453a, 0.02); band.position.y = 3.2; rocket.add(band);
  const band2 = M(new THREE.CylinderGeometry(1.7, 1.75, 0.3, 28), 0x3d7be0, 0.02); band2.position.y = 7.6; rocket.add(band2);
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.5; const f = M(RB(0.2, 2.6, 1.9, 0.06), 0xe5453a, 0.025); f.position.set(Math.sin(a) * 2.1, 2.4, Math.cos(a) * 2.1); f.rotation.y = a; rocket.add(f); const l = M(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 8), 0x8e93a6, 0.015); l.position.set(Math.sin(a) * 2.4, 1.0, Math.cos(a) * 2.4); l.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35); rocket.add(l); const ft = M(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 12), 0x8e93a6, 0.015); ft.position.set(Math.sin(a) * 2.75, 0.06, Math.cos(a) * 2.75); rocket.add(ft); }
  const nz = M(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 20), 0x555a6a, 0.02); nz.position.y = 1.3; rocket.add(nz);
  for (const y of [7.0, 8.5]) { const w = M(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 20), 0x3a4a6a, 0.02); w.rotation.x = PI / 2; w.position.set(0, y, 1.62); rocket.add(w); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), basic(0x9ad8ff)); gl.position.set(0, y, 1.7); rocket.add(gl); }
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), basic(0x2b2230)); hole.position.set(0, 3.6, 1.66); rocket.add(hole);
  const glowP = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), basic(0xffd9a0)); glowP.position.set(0, 3.55, 1.67); rocket.add(glowP); rk.glow = glowP;
  const frame = M(RB(1.8, 2.6, 0.14, 0.05), 0x555a6a, 0.015); frame.position.set(0, 3.6, 1.6); rocket.add(frame); frame.renderOrder = -1;
  const door = new THREE.Group(); door.position.set(0, 4.85, 1.72); rocket.add(door); const dp = M(RB(1.5, 2.3, 0.14, 0.05), 0xd6d8e0, 0.02); dp.position.y = -1.15; door.add(dp); const hdl = M(RB(0.4, 0.1, 0.1, 0.03), 0xe5453a, 0.01); hdl.position.set(0.4, -1.2, 0.1); door.add(hdl); rk.door = door;
  rocket.position.set(-6, 0, -10); rocket.rotation.y = 0.0;
}
// ---------- cabin interior (x=140) ----------
const cabin = new THREE.Group(); cabin.position.set(140, 0, 0); cabin.scale.setScalar(1.9); scene.add(cabin);
const cab = { door: null, lamp: null };
{ const wall = 0xdfe3ec, trim = 0x8e93a6;
  const fl = M(RB(7, 0.2, 6, 0.04), 0x6a7088, 0.015); fl.position.set(0, -0.08, 0); cabin.add(fl);
  const ce = M(RB(7, 0.2, 6, 0.04), 0xcfd3df, 0.015); ce.position.set(0, 3.5, 0); cabin.add(ce);
  const wl = M(RB(0.2, 3.5, 6, 0.04), wall, 0.015); wl.position.set(-3.5, 1.7, 0); cabin.add(wl); const wr = wl.clone(); wr.position.x = 3.5; cabin.add(wr);
  // back wall with window hole (z=-3), window 2.6 x 1.6 centred (0,2)
  const bz = -3;
  for (const [w, h, x, y] of [[7, 1.0, 0, 0.5 - 0.05], [7, 0.9, 0, 3.05], [2.2, 1.6, -2.4, 2.0], [2.2, 1.6, 2.4, 2.0]]) { const b = M(RB(w, h, 0.2, 0.03), wall, 0.015); b.position.set(x, y, bz); cabin.add(b); }
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshPhongMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.1, shininess: 120, depthWrite: false, fog: false })); gl.position.set(0, 2, bz + 0.02); gl.renderOrder = 4; cabin.add(gl);
  for (const [w, h, x, y] of [[2.8, 0.14, 0, 2.87], [2.8, 0.14, 0, 1.13], [0.14, 1.8, -1.37, 2], [0.14, 1.8, 1.37, 2]]) { const b = M(RB(w, h, 0.34, 0.03), trim, 0.015); b.position.set(x, y, bz + 0.08); cabin.add(b); }
  // front wall (z=3) with a door opening 1.6 wide x 2.6
  for (const [w, h, x, y] of [[2.7, 3.5, -2.15, 1.7], [2.7, 3.5, 2.15, 1.7], [1.7, 0.9, 0, 3.05]]) { const b = M(RB(w, h, 0.2, 0.03), wall, 0.015); b.position.set(x, y, 3); cabin.add(b); }
  const dr = M(RB(1.65, 2.62, 0.16, 0.04), 0xcfd3df, 0.02); dr.position.set(0, 1.3, 2.95); cabin.add(dr); cab.door = dr;
  const hdl = M(RB(0.12, 0.5, 0.1, 0.03), 0xe5453a, 0.01); hdl.position.set(-0.55, 0, 0.12); dr.add(hdl);
  // console under the window + seat
  const con = M(RB(5.0, 0.9, 1.1, 0.1), 0x59607a, 0.02); con.position.set(0, 0.45, -2.2); cabin.add(con);
  const scr = M(RB(1.3, 0.5, 0.06, 0.03), 0x142a3a, 0.01); scr.position.set(1.4, 1.05, -1.85); scr.rotation.x = -0.5; cabin.add(scr);
  const scrg = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.36), basic(0x6ae0ff)); scrg.position.set(1.4, 1.052, -1.82); scrg.rotation.x = -0.5; scrg.position.z += 0.03; cabin.add(scrg);
  for (let i = 0; i < 9; i++) { const b = M(RB(0.2, 0.08, 0.2, 0.03), [0xff4a4a, 0x4aff7a, 0xffd34a][i % 3], 0.01); b.position.set(-2 + i * 0.35, 0.95, -1.9); cabin.add(b); }
  const seat = M(RB(1.3, 0.55, 1.2, 0.18), 0xe5453a, 0.02); seat.position.set(-1.8, 0.28, 0.3); cabin.add(seat); const sb = M(RB(1.3, 1.1, 0.35, 0.15), 0xe5453a, 0.02); sb.position.set(-1.8, 1.0, 0.85); cabin.add(sb);
  const lampM = new THREE.PointLight(0xffe2b8, 45, 16, 1.6); lampM.position.set(0, 3.1, 0.4); cabin.add(lampM); cab.lamp = lampM;
  const lampB = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), basic(0xfff1d0)); lampB.rotation.x = PI / 2; lampB.position.set(0, 3.39, 0.4); cabin.add(lampB);
  const rug = M(RB(2.6, 0.03, 2.0, 0.01), 0x3d7be0, 0.01); rug.position.set(0.6, 0.04, 0.6); cabin.add(rug);
}

// ---------- storm wall ----------
const storm = new THREE.Group(); scene.add(storm); storm.visible = false;
{ const cols = [0x3e1a14, 0x4a2018, 0x58261c, 0x32140f]; for (let i = 0; i < 90; i++) { const r = 10 + hash(i) * 14; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshToonMaterial({ color: cols[i % 4], gradientMap: grad, flatShading: true })); m.position.set((hash(i + 1) - 0.5) * 360, 6 + hash(i + 2) * 38 + (i % 5) * 1.5, (hash(i + 3) - 0.5) * 40 - (i % 3) * 8); m.userData.s = r; storm.add(m); }
  for (let i = 0; i < 40; i++) { const r = 14 + hash(i + 70) * 12; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshToonMaterial({ color: 0xc9743e, gradientMap: grad, flatShading: true })); m.position.set((hash(i + 71) - 0.5) * 360, 2 + hash(i + 72) * 8, (hash(i + 73) - 0.5) * 20 + 14); storm.add(m); } }
const stormAt = (z, t) => { storm.visible = true; storm.position.set(0, 0, z); storm.children.forEach((m, i) => { m.rotation.y = t * 0.15 + i; m.position.y += Math.sin(t * 1.2 + i) * 0.003; }); };
