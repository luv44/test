// OWNER: 3D & Animation. Procedural dining room (metres). Merged static geometry, shared materials.
import {
  Group, Mesh, Shape, Path, ExtrudeGeometry, PlaneGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, LatheGeometry, Vector2,
  Matrix4, Quaternion, Euler, Vector3, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, DoubleSide, Color, SpotLight,
  CatmullRomCurve3, InstancedMesh, Object3D, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, toTexture, rng, tick } from './textures.js';
import { Billboards, createFlame } from './fx.js';

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _s = new Vector3(1, 1, 1);
const xf = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(sx, sy, sz)).clone();

class Batch {
  constructor() { this.map = new Map(); }
  add(key, geo, m) { const g = geo.clone().applyMatrix4(m); if (!this.map.has(key)) this.map.set(key, []); this.map.get(key).push(g); }
  build(parent, mats, shadows = false) {
    const out = {};
    for (const [key, list] of this.map) {
      const anyIdx = list.some((g) => g.index), allIdx = list.every((g) => g.index);
      const arr = anyIdx && !allIdx ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
      for (const g of arr) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      const merged = mergeGeometries(arr, false);
      list.forEach((g) => g.dispose());
      const mesh = new Mesh(merged, mats[key]); mesh.castShadow = mesh.receiveShadow = false; parent.add(mesh); out[key] = mesh;
    }
    return out;
  }
}
const lathe = (pts, seg) => new LatheGeometry(pts.map((p) => new Vector2(p[0], p[1])), seg);
const box = (w, h, d) => new BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 12) => new CylinderGeometry(rt, rb, h, s);

function archWall(width, height, depth, arches, segs = 24) {
  const s = new Shape(); s.moveTo(-width / 2, 0); s.lineTo(width / 2, 0); s.lineTo(width / 2, height); s.lineTo(-width / 2, height); s.closePath();
  for (const a of arches) {
    const p = new Path(), hw = a.w / 2;
    p.moveTo(a.x - hw, a.y0 ?? 0); p.lineTo(a.x + hw, a.y0 ?? 0); p.lineTo(a.x + hw, a.h - hw); p.absarc(a.x, a.h - hw, hw, 0, Math.PI, false); p.lineTo(a.x - hw, a.y0 ?? 0);
    s.holes.push(p);
  }
  return new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: segs });
}

