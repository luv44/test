// ======================= MARS SHOTS =======================
const PM = [
  { hemi: [0xffe6cc, 0x8a4a30, 1.05], sun: [0xfff0dd, 2.3, [18, 30, 16]], fog: [0xe9b88e, 55, 330], tint: 0xffffff, exp: 1.12 },
  { hemi: [0xc88a68, 0x3a1a14, 0.75], sun: [0xff9a58, 1.1, [-14, 18, 20]], fog: [0x8a4a2e, 12, 130], tint: 0x7a4a3c, exp: 1.0 },
  { hemi: [0xffc79a, 0x6a3a30, 0.95], sun: [0xff9a50, 2.1, [-26, 9, 18]], fog: [0xf0a070, 60, 320], tint: 0xffb48c, exp: 1.1 },
];
const gAt = t => t < 19.48 ? 0 : t < 21.6 ? ss((t - 19.48) / 2.1) : t < 27.58 ? 1 : t < 29.6 ? 1 + ss((t - 27.58) / 2.0) : 2;
function applyMood(t, cx = 0, cz = 0, interior = false) {
  const g = gAt(t), a = PM[Math.floor(Math.min(1.999, g))], b = PM[Math.min(2, Math.floor(Math.min(1.999, g)) + 1)], k = g - Math.floor(Math.min(1.999, g));
  const c = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
  hemi.color.copy(c(a.hemi[0], b.hemi[0])); hemi.groundColor.copy(c(a.hemi[1], b.hemi[1])); hemi.intensity = lerp(a.hemi[2], b.hemi[2], k) * (interior ? 0.7 : 1);
  sun.color.copy(c(a.sun[0], b.sun[0])); sun.intensity = lerp(a.sun[1], b.sun[1], k);
  const p = [0, 1, 2].map(i => lerp(a.sun[2][i], b.sun[2][i], k)); sun.target.position.set(cx, 0, cz); sun.position.set(cx + p[0], p[1], cz + p[2]); if (interior) sun.position.set(cx + 8, 14, cz - 22);
  scene.fog.color.copy(c(a.fog[0], b.fog[0])); scene.fog.near = lerp(a.fog[1], b.fog[1], k); scene.fog.far = lerp(a.fog[2], b.fog[2], k);
  sky.material.color.copy(c(a.tint, b.tint)); renderer.toneMappingExposure = lerp(a.exp, b.exp, k); scene.background = null;
  rim.intensity = 0; cab.lamp.intensity = interior ? 40 : 0;
}
function lightAt(x, z) { sun.target.position.set(x, 0, z); }
const torBox = (x, z, h, r = null, y0 = 0) => { r ??= h * 0.4; return new THREE.Box3(new V3(x - r, y0, z - r), new V3(x + r, y0 + h, z + r)); };
const showTor = (o, x, z, h, ry = 0, spin = 6, face = { eyes: 'normal', mouth: 'smile' }, y = 0) => { put(o, x, y, z, ry); o.update(T, h, spin); o.face(face); return o; };
const dustFx = (t, n = 36, a = 0.35, sp = 1) => { const g = octx; for (let i = 0; i < n; i++) { const x = (hash(i + 600) * W + t * (60 + hash(i + 601) * 120) * sp) % W, y = H * 0.05 + hash(i + 602) * H * 0.6 + Math.sin(t * 1.5 + i) * 18; g.fillStyle = `rgba(255,214,170,${a * (0.4 + hash(i + 603) * 0.6)})`; g.beginPath(); g.arc(x, y, 1.5 + hash(i + 604) * 3.2, 0, PI * 2); g.fill(); } };
const run = (t, amp = 1.0, f = 13) => ({ ...walk(t, amp, f), tx: 0.22 });
const calm = { eyes: 'normal', mouth: 'smile' };
const CS = 1.9, IN = (x, y, z) => [140 + x * CS, y * CS, z * CS];   // cabin local -> world

const S = []; const shot = (t0, t1, fn) => S.push({ t0, t1, fn });

