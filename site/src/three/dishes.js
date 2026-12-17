// OWNER: 3D & Animation. Procedural signature dishes: ribeye, scallops, apple tart + shared table.
import {
  Group, Mesh, LatheGeometry, Vector2, Shape, ExtrudeGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry,
  TubeGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, InstancedMesh, Object3D, MeshStandardMaterial, MeshPhysicalMaterial, TorusGeometry,
  DoubleSide, Color, MeshBasicMaterial, BoxGeometry, Matrix4, Quaternion, Euler, PolarGridHelper,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paint, toTexture, rng, fbm, tick } from './textures.js';

const lathe = (pts, seg) => new LatheGeometry(pts.map((p) => new Vector2(p[0], p[1])), seg);

function jitter(geo, amp, freq, seed = 1) {
  const p = geo.attributes.position, r = rng(seed);
  const ph = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * freq + ph[0]) * Math.sin(y * freq * 1.3 + ph[1]) * Math.sin(z * freq * 0.8 + ph[2]);
    p.setZ(i, z + n * amp);
  }
  geo.computeVertexNormals();
  return geo;
}

export async function buildAssets(Q, renderer) {
  const S = Q.texSize, A = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
  const T = {};
  const t = (name, canvas, srgb = true) => (T[name] = toTexture(canvas, { srgb, aniso: A }));
  t('crust', paint.crust(S)); await tick();
  t('meatCut', paint.meatCut(S)); await tick();
  t('ceramic', paint.ceramicDark(S)); await tick();
  t('slate', paint.slate(S)); await tick();
  t('walnut', paint.walnut(S)); await tick();
  t('apple', paint.appleSkin(Math.max(256, S / 2))); await tick();
  t('pastry', paint.pastry(Math.max(256, S / 2))); await tick();
  t('cauli', paint.cauliflower(Math.max(256, S / 2)), true); await tick();
  t('bump', paint.fineBump(256), false);
  t('shadow', paint.shadow(128)); T.shadow.wrapS = T.shadow.wrapT = 1001;
  const P = Q.name !== 'low' ? MeshPhysicalMaterial : MeshStandardMaterial;
  const M = {
    crust: new MeshStandardMaterial({ map: T.crust, bumpMap: T.bump, bumpScale: 0.5, roughness: 0.78, color: 0xffffff }),
    meatCut: new MeshStandardMaterial({ map: T.meatCut, roughness: 0.42, bumpMap: T.bump, bumpScale: 0.6 }),
    ceramic: new P({ map: T.ceramic, roughness: 0.46, metalness: 0, envMapIntensity: 0.4, ...(P === MeshPhysicalMaterial ? { clearcoat: 0.35, clearcoatRoughness: 0.2 } : {}) }),
    slate: new MeshStandardMaterial({ map: T.slate, roughness: 0.78, bumpMap: T.slate, bumpScale: 1.2 }),
    walnut: new MeshStandardMaterial({ map: T.walnut, color: 0x7d6455, roughness: 0.42, metalness: 0, bumpMap: T.walnut, bumpScale: 0.5 }),
    butter: new P({ color: 0xf2d27a, roughness: 0.32, ...(P === MeshPhysicalMaterial ? { clearcoat: 0.5, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new Color(0xfff0b0) } : {}) }),
    jus: new P({ color: 0x1b0d06, roughness: 0.12, ...(P === MeshPhysicalMaterial ? { clearcoat: 1, clearcoatRoughness: 0.05 } : {}) }),
    rosemary: new MeshStandardMaterial({ color: 0x4b6b2f, roughness: 0.65 }),
    stem: new MeshStandardMaterial({ color: 0x5b4a2c, roughness: 0.8 }),
    salt: new MeshStandardMaterial({ color: 0xfaf4e6, roughness: 0.25 }),
    garlic: new MeshStandardMaterial({ color: 0xd9a65a, roughness: 0.45 }),
    scallop: new P({ map: null, color: 0xe9c88a, roughness: 0.38, ...(P === MeshPhysicalMaterial ? { clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new Color(0xffe9bf) } : {}) }),
    cauli: new P({ map: T.cauli, color: 0xffffff, roughness: 0.3, bumpMap: T.bump, bumpScale: 0.25, ...(P === MeshPhysicalMaterial ? { clearcoat: 0.55, clearcoatRoughness: 0.25 } : {}) }),
    herb: new MeshStandardMaterial({ color: 0x5f9a36, roughness: 0.5, side: DoubleSide }),
    chive: new P({ color: 0x4f8f2a, roughness: 0.15, ...(P === MeshPhysicalMaterial ? { clearcoat: 1 } : {}) }),
    crumb: new MeshStandardMaterial({ color: 0x9a5f2a, roughness: 0.8 }),
    iron: new MeshStandardMaterial({ color: 0x1a1a1b, roughness: 0.52, metalness: 0.85, bumpMap: T.bump, bumpScale: 0.8 }),
    pastry: new MeshStandardMaterial({ map: T.pastry, roughness: 0.6, bumpMap: T.pastry, bumpScale: 1.5 }),
    apple: new P({ map: T.apple, roughness: 0.28, ...(P === MeshPhysicalMaterial ? { clearcoat: 1, clearcoatRoughness: 0.06 } : {}) }),
    iceCream: new P({ color: 0xeadcb8, roughness: 0.75, bumpMap: T.bump, bumpScale: 0.8, ...(P === MeshPhysicalMaterial ? { sheen: 0.6, sheenColor: new Color(0xffffff), sheenRoughness: 0.5 } : {}) }),
    contact: new MeshBasicMaterial({ map: T.shadow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
  // plates re-use cloned maps (shared GPU texture)
  const G = Q.seg;
  const seg = (n) => Math.max(8, Math.round(n * G));
  return { T, M, seg, Q };
}

function plate(A, mat, r = 1) {
  const s = A.seg(64);
  const g = lathe([[0, 0.0], [0.58, 0.0], [0.64, 0.02], [0.93, 0.06], [0.99, 0.09], [1.0, 0.105], [0.97, 0.112], [0.9, 0.08], [0.66, 0.052], [0.0, 0.046]], s);
  const m = new Mesh(g, mat); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; m.userData.top = 0.05;
  return m;
}
function contact(A, size) {
  const m = new Mesh(new PlaneGeometry(size, size), A.M.contact); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1; return m;
}
const shadowOn = (o) => o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });

export function buildTable(A) {
  const g = new Group(), M = A.M, s = A.seg(96);
  const top = new Mesh(new CircleGeometry(3.4, s), M.walnut); top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
  M.walnut.map.repeat.set(1.6, 1.6);
  const edge = new Mesh(lathe([[3.4, 0.0], [3.45, -0.04], [3.46, -0.3], [3.3, -0.5], [0, -0.5]], s), M.walnut);
  edge.receiveShadow = true;
  g.add(top, edge);
  return g;
}

// ---------- 0: Ribeye ----------
function ribeye(A) {
  const g = new Group(), M = A.M, spin = new Group();
  g.add(spin);
  spin.add(plate(A, M.ceramic, 1.12));
  const R = rng(5);
  // jus pool
  const jus = new Mesh(new CircleGeometry(0.72, A.seg(40)), M.jus); jus.rotation.x = -Math.PI / 2; jus.position.set(-0.04, 0.056, 0.04); jus.scale.set(1, 0.85, 1); spin.add(jus);
  // steak: extruded rounded outline with noise relief
  const sh = new Shape();
  sh.moveTo(-0.6, 0.0); sh.bezierCurveTo(-0.6, 0.3, -0.25, 0.4, 0.1, 0.38); sh.bezierCurveTo(0.45, 0.36, 0.64, 0.2, 0.6, -0.05);
  sh.bezierCurveTo(0.56, -0.3, 0.3, -0.38, 0.0, -0.36); sh.bezierCurveTo(-0.35, -0.34, -0.6, -0.27, -0.6, 0.0);
  let sg = new ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.1, bevelSegments: Math.max(3, Math.round(6 * A.Q.seg)), curveSegments: A.seg(30) });
  sg.rotateX(-Math.PI / 2); sg.deleteAttribute('normal'); sg.deleteAttribute('uv'); sg = mergeVertices(sg, 1e-4);
  sg.setAttribute('uv', new Float32BufferAttribute(new Float32Array(sg.attributes.position.count * 2), 2));
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = (fbm((x + 1) * 0.5 % 1, (z + 1) * 0.5 % 1, 6, 3) - 0.5) * 0.05; p.setY(i, y + n * (y > 0.1 ? 1 : 0.2) + (y > 0.1 ? 0.04 * (1 - (x * x + z * z) * 1.4) : 0)); } sg.computeVertexNormals(); }
  { // planar projection UVs (top-down with a slight y shear) so the crust texture never stretches on the bevel
    const p = sg.attributes.position, uv = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.85 + p.getY(i) * 0.9 + 0.5, p.getZ(i) * 0.85 + p.getY(i) * 0.9 + 0.5);
    uv.needsUpdate = true;
  }
  M.crust.map.repeat.set(1, 1);
  const steak = new Mesh(sg, M.crust); steak.position.set(-0.22, 0.062, -0.12); steak.rotation.y = 0.25; steak.scale.set(0.95, 1, 0.95);
  spin.add(steak);
  // fan of cut slices (cross-section faces up-forward)
  const ss = new Shape();
  ss.moveTo(-0.34, 0.0); ss.bezierCurveTo(-0.34, 0.2, -0.12, 0.26, 0.07, 0.25); ss.bezierCurveTo(0.28, 0.24, 0.36, 0.12, 0.34, -0.02);
  ss.bezierCurveTo(0.32, -0.18, 0.16, -0.22, 0.0, -0.21); ss.bezierCurveTo(-0.2, -0.2, -0.34, -0.15, -0.34, 0.0);
  const slg = new ExtrudeGeometry(ss, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: A.seg(20) });
  const cutMap = M.meatCut.map.clone(); cutMap.repeat.set(1 / 0.72, 1 / 0.5); cutMap.offset.set(0.5, 0.5); cutMap.needsUpdate = true; A.T.cutClone = cutMap;
  const cutMat = new (A.Q.name === 'low' ? MeshStandardMaterial : MeshPhysicalMaterial)({ map: cutMap, roughness: 0.3, bumpMap: A.T.bump, bumpScale: 0.5, ...(A.Q.name === 'low' ? {} : { clearcoat: 0.7, clearcoatRoughness: 0.18 }) });
  const sideMat = new MeshStandardMaterial({ map: A.T.crust, roughness: 0.55, color: 0x7a4a30 });
  A.M.cut = cutMat;
  for (let i = 0; i < 3; i++) {
    const m = new Mesh(slg, [cutMat, sideMat]);
    m.position.set(0.24 + i * 0.2, 0.2 - i * 0.015, 0.44 - i * 0.07); m.rotation.set(-1.0, -0.12 - i * 0.05, 0.06 * i); m.scale.setScalar(0.98 - i * 0.06);
    spin.add(m);
  }
  // rosemary
  const stemC = new CatmullRomCurve3([new Vector3(-0.55, 0.34, 0.0), new Vector3(-0.3, 0.42, 0.06), new Vector3(0.0, 0.44, -0.02), new Vector3(0.3, 0.38, 0.1)]);
  spin.add(new Mesh(new TubeGeometry(stemC, 12, 0.012, 5), M.stem));
  const needle = new CylinderGeometry(0.0075, 0.002, 0.13, 4, 1).translate(0, 0.065, 0);
  const nI = Math.round(46 * Math.max(0.5, A.Q.seg)), needles = new InstancedMesh(needle, M.rosemary, nI), d = new Object3D(), p = new Vector3();
  for (let i = 0; i < nI; i++) {
    const u = 0.04 + (i / nI) * 0.94; stemC.getPoint(u, p); d.position.copy(p);
    const side = i % 2 ? 1 : -1; d.rotation.set(0, R() * 6.28, side * (0.9 + R() * 0.5)); d.rotation.order = 'YXZ';
    d.rotation.set(side * (0.8 + R() * 0.5), R() * 6.28, 0);
    d.scale.setScalar(1.2 - u * 0.5); d.updateMatrix(); needles.setMatrixAt(i, d.matrix);
  }
  spin.add(needles);
  // butter pat + melt
  const butter = new Mesh(new RoundedBoxGeometry(0.2, 0.06, 0.2, 3, 0.022), M.butter); butter.position.set(-0.06, 0.4, 0.0); butter.rotation.y = 0.5; spin.add(butter);
  const melt = new Mesh(new CircleGeometry(0.13, 20), M.butter); melt.rotation.x = -Math.PI / 2; melt.position.set(-0.06, 0.348, 0.0); melt.scale.set(1.25, 1, 1); spin.add(melt);
  // garlic cloves (roasted) + salt flakes
  for (let i = 0; i < 2; i++) { const c = new Mesh(new SphereGeometry(0.075, A.seg(14), A.seg(10)).scale(1, 0.9, 0.7), M.garlic); c.position.set(0.72 - i * 0.12, 0.1, -0.35 + i * 0.55); c.rotation.set(0.3, i, 0.5); spin.add(c); }
  const flakeG = new BoxGeometry(0.03, 0.012, 0.024), flakes = new InstancedMesh(flakeG, M.salt, 18);
  for (let i = 0; i < 18; i++) { d.position.set(-0.45 + R() * 0.8, 0.345 + R() * 0.02, -0.25 + R() * 0.45); d.rotation.set(R(), R() * 6, R()); d.scale.setScalar(0.7 + R() * 0.8); d.updateMatrix(); flakes.setMatrixAt(i, d.matrix); }
  spin.add(flakes);
  g.add(contact(A, 3.1)); shadowOn(spin);
  g.userData.spin = spin; g.userData.focusY = 0.25;
  return g;
}

