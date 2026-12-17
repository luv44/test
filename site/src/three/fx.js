// OWNER: 3D & Animation. GPU-driven billboards (embers, bokeh/glow), flame cards, floating ingredients.
import {
  InstancedBufferGeometry, InstancedBufferAttribute, PlaneGeometry, ShaderMaterial, Mesh, AdditiveBlending, Vector3, Vector4, Color,
  InstancedMesh, Object3D, Matrix4, Quaternion, Euler, CylinderGeometry, IcosahedronGeometry, SphereGeometry, BoxGeometry, TorusGeometry,
  MeshStandardMaterial, DoubleSide, CircleGeometry, DynamicDrawUsage, Group,
} from 'three';
import { rng } from './textures.js';

const BILL_VERT = /* glsl */`
attribute vec3 aPos; attribute vec4 aSeed; attribute float aSize; attribute vec4 aCol;
uniform float uTime; uniform float uAvoid; uniform float uAmt; uniform float uAmt2; uniform vec3 uCenter; uniform vec3 uBox; uniform float uMode; uniform float uPx;
varying vec4 vCol; varying vec2 vUv;
void main(){
  vec3 p = aPos; float size = aSize; float a = aCol.a; vec3 col = aCol.rgb;
  float fl = 1.0;
  if (uMode < 0.5) { // embers
    float life = fract(uTime * (0.045 + aSeed.z * 0.07) + aSeed.w);
    p = uCenter + (aSeed.xyy - 0.5) * vec3(uBox.x, 0.0, 0.0);
    p.z = uCenter.z + (aSeed.y - 0.5) * uBox.z;
    p.y = uCenter.y + life * uBox.y;
    p.x += sin(uTime * (0.5 + aSeed.z) + aSeed.w * 40.0) * 0.35 * life + life * life * 0.4;
    p.z += cos(uTime * (0.4 + aSeed.x) + aSeed.w * 25.0) * 0.3 * life;
    a *= smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.55, 1.0, life));
    fl = 0.65 + 0.35 * sin(uTime * (6.0 + aSeed.x * 9.0) + aSeed.w * 50.0);
    col = mix(vec3(1.0, 0.78, 0.4), vec3(0.62, 0.2, 0.06), smoothstep(0.0, 0.9, life));
    size *= (1.0 - 0.6 * life);
  } else { // glow / bokeh
    p += vec3(sin(uTime * 0.12 + aSeed.w * 30.0), cos(uTime * 0.1 + aSeed.w * 17.0), 0.0) * aSeed.z * 0.35;
    fl = 0.86 + 0.14 * sin(uTime * (1.5 + aSeed.x * 3.0) + aSeed.w * 60.0) * sin(uTime * 0.7 + aSeed.y * 9.0);
  }
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
  float nx = gl_Position.x / max(0.001, gl_Position.w);
  a *= 1.0 - uAmt * smoothstep(0.25, -0.25, nx * -uAvoid);
  float ny = gl_Position.y / max(0.001, gl_Position.w);
  a *= 1.0 - uAmt2 * smoothstep(0.05, -0.25, nx) * smoothstep(0.15, 0.4, ny);
  vCol = vec4(col, a * fl); vUv = position.xy + 0.5;
}`;
const BILL_FRAG = /* glsl */`
varying vec4 vCol; varying vec2 vUv; uniform float uSoft;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float k = uSoft > 0.5 ? pow(clamp(1.0 - d, 0.0, 1.0), 1.6) : smoothstep(1.0, 0.25, d);
  gl_FragColor = vec4(vCol.rgb * k * vCol.a, 1.0) ; gl_FragColor.a = 1.0;
  if (k <= 0.002) discard;
}`;

