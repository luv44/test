// ======================= PARK WORLD (appended after milo_world.js) =======================
const envAt = t => ENV[Math.min(ENV.length - 1, Math.max(0, Math.round(t * 30)))];
const talkM = t => { const e = envAt(t); return e > 0.42 ? 'talk' : e > 0.14 ? 'o' : 'smile'; };
const run = (t, amp = 1.0, f = 13) => walk(t, amp, f);
// bench
function parkBench(x, z, ry = 0) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const seat = M(RB(2.8, 0.16, 0.8, 0.05), 0xa66a3a, 0.025); seat.position.y = 0.86; g.add(seat); const bk = M(RB(2.8, 0.7, 0.12, 0.05), 0xa66a3a, 0.025); bk.position.set(0, 1.35, -0.34); g.add(bk);
  for (const s of [-1, 1]) { const l = M(RB(0.14, 0.86, 0.7, 0.03), 0x3a3f4a, 0.015); l.position.set(1.2 * s, 0.43, 0); g.add(l); } scene.add(g); return g; }
const benchA = parkBench(0, 9, 0), benchB = parkBench(19, 9, 0);
// ice cream cart
const cart = new THREE.Group(); { cart.position.set(10.5, 0, 9.8); const bd = M(RB(2.6, 1.1, 1.5, 0.12), 0x7ec8e8, 0.04); bd.position.y = 0.95; cart.add(bd); const top = M(RB(2.8, 0.12, 1.7, 0.04), 0xffffff, 0.02); top.position.y = 1.56; cart.add(top);
  for (const s of [-1, 1]) { const p = M(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), 0xdddddd, 0.01); p.position.set(1.25 * s, 2.5, 0.7); cart.add(p); const w = M(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 14), 0x2a2a30, 0.015); w.rotation.z = PI / 2; w.position.set(1.0 * s, 0.38, 0.5); cart.add(w); }
  for (let i = 0; i < 6; i++) { const st = M(RB(0.5, 0.06, 1.9, 0.01), i % 2 ? 0xffffff : 0xe8473a, 0.01); st.position.set(-1.25 + i * 0.5, 3.45 - 0.02 * (i % 2), 0.05); cart.add(st); }
  const cone = M(new THREE.ConeGeometry(0.3, 0.7, 12), 0xd9a45a, 0.02); cone.rotation.x = PI; cone.position.set(0, 3.9, 0.1); cart.add(cone); const sc = M(SPH(0.34), 0xff9ec4, 0.02); sc.position.set(0, 4.4, 0.1); cart.add(sc); const sc2 = M(SPH(0.28), 0xfff0b0, 0.02); sc2.position.set(0, 4.75, 0.1); cart.add(sc2);
  scene.add(cart); }
// football
const ball = new THREE.Group(); { const b = M(SPH(0.42, 14), 0xffffff, 0.02); ball.add(b); for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(SPH(0.14, 8), basic(0x20232b)); const a = i / 6 * 2 * PI; p.position.set(Math.cos(a) * 0.38, (i % 2 ? 0.2 : -0.2), Math.sin(a) * 0.38); p.scale.set(1, 0.4, 1); p.lookAt(0, 0, 0); ball.add(p); } scene.add(ball); }
// pigeon
const pigeon = new THREE.Group(); { const body = M(SPH(0.38, 14), 0x9aa0ad, 0.02); body.scale.set(1.2, 0.9, 0.9); body.position.y = 0.55; pigeon.add(body); const hd = new THREE.Group(); hd.position.set(0.38, 0.95, 0); const h = M(SPH(0.2, 12), 0x8a90a0, 0.02); hd.add(h); const bk = M(new THREE.ConeGeometry(0.06, 0.2, 8), 0xf0a030, 0.01); bk.rotation.z = -PI / 2; bk.position.set(0.22, -0.02, 0); hd.add(bk);
  for (const z of [0.1, -0.1]) { const e = new THREE.Mesh(SPH(0.045, 8), basic(0xff9a30)); e.position.set(0.12, 0.05, z); hd.add(e); const p = new THREE.Mesh(SPH(0.022, 6), basic(0x111111)); p.position.set(0.15, 0.05, z * 1.05); hd.add(p); }
  pigeon.add(hd); pigeon.userData.head = hd; const tail = M(RB(0.45, 0.1, 0.2, 0.03), 0x6a7080, 0.01); tail.position.set(-0.55, 0.6, 0); tail.rotation.z = 0.3; pigeon.add(tail);
  for (const z of [0.12, -0.12]) { const l = M(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 5), 0xf0a030, 0.005); l.position.set(0.05, 0.15, z); pigeon.add(l); }
  pigeon.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(pigeon); }