export async function buildRoom(A, renderer, onTick) {
  const { Q } = A, g = new Group(), R = rng(3), S = Q.texSize;
  const tx = (name, canvas, rep) => { const t = toTexture(canvas, { aniso: Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy()) }); if (rep) t.repeat.set(rep[0], rep[1]); return t; };
  const T = {};
  T.brick = tx('brick', paint.brick(S)); await tick();
  T.plaster = tx('plaster', paint.plaster(S)); await tick();
  T.floor = tx('floor', paint.planks(S), [3, 2]); await tick();
  T.linen = tx('linen', paint.linen(Math.max(256, S / 2)), [4, 4]); await tick();
  T.marble = tx('marble', paint.marble(Math.max(256, S / 2)), [2, 1]); await tick();
  T.wood = A.T.walnut;
  const P = Q.name !== 'low' ? MeshPhysicalMaterial : MeshStandardMaterial;
  const M = {
    brick: new MeshStandardMaterial({ map: T.brick, bumpMap: T.brick, bumpScale: 3, roughness: 0.92, color: 0xd9c4b4 }),
    plaster: new MeshStandardMaterial({ map: T.plaster, bumpMap: T.plaster, bumpScale: 2, roughness: 0.95, color: 0xb59f88 }),
    ceiling: new MeshStandardMaterial({ map: T.plaster, roughness: 1, color: 0x3a3028 }),
    floor: new MeshStandardMaterial({ map: T.floor, bumpMap: T.floor, bumpScale: 0.25, roughness: 0.34, metalness: 0.05, envMapIntensity: 1.1 }),
    beam: new MeshStandardMaterial({ map: A.T.walnut, roughness: 0.75, color: 0x6b4a34 }),
    wood: new MeshStandardMaterial({ map: A.T.walnut, roughness: 0.5, color: 0xc8a88c }),
    cloth: new P({ color: 0xc9bca6, map: T.linen, bumpMap: T.linen, bumpScale: 0.6, roughness: 0.9, side: DoubleSide, ...(P === MeshPhysicalMaterial ? { sheen: 1, sheenColor: new Color(0xfff2dc), sheenRoughness: 0.5 } : {}) }),
    plate: new MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.25 }),
    glass: new P({ color: 0xdfe8ee, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false, envMapIntensity: 1.8, ...(P === MeshPhysicalMaterial ? { clearcoat: 1, clearcoatRoughness: 0, ior: 1.5 } : {}) }),
    wine: new MeshStandardMaterial({ color: 0x4a0f18, roughness: 0.1 }),
    candle: new MeshStandardMaterial({ color: 0xf1e7d0, roughness: 0.6 }),
    brass: new MeshStandardMaterial({ color: 0xb48a4c, metalness: 1, roughness: 0.32, side: DoubleSide, envMapIntensity: 1.3 }),
    bulb: new MeshBasicMaterial({ color: 0xffd9a0 }),
    flameTip: new MeshBasicMaterial({ color: 0xffc27a }),
    chair: new MeshStandardMaterial({ map: A.T.walnut, roughness: 0.55, color: 0xe0b896 }),
    leather: new MeshStandardMaterial({ color: 0x2b1810, roughness: 0.5, bumpMap: A.T.bump, bumpScale: 0.5 }),
    counter: new MeshStandardMaterial({ map: T.marble, roughness: 0.22, metalness: 0.15, envMapIntensity: 1.2 }),
    bottle: new MeshStandardMaterial({ color: 0x1f2a1c, roughness: 0.12, metalness: 0.2 }),
    amber: new MeshStandardMaterial({ color: 0x8a4f18, roughness: 0.15, emissive: 0x3a1a05, emissiveIntensity: 0.8 }),
    window: new MeshBasicMaterial({ color: 0x1c2a3a }),
    alcove: new MeshBasicMaterial({ color: 0x4a2a12 }),
    coal: new MeshStandardMaterial({ color: 0x120805, emissive: 0xff4a10, emissiveIntensity: 1.2, roughness: 0.9 }),
    log: new MeshStandardMaterial({ color: 0x3a261a, roughness: 0.9, emissive: 0x3a1204, emissiveIntensity: 0.6, map: A.T.walnut, bumpMap: A.T.walnut, bumpScale: 2 }),
    soot: new MeshStandardMaterial({ color: 0x120d0a, roughness: 1 }),
  };
  A.roomM = M; A.roomT = T;
  const b = new Batch(), W = 16, D = 12, H = 4.2, seg = (n) => Math.max(6, Math.round(n * Q.seg));

  // floor
  const floor = new Mesh(new PlaneGeometry(W, D), M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = false; g.add(floor);
  // ceiling & beams
  const ceil = new Mesh(new PlaneGeometry(W, D), M.ceiling); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  for (let i = -3; i <= 3; i++) b.add('beam', box(0.28, 0.34, D), xf(i * 2.3, H - 0.17, 0));
  b.add('beam', box(W, 0.3, 0.3), xf(0, H - 0.15, -2.6)); b.add('beam', box(W, 0.3, 0.3), xf(0, H - 0.15, 2.6));

  // back wall z=-6 with three arches (hearth, 2 alcoves)
  const arches = [{ x: -4.5, w: 2.8, h: 2.7 }, { x: 0.8, w: 1.5, h: 2.5, y0: 0.9 }, { x: 4.4, w: 1.5, h: 2.5, y0: 0.9 }];
  const bw = archWall(W, H, 0.5, arches, seg(24)); bw.translate(0, 0, -6.0 - 0.5); // front face at z=-6.0
  g.add(Object.assign(new Mesh(bw, M.brick), {}));
  // recess back wall + hearth box (inside arches)
  b.add('soot', box(3.0, 2.8, 0.1), xf(-4.5, 1.4, -6.7)); b.add('soot', box(0.12, 2.5, 0.7), xf(-5.84, 1.25, -6.4)); b.add('soot', box(0.12, 2.5, 0.7), xf(-3.16, 1.25, -6.4));
  b.add('soot', box(2.8, 0.15, 0.9), xf(-4.5, 0.075, -6.4));
    // alcove interiors
  for (const a of [arches[1], arches[2]]) {
    b.add('alcove', box(a.w + 0.1, a.h - a.y0 + 0.1, 0.05), xf(a.x, (a.h + a.y0) / 2, -6.62));
    for (let sh = 0; sh < 3; sh++) b.add('wood', box(a.w, 0.04, 0.35), xf(a.x, a.y0 + 0.5 + sh * 0.5, -6.45));
  }
  // side walls
  const lw = archWall(D, H, 0.4, [{ x: -2.2, w: 1.4, h: 2.9, y0: 0.5 }, { x: 2.2, w: 1.4, h: 2.9, y0: 0.5 }], seg(24));
  lw.rotateY(Math.PI / 2); lw.translate(-W / 2 - 0.4, 0, 0); // faces +x at x=-8
  g.add(new Mesh(lw, M.plaster));
  for (const z of [-2.2, 2.2]) b.add('window', box(0.05, 2.5, 1.5), xf(-W / 2 - 0.3, 1.75, z));
  const rw = new Mesh(new PlaneGeometry(D, H), M.plaster); rw.rotation.y = -Math.PI / 2; rw.position.set(W / 2, H / 2, 0); g.add(rw);
  const fw = new Mesh(new PlaneGeometry(W, H), M.plaster); fw.rotation.y = Math.PI; fw.position.set(0, H / 2, D / 2); g.add(fw);
  // wainscot
  b.add('wood', box(0.05, 1.0, D), xf(W / 2 - 0.03, 0.5, 0));

  // ------- dining tables -------
  const tpos = [[-2.0, -2.9], [0.9, -3.4], [-5.6, 1.4], [-2.6, 0.9], [0.6, 1.2], [-6.0, -2.2], [3.4, -2.4]].slice(0, Q.tables);
  const glowItems = []; const pend = [];
  const clothG = lathe([[0, 0.74], [0.5, 0.74], [0.53, 0.72], [0.6, 0.55], [0.64, 0.36], [0.66, 0.2]], seg(40));
  const plateG = lathe([[0, 0], [0.07, 0], [0.12, 0.012], [0.135, 0.02], [0.12, 0.016], [0.0, 0.006]], seg(16));
  const glassG = lathe([[0, 0], [0.04, 0], [0.042, 0.008], [0.006, 0.014], [0.006, 0.09], [0.04, 0.12], [0.047, 0.16], [0.042, 0.2], [0.03, 0.215]], seg(14));
  const wineG = lathe([[0, 0.125], [0.043, 0.138], [0.046, 0.16]], seg(14));
  const candG = cyl(0.025, 0.025, 0.1, 8), chairBack = box(0.42, 0.5, 0.035), seat = box(0.42, 0.045, 0.42), leg = box(0.04, 0.45, 0.04);
  const tableTopY = 0.75;
  tpos.forEach(([x, z], i) => {
    b.add('cloth', clothG, xf(x, 0, z));
    for (let s = 0; s < 2; s++) {
      const a = s * Math.PI + i; const px = x + Math.cos(a) * 0.27, pz = z + Math.sin(a) * 0.27;
      b.add('plate', plateG, xf(px, tableTopY, pz));
      b.add('glass', glassG, xf(x + Math.cos(a + 0.9) * 0.3, tableTopY, z + Math.sin(a + 0.9) * 0.3));
      if (s === 0) b.add('wine', wineG, xf(x + Math.cos(a + 0.9) * 0.3, tableTopY, z + Math.sin(a + 0.9) * 0.3));
      // chair outside table
      const cx = x + Math.cos(a) * 0.82, cz = z + Math.sin(a) * 0.82, ry = -a + Math.PI / 2;
      b.add('chair', seat, xf(cx, 0.46, cz, ry));
      b.add('chair', chairBack, xf(cx + Math.cos(a) * 0.19, 0.72, cz + Math.sin(a) * 0.19, ry));
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
        const ca = Math.cos(ry), sa = Math.sin(ry);
        b.add('chair', leg, xf(cx + lx * ca + lz * sa, 0.225, cz - lx * sa + lz * ca));
      }
    }
    b.add('candle', candG, xf(x, tableTopY + 0.05, z)); b.add('bulb', new SphereGeometry(0.014, 6, 4).scale(1, 1.8, 1), xf(x, tableTopY + 0.115, z));
    glowItems.push({ pos: [x, tableTopY + 0.14, z], size: 0.6, color: [1, 0.62, 0.28], alpha: 0.5 });
    glowItems.push({ pos: [x, tableTopY + 0.02, z], size: 1.6, color: [1, 0.55, 0.22], alpha: 0.12 });
  });
  // ------- brass pendants (over tables and counter) -------
  const shade = lathe([[0.05, 0.4], [0.1, 0.36], [0.22, 0.2], [0.3, 0.02], [0.295, 0.0], [0.27, 0.015], [0.19, 0.19], [0.07, 0.33], [0.0, 0.34]], seg(24));
  const pp = [[-2.0, -2.9], [0.9, -3.4], [-2.6, 0.9], [0.6, 1.2]].filter((_, i) => i < Math.max(2, Q.tables - 2));
  const cp = [[5.8, -2.4], [5.8, 0], [5.8, 2.4]];
  const lampY = 2.55;
  for (const [x, z] of pp.concat(cp)) {
    b.add('brass', shade, xf(x, lampY, z)); b.add('brass', cyl(0.008, 0.008, H - lampY - 0.4, 4), xf(x, lampY + 0.4 + (H - lampY - 0.4) / 2, z));
    b.add('bulb', new SphereGeometry(0.07, 10, 8), xf(x, lampY + 0.1, z));
    glowItems.push({ pos: [x, lampY + 0.08, z], size: 1.4, color: [1, 0.72, 0.38], alpha: 0.55 });
    pend.push([x, z]);
  }
  // ------- counter, stools, back bar -------
  const cx = 6.7;
  b.add('counter', box(0.8, 0.06, 7.4), xf(cx, 1.07, 0)); b.add('wood', box(0.62, 1.04, 7.2), xf(cx + 0.05, 0.52, 0));
  b.add('brass', cyl(0.025, 0.025, 7.2, 8).rotateX(Math.PI / 2), xf(cx - 0.34, 0.25, 0));
  for (let i = 0; i < 12; i++) {
    const z = -3.3 + i * 0.6;
    b.add('leather', cyl(0.19, 0.17, 0.07, 14), xf(cx - 0.85, 0.72, z)); b.add('brass', cyl(0.018, 0.018, 0.68, 6), xf(cx - 0.85, 0.36, z));
    b.add('brass', cyl(0.17, 0.2, 0.025, 14), xf(cx - 0.85, 0.013, z)); b.add('brass', new TorusGeometry(0.15, 0.008, 4, 12).rotateX(Math.PI / 2), xf(cx - 0.85, 0.28, z));
  }
  for (let i = 0; i < 5; i++) { b.add('plate', plateG, xf(cx - 0.12, 1.1, -2.9 + i * 1.5)); b.add('glass', glassG, xf(cx - 0.2, 1.1, -2.6 + i * 1.5)); }
  // back bar shelves on right wall with bottles (instanced)
  for (let s = 0; s < 3; s++) b.add('wood', box(0.4, 0.04, 6.5), xf(W / 2 - 0.22, 1.4 + s * 0.55, 0));
  b.add('wood', box(0.1, 2.4, 6.6), xf(W / 2 - 0.07, 1.6, 0));
  glowItems.push({ pos: [W / 2 - 0.35, 2.2, 0], size: 5.5, color: [1, 0.55, 0.22], alpha: 0.1 });
  const bottleG = lathe([[0, 0], [0.04, 0], [0.042, 0.02], [0.042, 0.18], [0.03, 0.24], [0.016, 0.29], [0.016, 0.34], [0, 0.34]], 8);
  const nb = Q.bottles;
  for (let i = 0; i < nb; i++) { const s = i % 3, z = -3 + (Math.floor(i / 3) / Math.max(1, nb / 3 - 1)) * 6 + R() * 0.1; b.add(i % 2 ? 'bottle' : 'amber', bottleG, xf(W / 2 - 0.3, 1.42 + s * 0.55, z, 0, 1, 0.9 + R() * 0.3, 1)); }

  const meshes = b.build(g, M);
  const calls = Object.keys(meshes).length;
  // glow points (candles, pendants, alcoves)
  const glow = new Billboards({ mode: 'glow', items: glowItems, soft: true });
  g.add(glow);
  // pendant lights (spot) – tier dependent
  const spots = [];
  const spotPos = [[-1.2, -3.0], [-2.6, 0.9], [5.8, 0]];
  for (let i = 0; i < Q.spots; i++) {
    const [x, z] = spotPos[i], sp = new SpotLight(0xffc680, 0, 9, 0.9, 0.7, 1.6);
    sp.position.set(x, 2.5, z); sp.target.position.set(x, 0.7, z); g.add(sp, sp.target); spots.push(sp);
  }
  // light pool decals (cheap faux reflection on floor)
  const poolMat = new MeshBasicMaterial({ map: A.T.shadow, color: 0xffa860, transparent: true, opacity: 0.12, depthWrite: false, blending: 2 });
  for (const [x, z] of pend) { const pl = new Mesh(new PlaneGeometry(2.6, 2.6), poolMat); pl.rotation.x = -Math.PI / 2; pl.position.set(x, 0.01, z); pl.renderOrder = 2; g.add(pl); }
  // ------- hearth fire -------
  const fire = new Group(); fire.position.set(-4.5, 0.15, -6.25);
  const logG = cyl(0.09, 0.1, 1.3, 8);
  for (let i = 0; i < 4; i++) { const l = new Mesh(logG, M.log); l.rotation.z = Math.PI / 2; l.rotation.y = (i - 1.5) * 0.35; l.position.set(0, 0.1 + (i % 2) * 0.16, (i - 1.5) * 0.12); fire.add(l); }
  const coals = new Mesh(new SphereGeometry(0.5, 12, 6).scale(1.2, 0.12, 0.6), M.coal); coals.position.y = 0.04; fire.add(coals);
  const flame = createFlame({ width: 0.9, height: 1.25, cards: 3, seed: 2 }); flame.position.y = 0.12; fire.add(flame);
  const flame2 = createFlame({ width: 0.6, height: 0.9, cards: 2, seed: 7 }); flame2.position.set(-0.55, 0.12, 0.05); fire.add(flame2);
  const flame3 = createFlame({ width: 0.6, height: 0.8, cards: 2, seed: 4 }); flame3.position.set(0.55, 0.12, 0.0); fire.add(flame3);
  g.add(fire);
  const embers = new Billboards({ count: Q.roomEmbers, mode: 'ember', center: [-4.5, 0.8, -6.1], box: [1.4, 3.2, 0.6], size: [0.012, 0.03], seed: 31 });
  g.add(embers);
  const hearthLight = new Vector3(-4.5, 1.0, -5.6);

  // camera curves (metres)
  const camC = new CatmullRomCurve3([
    new Vector3(-0.8, 1.55, 1.8), new Vector3(-2.4, 1.5, -1.4), new Vector3(-1.2, 1.75, 3.4),
    new Vector3(2.0, 1.7, 3.6), new Vector3(3.6, 1.45, 3.4), new Vector3(3.9, 1.38, -0.6), new Vector3(3.8, 1.35, -3.2),
  ], false, 'catmullrom', 0.5);
  const tgtC = new CatmullRomCurve3([
    new Vector3(-4.5, 1.35, -6.0), new Vector3(-4.5, 1.2, -6.0), new Vector3(0.6, 0.9, -1.0),
    new Vector3(0.9, 0.85, -1.2), new Vector3(6.4, 1.1, 1.8), new Vector3(6.4, 1.2, -0.6), new Vector3(6.4, 1.2, -2.6),
  ], false, 'catmullrom', 0.5);

  const group = g;
  const update = (t, hot) => {
    glow.setTime(t); embers.setTime(t);
    for (const f of [flame, flame2, flame3]) f.userData.setTime(t);
    M.coal.emissiveIntensity = 1.1 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 13.1) * 0.15;
  };
  const dispose = () => { glow.geometry.dispose(); glow.material.dispose(); embers.geometry.dispose(); embers.material.dispose(); flame.userData.dispose(); flame2.userData.dispose(); flame3.userData.dispose(); };
  return { group, update, spots, camC, tgtC, hearthLight, floor, fire, flames: [flame, flame2, flame3], calls, dispose, embers, pend, M };
}