// 1 "Stop scrolling." - hook: chased run toward camera, low dutch angle
shot(0.00, 1.47, (u, t, k) => {
  const az = lerp(-6, 2.2, k); put(astro, 0, 0, az, 0); astro.pose({ ...run(t, 1.1, 15), y: Math.abs(Math.sin(t * 15)) * 0.06 }); astro.face({ eyes: 'wide', mouth: 'open', brow: 'up', sweat: true });
  showTor(tor, 0.25, az - 3.6, 4.6, 0.1, 9, { eyes: 'normal', mouth: 'grin', brow: 'angry' });
  const b = new THREE.Box3().union(boxOf([astro])).union(torBox(0.25, az - 3.6, 4.6));
  return { cam: shk(mv(b, k, { yaw: 0.5, pitch: -0.2, zoom: 1.05, fov: 62, roll: 0.16 }, { yaw: -0.2, pitch: -0.05, zoom: 1.0, roll: -0.05 }, 1), 0.18), fx: () => { dustFx(t, 50, 0.5, 3); if (u < 0.16) flash(0.8 * (1 - u / 0.16), '255,235,200'); } };
});
// 2 "A tornado followed me home on Mars." - big wide crane
shot(1.47, 3.03, (u, t, k) => {
  put(astro, lerp(-1, 1, k), 0, lerp(6, 2, k), PI * 0.9); astro.pose(walk(t, 0.5, 9)); astro.face({ eyes: 'half', mouth: 'wavy', sweat: true });
  showTor(tor, lerp(-1.5, 0.8, k), lerp(11, 6, k), 4.0, 0.2, 6, { eyes: 'happy', mouth: 'smile', blush: true });
  return { cam: mv(ptsBox([[-10, 0, -16], [10, 13, 12]]), k, { yaw: 0.5, pitch: 0.45, zoom: 0.96, fov: 46 }, { yaw: -0.15, pitch: 0.12 }, 1), fx: () => dustFx(t, 24, 0.25) };
});
// 3 "Mars." establishing: planet, rocket, mountains
shot(3.03, 4.31, (u, t, k) => {
  put(astro, 1.5, 0, 3, -0.5); astro.pose({ aRz: 0.1 }); astro.face(calm);
  return { cam: mv(ptsBox([[-16, 0, -20], [12, 16, 6]]), k, { yaw: -0.35, pitch: 0.05, zoom: 1.0, fov: 52 }, { yaw: -0.1, pitch: 0.2 }, 1), fx: () => dustFx(t, 20, 0.2) };
});
// 4 "It started small, a tiny dust spin behind my boots." tracking walk
shot(4.31, 6.0, (u, t, k) => {
  const x = lerp(-3, 3.2, k); put(astro, x, 0, 1, PI / 2); astro.pose(walk(t, 0.6, 9)); astro.face({ eyes: 'normal', mouth: 'smile' });
  showTor(tor2, x - 1.7, 1, 0.55, 0, 7, { eyes: 'normal', mouth: 'smile' });
  const b = boxOf([astro]).union(torBox(x - 1.7, 1, 0.55, 0.3));
  return { cam: mv(b, k, { yaw: -0.85, pitch: 0.06, zoom: 1.12, fov: 38 }, { yaw: -0.55, pitch: 0.12 }, 1) };
});
// 5 boots close-up, the tiny spin
shot(6.0, 7.5, (u, t, k) => {
  const x = lerp(0.2, 1.4, k); put(astro, x, 0, 1, PI / 2); astro.pose(walk(t, 0.6, 9)); astro.face(calm);
  showTor(tor2, x - 1.0, 1.05, 0.62, 0.3, 8, { eyes: 'normal', mouth: 'smile' });
  const b = new THREE.Box3(new V3(x - 1.6, 0, 0.3), new V3(x + 0.5, 1.1, 1.8));
  return { cam: mv(b, k, { yaw: -0.3, pitch: -0.02, zoom: 1.0, fov: 30 }, { yaw: -0.9, pitch: 0.12 }, 1) };
});
// 6 "behind my boots" - looks back, surprised
shot(7.5, 8.98, (u, t, k) => {
  put(astro, 2, 0, 1, 0.5); astro.pose({ hy: 0.0, aRz: 0.3, aLz: 0.3 }); astro.face({ eyes: 'wide', mouth: 'o', brow: 'up' });
  showTor(tor2, 1.1, 2.6, 0.75, 0.2, 9, { eyes: 'happy', mouth: 'smile' });
  return { cam: mv(boxOf([astro]).union(torBox(1.1, 2.6, 0.75, 0.3)), k, { yaw: 0.45, pitch: 0.08, zoom: 1.0, fov: 34 }, { yaw: 0.25, zoom: 0.95 }, 1) };
});
// 7 "I walked fast." power walk
shot(8.98, 10.18, (u, t, k) => {
  const x = lerp(-4, 3, k); put(astro, x, 0, 0.5, PI / 2); astro.pose({ ...walk(t, 0.95, 13), tx: 0.12, y: Math.abs(Math.sin(t * 13)) * 0.05 }); astro.face({ eyes: 'normal', mouth: 'flat', brow: 'angry' });
  showTor(tor, x - 2.6, 0.5, 1.6, 0, 9, { eyes: 'normal', mouth: 'smile' });
  return { cam: mv(boxOf([astro]).union(torBox(x - 2.6, 0.5, 1.6)), k, { yaw: -1.15, pitch: -0.05, zoom: 1.0, fov: 42 }, { yaw: -0.85 }, 1), fx: () => dustFx(t, 22, 0.3, 2) };
});
// 8 "It spun fast." tornado spins in
shot(10.18, 11.59, (u, t, k) => {
  put(astro, 0, 0, 0, 0.35); astro.pose({ aLz: 0.2, aRz: 0.2, hy: -0.2 }); astro.face({ eyes: 'wide', mouth: 'o', brow: 'up' });
  showTor(tor, 1.9, 0.9, lerp(1.8, 2.8, ss(k)), -0.45, 15, { eyes: 'wide', mouth: 'grin' });
  return { cam: mv(boxOf([astro]).union(torBox(1.9, 0.9, 2.8)), k, { yaw: 0.3, pitch: 0.12, zoom: 1.0, fov: 40 }, { yaw: -0.15, zoom: 0.96 }, 1) };
});
// 9 "I hid behind a rock."
shot(11.59, 13.13, (u, t, k) => {
  const c = ss(k * 2); put(astro, 10.3, -0.15 * c, -6.6, -0.5); astro.pose({ y: -0.5 * c, lL: -1.2 * c, lR: -1.2 * c, tx: 0.25, aLx: -0.4, aRx: -0.4 }); astro.face({ eyes: 'wide', mouth: 'o', brow: 'up', sweat: true });
  showTor(tor, 2.5, -2.0, 1.8, 0.4, 7, { eyes: 'normal', mouth: 'flat' });
  return { cam: mv(ptsBox([[7.2, 0, -8], [11.8, 3.8, -5.2]]).union(torBox(2.5, -2.0, 1.8)), k, { yaw: 0.85, pitch: 0.12, zoom: 1.0, fov: 44 }, { yaw: 1.05 }, 1) };
});
// 10 "It hid behind me."
shot(13.13, 14.49, (u, t, k) => {
  put(astro, 0, 0, 0, 0.1); astro.pose({ aLz: 0.12, aRz: 0.12 }); astro.face({ eyes: 'half', mouth: 'flat', brow: 'flat' });
  const pk = ss(k * 3); showTor(tor2, 0.85 - pk * 0.12, -0.75, 1.3, 0.1, 6, { eyes: 'normal', mouth: 'smile', blush: true });
  return { cam: mv(boxOf([astro]).union(torBox(0.85, -0.75, 1.3, 0.4)), k, { yaw: 0.55, pitch: 0.12, zoom: 1.0, fov: 38 }, { yaw: 0.35 }, 1) };
});
// 11 "I yelled, Go away!" shout close-up
shot(14.49, 16.55, (u, t, k) => {
  const shout = t > 14.85 ? 1 : 0; put(astro, 0, 0, 0, 0); astro.pose({ aLx: -1.2 * shout, aRx: -1.2 * shout, aLz: 0.5, aRz: 0.5, tx: -0.05 * shout, hx: -0.08 * shout }); astro.face({ eyes: shout ? 'wide' : 'half', mouth: shout ? (envAt(t) > 0.25 ? 'laugh' : 'open') : 'flat', brow: 'angry', sweat: true });
  showTor(tor2, 0.2, 2.4, 1.2, 0, 8, { eyes: 'wide', mouth: 'o' });
  return { cam: mv(headBox(astro), k, { yaw: 0.15, pitch: 0.05, zoom: 1.08, fov: 32 }, { yaw: -0.05, zoom: 0.94 }, 1), fx: () => { if (t > 14.9 && t < 15.4) shakeLines(); } };
});
// 12 "It spun around my helmet" orbit
shot(16.55, 18.0, (u, t, k) => {
  put(astro, 0, 0, 0, 0); astro.pose({ aLz: 0.25, aRz: 0.25 }); astro.face({ eyes: 'wide', mouth: 'o', ly: 0.3, lx: Math.sin(t * 9) * 0.8 });
  put(tor2, 0, 1.15, 0, 0); tor2.update(T, 0.9, 16); tor2.root.scale.setScalar(1); tor2.face({ eyes: 'happy', mouth: 'smile' }); tor2.root.visible = true; tor2.root.position.set(Math.sin(t * 6) * 0.15, 1.55, Math.cos(t * 6) * 0.15);
  return { cam: mv(headBox(astro).expandByScalar(0.5), k, { yaw: -0.7, pitch: 0.1, zoom: 1.0, fov: 30 }, { yaw: 0.7, pitch: 0.2 }, 1), fx: () => dustFx(t, 18, 0.35, 2) };
});
// 13 "...and made a little whistle." tornado whistles
shot(18.0, 19.48, (u, t, k) => {
  put(astro, -0.4, 0, 0, 0.5); astro.pose({ aRz: 0.2, aLz: 0.2 }); astro.face({ eyes: 'happy', mouth: 'grin', blush: true });
  showTor(tor, 0.95, 0.5, 1.7, -0.5, 7, { eyes: 'happy', mouth: Math.sin(t * 14) > 0 ? 'o' : 'smile', blush: true });
  return { cam: mv(boxOf([astro]).union(torBox(0.95, 0.5, 1.7)), k, { yaw: 0.05, pitch: 0.1, zoom: 1.0, fov: 34 }, { yaw: -0.12, zoom: 0.95 }, 1), fx: () => { const g = octx; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const p = ((t * 1.4 + i / 3) % 1); g.globalAlpha = 1 - p; g.beginPath(); g.arc(470 + p * 40, 480 - p * 50 - i * 12, 12 + p * 22, -0.9, 0.9); g.stroke(); } g.globalAlpha = 1; } };
});
// 14 "Then the sky turned dark." low angle, looks up
shot(19.48, 21.27, (u, t, k) => {
  put(astro, 0, 0, 0, PI); astro.pose({ hx: -0.5, aLz: 0.2, aRz: 0.2 }); astro.face({ eyes: 'wide', mouth: 'o' });
  showTor(tor, 2.0, -1.5, 2.2, 0.3, 6, { eyes: 'wide', mouth: 'o', brow: 'up' });
  return { cam: mv(ptsBox([[-1.2, 0, -0.5], [1.2, 14, 1]]), k, { yaw: PI + 0.15, pitch: -0.45, zoom: 1.0, fov: 62 }, { yaw: PI - 0.1, pitch: -0.2 }, 1) };
});
// 15 "A huge storm was coming." storm wall approaches
shot(21.27, 23.23, (u, t, k) => {
  put(astro, 0, 0, 3, PI); astro.pose({ aLz: 0.2, aRz: 0.2 }); astro.face({ eyes: 'wide', mouth: 'o', brow: 'up' });
  showTor(tor, 1.4, 2.5, 1.8, PI, 6, { eyes: 'wide', mouth: 'o', brow: 'up' });
  stormAt(lerp(-110, -85, ss(k)), t);
  return { cam: mv(ptsBox([[-3, 0, 2], [3, 34, 3.5]]), k, { yaw: 0.12, pitch: 0.02, zoom: 1.0, fov: 64 }, { yaw: -0.1, pitch: 0.12, zoom: 0.96 }, 1), fx: () => dustFx(t, 40, 0.4, 2) };
});
// 16 "My tornado grew big" - running, tornado looms behind
shot(23.23, 24.7, (u, t, k) => {
  const az = lerp(-4, 1.5, k); put(astro, 0, 0, az, 0.1); astro.pose({ ...run(t, 1.1, 15) }); astro.face({ eyes: 'wide', mouth: 'o', brow: 'up', sweat: true });
  const h = lerp(2.5, 9, ss(k)); showTor(tor, 0.4, az - 4.5, h, 0, 10, { eyes: 'happy', mouth: 'grin' });
  stormAt(-85, t);
  const b = boxOf([astro]).union(torBox(0.4, az - 4.5, h)); return { cam: shk(mv(b, k, { yaw: 0.45, pitch: -0.1, zoom: 1.0, fov: 50, roll: 0.06 }, { yaw: -0.2, pitch: 0.0 }, 1), 0.1), fx: () => dustFx(t, 50, 0.5, 4) };
});
// 17 "...and pushed me to my rocket." run to the rocket, tornado pushing
shot(24.7, 26.33, (u, t, k) => {
  const x = lerp(2.5, -5.2, ss(k)), z = lerp(2, -6.3, ss(k)); put(astro, x, 0, z, -2.7); astro.pose({ ...run(t, 1.1, 15), tx: 0.3 }); astro.face({ eyes: 'wide', mouth: 'open', sweat: true });
  const tx = x + 3.2, tz = z + 4.0; showTor(tor, tx, tz, 8, 0.8, 11, { eyes: 'happy', mouth: 'grin' }); stormAt(-80, t);
  rk.door.rotation.x = -1.4; const b = ptsBox([[-9, 0, -11], [tx + 3, 9, tz + 3]]);
  return { cam: shk(mv(b, k, { yaw: 0.8, pitch: 0.1, zoom: 1.0, fov: 48 }, { yaw: 0.45, pitch: 0.2 }, 1), 0.08), fx: () => dustFx(t, 60, 0.55, 5) };
});
// 18 "The door closed." inside the cabin
shot(26.33, 27.58, (u, t, k) => {
  const c = ss(k * 1.4); put(astro, ...IN(0.5, 0, 1.6), 2.5); astro.pose({ aRx: -0.2, aLx: -1.6, aLz: -0.4, aRz: 0.2 }); astro.face({ eyes: 'normal', mouth: 'flat', brow: 'angry', sweat: true });
  cab.door.position.x = lerp(1.65, 0, c); return { interior: true, cam: cam([143.6 - k * 0.4, 2.7, 0.2], [140.5, 2.4, 4.2], 52, 0), fx: () => dustFx(t, 20, 0.2) };
});
// 19 "The storm passed." exterior, storm sweeps over the rocket then clears
shot(27.58, 29.08, (u, t, k) => {
  stormAt(lerp(-50, -125, ss(k)), t); rk.door.rotation.x = 0; rk.glow.visible = false;
  return { cam: cam([lerp(8, 5, k), 2.6, 15], [-5, lerp(5, 7, k), -35], 56, 0), fx: () => dustFx(t, 70, 0.5 * (1 - k * 0.7), 5) };
});
// 20 "I looked outside, and my tornado was gone." (A)
shot(29.08, 30.4, (u, t, k) => {
  put(astro, ...IN(0.2, 0, -0.6), 1.9); astro.pose({ aLz: 0.15, aRz: 0.15, hx: 0.05 }); astro.face({ eyes: 'normal', mouth: 'frown', brow: 'sad' });
  return { interior: true, cam: cam([144.2 - k * 0.5, 2.9, -2.8], [140.4, 2.85, -1.3], 36, 0) };
});
// 21 window view: empty landscape (B)
shot(30.4, 32.21, (u, t, k) => {
  put(astro, ...IN(-1.5, 0, -0.5), PI); astro.pose({ aLz: 0.15, aRz: 0.15, hx: 0.12 }); astro.face({ eyes: 'normal', mouth: 'frown', brow: 'sad', tear: k > 0.7 });
  return { interior: true, cam: cam(IN(0.6, 1.25, 1.0 - k * 0.4), IN(-0.1 + k * 0.1, 1.5, -12), 52, 0), fx: () => dustFx(t, 12, 0.2) };
});
// 22 "Then the dust gently spun at my window." tornado approaches (exterior)
shot(32.21, 33.98, (u, t, k) => {
  const z = lerp(-34, -3.6 * CS, ss(k)), x = 140 + Math.sin(k * 6) * lerp(4, 0.2, k); showTor(tor2, x, z, lerp(1.2, 2.6, k), 0, 8, { eyes: 'happy', mouth: 'smile' });
  put(astro, ...IN(0, 0, -0.6), PI); astro.pose({ aLz: 0.2, aRz: 0.2 }); astro.face({ eyes: 'wide', mouth: 'smile' });
  return { exterior: [140, -10], cam: mv(ptsBox([[133, 0, -5.7], [147, 6.6, -5.6], [x - 1, 0, z], [x + 1, 2.6, z]]), k, { yaw: PI - 0.25, pitch: 0.18, zoom: 1.0, fov: 40 }, { yaw: PI - 0.05, pitch: 0.2 }, 1) };
});
// 23 CU: tornado at the glass, astro's reaction
shot(33.98, 35.57, (u, t, k) => {
  showTor(tor2, 140, -3.6 * CS, 2.6, 0, 7, { eyes: 'happy', mouth: 'smile', blush: true });
  put(astro, ...IN(-1.3, 0, -0.5), 1.45); astro.pose({ aRx: -0.4, aRz: 0.3 }); astro.face({ eyes: 'happy', mouth: 'smile', blush: true });
  return { interior: true, cam: cam([142.6 - k * 0.4, 2.7, -0.4], [139.2, 2.8, -4.6], 44, 0) };
});
// 24 "It was only saying goodbye." tender wave through the window (exterior)
shot(35.57, 37.67, (u, t, k) => {
  put(astro, ...IN(0, 0, -0.6), PI); astro.pose({ aRx: -2.6 + Math.sin(t * 7) * 0.25, aRz: 0.5, aLz: 0.15, hz: 0.1 }); astro.face({ eyes: 'happy', mouth: 'smile', blush: true, tear: true });
  showTor(tor2, 141, -3.6 * CS, 2.4, -0.3, 6, { eyes: 'happy', mouth: 'smile', blush: true });
  return { exterior: [140, -10], cam: mv(ptsBox([[137.4, 1.8, -7], [142.6, 5.8, -5.5]]), k, { yaw: PI + 0.0, pitch: 0.05, zoom: 1.0, fov: 40 }, { yaw: PI + 0.1, zoom: 0.95 }, 1) };
});
// 25 "If you liked this story, tap Subscribe" - astro points at us
shot(37.67, 39.7, (u, t, k) => {
  put(astro, 0, 0, 2, 0.0); astro.pose({ aRx: -1.35 + Math.sin(t * 8) * 0.06, aRz: 0.15, aLz: 0.12 }); astro.face({ eyes: 'happy', mouth: envAt(t) > 0.3 ? 'grin' : 'smile', blush: true });
  showTor(tor2, -1.5, 2.3, 1.5, 0.4, 6, { eyes: 'happy', mouth: 'smile', blush: true });
  const b = boxOf([astro]).union(torBox(-1.5, 2.3, 1.5)); return { cam: mv(b, k, { yaw: -0.2, pitch: 0.06, zoom: 1.0, fov: 36 }, { yaw: 0.15, zoom: 0.96 }, 1), fx: () => subscribeFx(t) };
});
// 26 "...to this channel, and ring the bell."
shot(39.7, 41.63, (u, t, k) => {
  put(astro, 0.2, 0, 2, 0.35); astro.pose({ aRx: -2.6 + Math.sin(t * 9) * 0.3, aRz: 0.3, aLz: 0.12 }); astro.face({ eyes: 'happy', mouth: 'laugh', blush: true });
  showTor(tor2, -1.3, 2.1, 1.7, 0.6, 7, { eyes: 'happy', mouth: 'smile', blush: true });
  const b = boxOf([astro]).union(torBox(-1.3, 2.1, 1.7)); return { cam: mv(b, k, { yaw: 0.35, pitch: -0.05, zoom: 1.0, fov: 38 }, { yaw: 0.05, pitch: 0.08 }, 1), fx: () => subscribeFx(t) };
});
// 27 "We will always find you." final wide, walking toward the sunset
shot(41.63, 43.49, (u, t, k) => {
  const x = lerp(-0.5, 2.5, k); put(astro, x, 0, lerp(2, -2, k), -0.9); astro.pose(walk(t, 0.5, 8)); astro.face({ eyes: 'happy', mouth: 'smile' });
  showTor(tor2, x + 1.6, lerp(2.4, -1.6, k), 1.6, -0.5, 6, { eyes: 'happy', mouth: 'smile', blush: true });
  return { cam: mv(ptsBox([[-14, 0, -24], [14, 14, 8]]), k, { yaw: 0.9, pitch: 0.05, zoom: 1.0, fov: 46 }, { yaw: 0.35, pitch: 0.22 }, 1), fx: () => subscribeFx(t) };
});