export class Billboards extends Mesh {
  /** mode 'ember' | 'glow'. items for glow: [{pos:[x,y,z], size, color:[r,g,b], alpha, seed}] */
  constructor({ count = 100, mode = 'ember', center = [0, 0, 0], box = [6, 6, 6], size = [0.03, 0.07], soft = false, seed = 7, items = null }) {
    const g = new InstancedBufferGeometry();
    const q = new PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    const n = items ? items.length : count, r = rng(seed);
    const aPos = new Float32Array(n * 3), aSeed = new Float32Array(n * 4), aSize = new Float32Array(n), aCol = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const it = items ? items[i] : null;
      if (it) { aPos.set(it.pos, i * 3); aSize[i] = it.size; aCol.set([...it.color, it.alpha ?? 1], i * 4); }
      else { aSize[i] = size[0] + r() * (size[1] - size[0]); aCol.set([1, 1, 1, 0.5 + r() * 0.5], i * 4); }
      aSeed.set([r(), r(), r(), r()], i * 4);
    }
    g.setAttribute('aPos', new InstancedBufferAttribute(aPos, 3));
    g.setAttribute('aSeed', new InstancedBufferAttribute(aSeed, 4));
    g.setAttribute('aSize', new InstancedBufferAttribute(aSize, 1));
    g.setAttribute('aCol', new InstancedBufferAttribute(aCol, 4));
    g.instanceCount = n;
    const mat = new ShaderMaterial({
      vertexShader: BILL_VERT, fragmentShader: BILL_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new Vector3(...center) }, uBox: { value: new Vector3(...box) },
        uMode: { value: mode === 'ember' ? 0 : 1 }, uAvoid: { value: -1 }, uAmt: { value: 0 }, uAmt2: { value: 0 }, uPx: { value: 1 }, uSoft: { value: soft ? 1 : 0 },
      },
    });
    super(g, mat);
    this.frustumCulled = false; this.renderOrder = 5;
    this.setTime = (t) => { mat.uniforms.uTime.value = t; };
    this.setAvoid = (side, amt, amt2 = 0) => { mat.uniforms.uAvoid.value = side; mat.uniforms.uAmt.value = amt; mat.uniforms.uAmt2.value = amt2; };
  }
}

// ---- Flame cards (procedural, additive) ----
const FLAME_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FLAME_FRAG = /* glsl */`
varying vec2 vUv; uniform float uTime; uniform float uSeed;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 uv = vUv; float t = uTime * 1.6 + uSeed;
  float x = (uv.x - 0.5) * 2.0;
  float warp = (n(vec2(uv.y * 3.0 - t * 1.4, uSeed)) - 0.5) * 0.6 * uv.y;
  x += warp;
  float width = mix(0.85, 0.05, pow(uv.y, 0.85));
  float body = smoothstep(width, width * 0.35, abs(x));
  float turb = n(vec2(x * 3.0 + uSeed, uv.y * 4.0 - t * 2.2));
  float flame = body * smoothstep(1.0, 0.1, uv.y + turb * 0.45 - 0.2);
  vec3 col = mix(vec3(1.0, 0.82, 0.45), vec3(0.85, 0.28, 0.05), smoothstep(0.0, 0.7, uv.y + turb * 0.2));
  col = mix(col, vec3(0.4, 0.07, 0.02), smoothstep(0.55, 1.0, uv.y));
  gl_FragColor = vec4(col * flame * 1.35, 1.0);
}`;

export function createFlame({ width = 0.5, height = 0.8, cards = 3, seed = 1 }) {
  const g = new Group(), geo = new PlaneGeometry(width, height, 1, 1); geo.translate(0, height / 2, 0);
  const mats = [];
  for (let i = 0; i < cards; i++) {
    const m = new ShaderMaterial({
      vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed * 3.7 + i * 5.1 } },
    });
    const mesh = new Mesh(geo, m); mesh.rotation.y = (i / cards) * Math.PI + 0.3; mesh.renderOrder = 6; mesh.frustumCulled = false;
    mesh.scale.set(1 - i * 0.12, 1 - i * 0.18, 1); g.add(mesh); mats.push(m);
  }
  g.userData.setTime = (t) => { for (const m of mats) m.uniforms.uTime.value = t; };
  g.userData.dispose = () => { geo.dispose(); mats.forEach((m) => m.dispose()); };
  return g;
}

// ---- Floating ingredients (instanced) ----
export const FLOAT_TYPES = ['needle', 'pepper', 'salt', 'thyme', 'citrus', 'garlic', 'apple'];
const WEIGHTS = [
  [1, 1, 0.8, 0.3, 0, 0.8, 0], // ribeye
  [0, 0.3, 0.8, 0.9, 1, 0.3, 0], // scallops
  [0.2, 0, 0.5, 0.5, 0.2, 0, 1], // tart
];
const SHARE = [0.22, 0.14, 0.16, 0.16, 0.1, 0.08, 0.14];