// ---------- 1: Scallops ----------
function scallops(A) {
  const g = new Group(), M = A.M, spin = new Group(); g.add(spin);
  spin.add(plate(A, M.slate, 1.12));
  const R = rng(11), d = new Object3D();
  // cauliflower cream swoosh (comma)
  const sw = new Shape();
  sw.moveTo(-0.6, -0.15); sw.bezierCurveTo(-0.6, 0.35, 0.0, 0.5, 0.45, 0.25); sw.bezierCurveTo(0.7, 0.1, 0.7, -0.2, 0.55, -0.32);
  sw.bezierCurveTo(0.2, 0.0, -0.1, 0.05, -0.35, -0.12); sw.bezierCurveTo(-0.45, -0.2, -0.6, -0.4, -0.6, -0.15);
  const swG = new ExtrudeGeometry(sw, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 3, curveSegments: A.seg(26) });
  swG.rotateX(-Math.PI / 2); swG.deleteAttribute('normal'); const swM = mergeVertices(swG, 1e-4); swM.computeVertexNormals();
  const sm = new Mesh(swM, M.cauli); sm.position.set(-0.05, 0.04, 0.12); sm.scale.set(1.55, 1, 1.25); sm.rotation.y = -0.1; spin.add(sm);
  // scallops: lathe pucks with seared top/bottom
  const pts = [[0, 0.0], [0.17, 0.0], [0.225, 0.015], [0.245, 0.05], [0.245, 0.1], [0.23, 0.135], [0.17, 0.16], [0.0, 0.165]];
  const sg = lathe(pts, A.seg(36));
  // vertex colours: sear on top/bottom, pale side
  { const p = sg.attributes.position, col = new Float32Array(p.count * 3), c = new Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = Math.hypot(p.getX(i), p.getZ(i)); const topSear = Math.min(1, Math.max(0, (y - 0.07) / 0.05)), botSear = Math.min(1, Math.max(0, (0.035 - y) / 0.03));
      const sear = Math.max(topSear * (x < 0.2 ? 1 : 0.6), botSear); c.setRGB(1 + (0.34 - 1) * sear, 1 + (0.17 - 1) * sear, 1 + (0.06 - 1) * sear).multiplyScalar(1 - 0.06 * R()); col.set([c.r, c.g, c.b], i * 3); }
    sg.setAttribute('color', new (p.constructor)(col, 3)); }
  const scMat = M.scallop.clone(); scMat.vertexColors = true; scMat.color.set(0xf4e0b4); A.M.scallopV = scMat;
  const sc = [[-0.32, 0.02, 0.0, 0.0], [0.12, 0.06, 0.14, 0.4], [0.5, 0.1, -0.16, -0.3]];
  sc.forEach(([x, y, z, ry], i) => { const m = new Mesh(sg, scMat); m.position.set(x - 0.1, 0.05, z + 0.08); m.rotation.set(0.04 * i - 0.05, ry, 0.03 * i); m.scale.set(1.15, 1.15, 1.15); spin.add(m); });
  // micro-herbs
  const leaf = new SphereGeometry(0.03, 6, 4).scale(1, 0.18, 0.6), herbs = new InstancedMesh(leaf, M.herb, 26);
  for (let i = 0; i < 26; i++) { const k = R() * 3 | 0; d.position.set(sc[k][0] - 0.08 + (R() - 0.5) * 0.2, 0.24 + R() * 0.03, sc[k][2] + 0.06 + (R() - 0.5) * 0.2); d.rotation.set(R() * 1.2, R() * 6, R() * 1.2); d.scale.setScalar(0.8 + R()); d.updateMatrix(); herbs.setMatrixAt(i, d.matrix); }
  spin.add(herbs);
  // brown-butter crumbs
  const cr = new SphereGeometry(0.02, 5, 4), crumbs = new InstancedMesh(cr, M.crumb, 46);
  for (let i = 0; i < 46; i++) { const a = R() * 6.28, rr = 0.2 + R() * 0.65; d.position.set(Math.cos(a) * rr, 0.06 + R() * 0.02, Math.sin(a) * rr * 0.8); d.rotation.set(R(), R(), R()); d.scale.set(0.8 + R() * 0.8, 0.6 + R() * 0.4, 0.8 + R() * 0.8); d.updateMatrix(); crumbs.setMatrixAt(i, d.matrix); }
  spin.add(crumbs);
  // chive oil droplets
  const dr = new CylinderGeometry(0.03, 0.03, 0.006, 10), oil = new InstancedMesh(dr, M.chive, 14);
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, rr = 0.55 + R() * 0.3; d.position.set(Math.cos(a) * rr - 0.05, 0.053, Math.sin(a) * rr * 0.75); d.rotation.set(0, 0, 0); d.scale.setScalar(0.4 + R() * 0.9); d.updateMatrix(); oil.setMatrixAt(i, d.matrix); }
  spin.add(oil);
  g.add(contact(A, 3.1)); shadowOn(spin); g.userData.spin = spin; g.userData.focusY = 0.2;
  return g;
}