// ---------- subscribe overlay (no quotation characters anywhere) ----------
function subscribeFx(t) {
  const t0 = 38.9; if (t < t0 || t > 42.2) return; const a = cl((t - t0) / 0.25), g = octx;
  const press = t > 39.1 && t < 39.3 ? 0.94 : 1, red = t > 39.2; const w = 292, h = 66, x = W / 2 - w / 2 + 28, y = 78;
  g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(press * (1 + 0.04 * ss(a)), press * (1 + 0.04 * ss(a))); g.translate(-w / 2, -h / 2);
  g.fillStyle = red ? '#d92b2b' : '#ff3d3d'; g.strokeStyle = '#121218'; g.lineWidth = 6; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 30px InterB, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(red ? 'SUBSCRIBED' : 'SUBSCRIBE', w / 2, h / 2 + 2); g.restore();
  // bell
  const bx = x - 54, by = y + h / 2, ring = t > 40.75 ? Math.sin((t - 40.75) * 30) * Math.max(0, 1 - (t - 40.75) / 0.9) * 0.55 : 0;
  g.save(); g.globalAlpha = a; g.translate(bx, by - 10); g.rotate(ring); g.fillStyle = '#ffd21f'; g.strokeStyle = '#121218'; g.lineWidth = 5; g.beginPath(); g.moveTo(-20, 20); g.quadraticCurveTo(-20, -22, 0, -22); g.quadraticCurveTo(20, -22, 20, 20); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 26, 7, 0, PI); g.fill(); g.stroke(); g.restore();
}