export class Floaters {
  constructor(count, seg = 1) {
    this.group = new Group(); this.items = []; this.weight = new Float32Array(FLOAT_TYPES.length).fill(0);
    this.target = WEIGHTS[0]; this.focus = 5; this.camPos = new Vector3(0, 0, 5);
    const geos = {
      needle: new CylinderGeometry(0.005, 0.002, 0.1, 3, 1).rotateZ(Math.PI / 2),
      pepper: new IcosahedronGeometry(0.02, seg > 0.6 ? 1 : 0),
      salt: new BoxGeometry(0.024, 0.008, 0.02),
      thyme: new CircleGeometry(0.022, 5),
      citrus: new TorusGeometry(0.035, 0.005, 4, Math.max(6, Math.round(10 * seg)), Math.PI * 1.35),
      garlic: new SphereGeometry(0.017, Math.max(6, Math.round(10 * seg)), Math.max(4, Math.round(7 * seg))).scale(1, 1.35, 0.8),
      apple: new SphereGeometry(0.03, 8, 5).scale(1, 0.25, 0.6),
    };
    const col = { needle: 0x4d6a2c, pepper: 0x1a1613, salt: 0xd9d0bf, thyme: 0x6f8a3c, citrus: 0xe3a22c, garlic: 0xe6d6a8, apple: 0xe4b46a };
    const rough = { needle: 0.6, pepper: 0.5, salt: 0.3, thyme: 0.7, citrus: 0.4, garlic: 0.6, apple: 0.45 };
    this.meshes = []; this.counts = [];
    const r = rng(99); this.dummy = new Object3D(); this.c = new Color();
    FLOAT_TYPES.forEach((type, ti) => {
      const n = Math.max(4, Math.round(count * SHARE[ti]));
      const mat = new MeshStandardMaterial({ color: col[type], roughness: rough[type], metalness: 0, side: DoubleSide });
      const m = new InstancedMesh(geos[type], mat, n); m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false; m.userData.type = ti;
      m.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceColor.setUsage(DynamicDrawUsage);
      this.group.add(m); this.meshes.push(m); this.counts.push(n);
      for (let i = 0; i < n; i++) {
        this.items.push({
          ti, i, rad: 1.3 + r() * 3.2, ang: r() * 6.283, y: 0.1 + r() * 2.2, spd: (0.04 + r() * 0.08) * (r() < 0.5 ? -1 : 1),
          ph: r() * 100, sc: 0.8 + r() * 1.1, rx: r() * 6.28, ry: r() * 6.28, rs: 0.2 + r() * 0.9, bob: 0.1 + r() * 0.25,
        });
      }
    });
    this.geos = geos;
    this.visibleFrac = 1;
  }
  setDish(i) { this.target = WEIGHTS[i] || WEIGHTS[0]; }
  setDishImmediate(i) { this.setDish(i); this.weight.set(this.target); }
  /** centre = dish position; t seconds; dt seconds */
  update(t, dt, cx, cy, cz, animate = true, vp = null, side = 0, amt = 0, amt2 = 0) {
    const { dummy, c } = this, w = this.weight, tg = this.target;
    const k = 1 - Math.exp(-dt * 2.2);
    for (let i = 0; i < w.length; i++) w[i] += (tg[i] - w[i]) * (animate ? k : 1);
    const cp = this.camPos, focus = this.focus;
    const vis = this.visibleFrac;
    for (let n = 0; n < this.items.length; n++) {
      const it = this.items[n], m = this.meshes[it.ti];
      const wgt = (it.i / this.counts[it.ti]) < vis ? w[it.ti] : 0;
      const a = it.ang + t * it.spd;
      const rad = it.rad + Math.sin(t * 0.17 + it.ph) * 0.18;
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad * 0.8 - 0.3;
      const y = cy + it.y + Math.sin(t * 0.35 * (0.5 + it.bob) + it.ph) * it.bob;
      // depth of field: dist to camera vs focus distance
      const dx = x - cp.x, dy = y - cp.y, dz = z - cp.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const f = Math.min(1, Math.abs(d - focus) / 4.2);
      const near = d < focus ? 1 + f * 0.7 : 1 + f * 0.25;
      let av = 1;
      if (vp && (amt > 0 || amt2 > 0)) { const e = vp.elements, cw = e[3] * x + e[7] * y + e[11] * z + e[15]; if (cw > 0.01) { const nx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / cw; av = 1 - amt * Math.min(1, Math.max(0, (0.3 - nx * -side) / 0.6)); if (amt2 > 0) { const ny = (e[1] * x + e[5] * y + e[9] * z + e[13]) / cw; av *= 1 - amt2 * Math.min(1, Math.max(0, (0.05 - nx) / 0.3)) * Math.min(1, Math.max(0, (ny - 0.15) / 0.25)); } } }
      const s = wgt * it.sc * near * 0.65 * av;
      dummy.position.set(x, y, z);
      dummy.rotation.set(it.rx + t * it.rs * 0.6, it.ry + t * it.rs * 0.4, it.rx * 0.5 + t * it.rs * 0.3);
      dummy.scale.setScalar(s < 0.02 ? 0.0001 : s);
      dummy.updateMatrix();
      m.setMatrixAt(it.i, dummy.matrix);
      const dim = 1 - 0.8 * f; m.instanceColor.setXYZ(it.i, dim, dim, dim);
    }
    for (const m of this.meshes) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  dispose() { for (const g of Object.values(this.geos)) g.dispose(); for (const m of this.meshes) { m.material.dispose(); m.dispose(); } }
}