// umbrella (closed + open forms)
const umb = new THREE.Group(); { const closed = new THREE.Group(); const cone = M(new THREE.ConeGeometry(0.2, 2.4, 10), 0xe03030, 0.02); cone.position.y = 1.3; closed.add(cone); const hd = M(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6), 0x3a2a1a, 0.01); hd.position.y = 0.1; closed.add(hd); const tip = M(SPH(0.07, 6), 0xffd34a, 0.005); tip.position.y = 2.55; closed.add(tip);
  const open = new THREE.Group(); const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 12, 0, 2 * PI, 0, PI / 2), new THREE.MeshToonMaterial({ color: 0xe03030, gradientMap: grad, side: THREE.DoubleSide })); dome.position.y = 1.5; open.add(dome); const pole = M(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), 0x3a2a1a, 0.01); pole.position.y = 1.0; open.add(pole);
  for (let i = 0; i < 6; i++) { const rb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.7), basic(0xffffff)); rb.position.y = 2.0; rb.rotation.y = i * PI / 3; const a = new THREE.Group(); a.rotation.y = i * PI / 3; const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.01), basic(0xffffff)); } 
  umb.add(closed, open); umb.userData = { closed, open }; scene.add(umb); }
function showUmb(x, y, z, ry = 0, openAmt = 0, scale = 1, tilt = 0.25) { umb.visible = true; umb.position.set(x, y, z); umb.rotation.set(tilt, ry, 0); umb.scale.setScalar(scale); umb.userData.closed.visible = openAmt < 0.5; umb.userData.open.visible = openAmt >= 0.5; umb.userData.open.scale.setScalar(0.4 + 0.6 * ss(openAmt)); }
// newspaper
const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshToonMaterial({ color: 0xf2efe4, gradientMap: grad, side: THREE.DoubleSide, map: canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#f2efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#555'; for (let i = 0; i < 9; i++) g.fillRect(8, 8 + i * 9, 40 + hash(i) * 70, 4); g.fillStyle = '#999'; g.fillRect(80, 10, 40, 40); }) })); scene.add(paper);
// big tree for the girl + puddle
const girlTree = tree2(36, 6.5, 1.8); const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), basic(0x9ec4e8, { transparent: true, opacity: 0.0 })); puddle.rotation.x = -PI / 2; puddle.position.set(36, 0.06, 9.4); scene.add(puddle);
// cast
const iceMan = human({ name: 'ice', shirt: 0xffffff, sleeve: 0xffffff, pants: 0x3b6fb0, hair: 0x2a1a10, hairStyle: 'slick', skin: 0xf1c27d, shoe: 0xffffff });
const oldMan = human({ name: 'old', shirt: 0x8a5a3a, pants: 0x4a4a52, hair: 0xd8d8dc, hairStyle: 'slick', skin: 0xf0c49a });
const boy = human({ name: 'boy', shirt: 0x2ecc71, pants: 0x34495e, hair: 0xd9a441, hairStyle: 'messy', skin: 0xc68a5a, shoe: 0xe8473a });
const girl = human({ name: 'girl', shirt: 0xff7aa8, pants: 0xff7aa8, hair: 0x15151a, hairStyle: 'long', skin: 0xf6d0b0, shoe: 0x6aa8e8 });
ACT.forEach(a => scene.add(a.root));