// ---------- frame loop ----------
const END = AUDIO_DUR, DUR = Math.round((AUDIO_DUR + 0.5) * 100) / 100;
window.SHOT_COUNT = S.length; window.SHOTS = S.map(s => [s.t0, s.t1]); window.DUR = DUR;
rk.door.rotation.x = 0;
function draw(t) {
  T = t; octx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  if (t >= END) { octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); return; }
  const s = S.find(s => t >= s.t0 && t < s.t1) || S[S.length - 1];
  reset(); storm.visible = false; rk.door.rotation.x = 0; rk.glow.visible = true; cab.door.position.x = 1.65; astro.hands.forEach(h => h);
  const u = t - s.t0, k = cl(u / (s.t1 - s.t0)); const r = s.fn(u, t, k);
  const inter = !!r.interior; applyMood(t, inter ? 140 : r.exterior ? r.exterior[0] : 0, inter ? 0 : r.exterior ? r.exterior[1] : 0, inter);
  ACT.forEach((a, i) => { if (a.kind === 'human' && a.root.visible) a.head.rotation.z += Math.sin(t * 1.6 + i) * 0.03; });
  applyCam(r.cam); renderer.render(scene, camera);
  octx.drawImage(renderer.domElement, 0, 0, W, H); vignette(); r.fx && r.fx(); caption(t);
  if (t > END - 0.5) { octx.fillStyle = `rgba(0,0,0,${ss((t - (END - 0.5)) / 0.5)})`; octx.fillRect(0, 0, W, H); }
}
window.renderFrame = t => { draw(t); return out.toDataURL('image/jpeg', 0.92); };
document.fonts.load('900 60px InterB').then(() => { window.ready = true; });