// ---------- 2: Cast-iron apple tart ----------
function tart(A) {
  const g = new Group(), M = A.M, spin = new Group(); g.add(spin);
  spin.add(plate(A, M.ceramic, 1.18)); // plate under the skillet
  const sk = new Group(); sk.position.y = 0.1; spin.add(sk);
  const s = A.seg(56);
  const body = new Mesh(lathe([[0, 0.0], [0.76, 0.0], [0.86, 0.04], [0.97, 0.2], [1.0, 0.25], [0.97, 0.255], [0.93, 0.21], [0.82, 0.075], [0.0, 0.065]], s), M.iron); sk.add(body);
  const handle = new Mesh(new CylinderGeometry(0.06, 0.085, 1.0, 14).rotateZ(Math.PI / 2), M.iron); handle.position.set(1.4, 0.2, 0.0); handle.rotation.z = 0.06; sk.add(handle);
  const hr = new Mesh(new TorusGeometry(0.075, 0.025, 8, 16), M.iron); hr.position.set(1.93, 0.21, 0); hr.rotation.y = Math.PI / 2; sk.add(hr);
  // pastry base + crust rim
  const pas = new Mesh(new CylinderGeometry(0.84, 0.8, 0.12, s), M.pastry); pas.position.y = 0.12; sk.add(pas);
  const rim = new Mesh(new TorusGeometry(0.82, 0.085, 10, s), M.pastry); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; rim.scale.set(1, 1, 0.8); sk.add(rim);
  // shingled apple slices (instanced)
  const R = rng(21), d = new Object3D();
  const slice = new SphereGeometry(0.5, A.seg(16), A.seg(9)).scale(1, 0.26, 0.55);
  const rings = [[0.66, 20, 0.22], [0.45, 14, 0.27], [0.25, 9, 0.31], [0.0, 1, 0.34]];
  const total = rings.reduce((a, r) => a + r[1], 0);
  const slices = new InstancedMesh(slice, M.apple, total); let k = 0;
  const col = new Color();
  for (const [rad, n, y] of rings) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rad;
    d.position.set(Math.cos(a) * rad, y + R() * 0.012, Math.sin(a) * rad); d.rotation.set(0, -a + Math.PI / 2, 0);
    d.rotateX(-0.28); d.rotateZ(0.1); d.scale.setScalar(rad === 0 ? 0.3 : 0.36 + R() * 0.04); d.updateMatrix(); slices.setMatrixAt(k, d.matrix);
    col.setRGB(1, 0.7 + R() * 0.1, 0.38 + R() * 0.12); slices.setColorAt(k, col); k++;
  }
  sk.add(slices);
  // honey glaze drips (glossy flat blobs)
  const glaze = new MeshPhysicalMaterial({ color: 0xc27a1c, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.28, depthWrite: false });
  A.M.glaze = glaze;
  for (let i = 0; i < 5; i++) { const b = new Mesh(new CircleGeometry(0.035 + R() * 0.03, 12), glaze); b.rotation.x = -Math.PI / 2; const a = R() * 6.28, rr = R() * 0.7; b.position.set(Math.cos(a) * rr, 0.395 - rr * 0.07, Math.sin(a) * rr); sk.add(b); }
  // ice-cream quenelle
  const qg = new SphereGeometry(0.5, A.seg(26), A.seg(18)).scale(1.35, 0.6, 0.66);
  { const p = qg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + (Math.sin(x * 12) * 0.012) - Math.abs(z) * 0.1 * (z > 0 ? 1 : 0.3)); p.setZ(i, z * (1 - 0.2 * Math.abs(x))); } qg.computeVertexNormals(); }
  const q = new Mesh(qg, M.iceCream); q.scale.set(0.4, 0.4, 0.4); q.position.set(0.22, 0.37, 0.3); q.rotation.set(0.0, -0.15, 0.08); sk.add(q);
  // thyme leaves
  const tl = new SphereGeometry(0.025, 5, 4).scale(1, 0.2, 0.6), th = new InstancedMesh(tl, M.herb, 12);
  for (let i = 0; i < 12; i++) { d.position.set(0.28 + (R() - 0.5) * 0.3, 0.46 + R() * 0.1, 0.1 + (R() - 0.5) * 0.3); d.rotation.set(R(), R() * 6, R()); d.scale.setScalar(0.9 + R()); d.updateMatrix(); th.setMatrixAt(i, d.matrix); }
  sk.add(th);
  sk.position.set(-0.05, 0.1, 0); sk.rotation.y = -0.65;
  g.add(contact(A, 3.6)); shadowOn(spin); g.userData.spin = spin; g.userData.focusY = 0.3;
  return g;
}

export function buildDishes(A) { return [ribeye(A), scallops(A), tart(A)]; }
