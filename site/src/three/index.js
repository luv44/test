// OWNER: 3D & Animation. Cinematic WebGL experience for Halden & Rye.
// One persistent scene, one canvas, camera flies between scroll "stages". Render loop is driven ONLY by update(t).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, FogExp2, HemisphereLight, SpotLight, DirectionalLight, PointLight, Group, Mesh,
  Vector3, Matrix4, ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap, PMREMGenerator, WebGLCubeRenderTarget, CubeCamera, HalfFloatType,
  MathUtils, CircleGeometry, ExtrudeGeometry, Shape, Path, MeshStandardMaterial, MeshLambertMaterial, CylinderGeometry, SphereGeometry, PlaneGeometry,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TIERS, SOFT, isSoftwareGL, detectTier, AdaptiveQuality } from './quality.js';
import { buildAssets, buildDishes, buildTable } from './dishes.js';
import { buildRoom } from './room.js';
import { Billboards, Floaters, createFlame } from './fx.js';
import { rng, tick } from './textures.js';

export { detectTier as getTier };

const INK = 0x0c0a08;
const ROOM_OFF = new Vector3(300, 0, 0);
const sstep = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Hero-set camera poses: target, direction (from target to camera), distance, fov, screen shift (world units, wide screens)
const POSES = [
  { t: [0, 0.3, 0], d: [0.06, 0.34, 1], dist: 5.1, fov: 31, shift: 1.0, lift: -1.35, half: 2.05, fit: 1 }, // 0 hero
  { t: [0, 0.3, 0], d: [0.42, 0.62, 1], dist: 4.4, fov: 31, shift: 1.0, lift: -1.35, half: 2.05, fit: 1 }, // 1 hero end (push in)
  { t: [0.4, 1.7, -14], d: [0, 0.02, 1], dist: 9.5, fov: 40, shift: 1.2, lift: 0 }, // 2 story (hearth glow)
  { t: [0, 0.3, 0], d: [0, 0.56, 1], dist: 5.6, fov: 30, shift: -1.1, lift: -0.45 }, // 3 dishes
];

export async function createExperience({ canvas, reducedMotion = false, onProgress = () => {}, capture = false } = {}) {
  const progress = (v) => { try { onProgress(Math.min(1, Math.max(0, v))); } catch (e) { /* ignore */ } };
  const params = new URLSearchParams(location.search);
  const debug = params.has('debug');
  const baseTier = detectTier();
  let gl0 = null;
  try { gl0 = canvas.getContext('webgl2', { antialias: TIERS[baseTier].antialias, alpha: false, powerPreference: baseTier === 'low' ? 'default' : 'high-performance', preserveDrawingBuffer: capture }); } catch (e) { gl0 = null; }
  if (!gl0) throw new Error('WEBGL_UNAVAILABLE');
  const soft = !capture && isSoftwareGL(gl0);
  const tierName = soft ? 'low' : baseTier;
  const Q = soft ? SOFT : TIERS[tierName];

  if (soft && !params.has('eager')) {
    // Software-rendered WebGL (VM / blocklisted GPU): building and shading the scene saturates the main thread.
    // Let the page become interactive first; build on the first real user input (or after 15 s idle).
    progress(1);
    await new Promise((res) => {
      // Only genuine (trusted) user input counts; synthetic/programmatic events and bare scroll events do not.
      const evs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
      const done = () => { evs.forEach((e) => removeEventListener(e, onIn, true)); clearTimeout(tm); res(); };
      const onIn = (ev) => { if (ev.isTrusted) done(); };
      const tm = setTimeout(done, 15000); evs.forEach((e) => addEventListener(e, onIn, { passive: true, capture: true }));
    });
    await new Promise((r) => setTimeout(r, 50));
  }
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, context: gl0, antialias: Q.antialias, alpha: false, powerPreference: tierName === 'low' ? 'default' : 'high-performance', preserveDrawingBuffer: capture, failIfMajorPerformanceCaveat: false });
    if (!renderer.getContext()) throw new Error('no ctx');
  } catch (e) { throw new Error('WEBGL_UNAVAILABLE'); }
  progress(0.03);

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(INK, 1);
  renderer.shadowMap.enabled = Q.shadows;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.background = new Color(INK);
  scene.fog = new FogExp2(INK, 0.03);
  const camera = new PerspectiveCamera(31, 1.6, 0.05, 160);

  // ---- lights ----
  const hemi = new HemisphereLight(0xffe0bd, 0x120b06, 0.35);
  const key = new SpotLight(0xffd2a0, 300, 0, 0.42, 0.85, 2);
  key.position.set(-3.6, 6.4, 4.4); key.target.position.set(0, 0, 0);
  if (Q.shadows) { key.castShadow = true; key.shadow.mapSize.set(Q.shadowMap, Q.shadowMap); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; key.shadow.camera.near = 3; key.shadow.camera.far = 14; }
  const rim = new DirectionalLight(0x9fb7d8, 0.9); rim.position.set(4.5, 3.2, -4.5);
  const hearthLight = new PointLight(0xff8a3d, 10, 0, 2);
  scene.add(hemi, key, key.target, rim, hearthLight);

  // ---- environment (PMREM from RoomEnvironment, low intensity) ----
  const pmrem = new PMREMGenerator(renderer);
  let envRT = null;
  const buildEnv = () => { if (envRT) envRT.dispose(); const re = new RoomEnvironment(); envRT = pmrem.fromScene(re, 0.04); scene.environment = envRT.texture; scene.environmentIntensity = 0.3; re.dispose?.(); };
  buildEnv();
  progress(0.08);

  // ---- assets ----
  const A = await buildAssets(Q, renderer);
  progress(0.3); await tick();

  // ---- hero set ----
  const hero = new Group(); scene.add(hero);
  const table = buildTable(A); hero.add(table);
  const dishes = buildDishes(A); dishes.forEach((d) => { hero.add(d); d.visible = false; });
  progress(0.5); await tick();

  const floaters = new Floaters(Q.floaters, Q.seg); hero.add(floaters.group);
  // bokeh / soft light cards: big dim additive billboards deep in the scene
  const R = rng(41), bk = [];
  for (let i = 0; i < Q.bokeh; i++) bk.push({ pos: [(R() - 0.5) * 18, 0.5 + R() * 5, -5 - R() * 9], size: 1.3 + R() * 2.4, color: R() < 0.8 ? [1, 0.55 + R() * 0.2, 0.22] : [0.75, 0.82, 1], alpha: 0.05 + R() * 0.07 });
  // distant hearth glow for the story stage
  const bokeh = new Billboards({ mode: 'glow', items: bk, soft: true, seed: 5 }); hero.add(bokeh);
  const hearthGlow = new Billboards({ mode: 'glow', soft: true, seed: 6, items: [{ pos: [0.4, 1.6, -17.5], size: 12, color: [1, 0.45, 0.14], alpha: 0.42 }, { pos: [0.4, 1.5, -17], size: 5, color: [1, 0.68, 0.32], alpha: 0.55 }] }); hero.add(hearthGlow);
  const embers = new Billboards({ count: Q.embers, mode: 'ember', center: [0, 0.2, -6], box: [9, 7, 28], size: [0.018, 0.05], seed: 17 }); hero.add(embers);
  // distant hearth arch + flames (silhouette lit by its own fire)
  const far = new Group(); far.position.set(0.4, 0, -18); hero.add(far);
  {
    const s = new Shape(); s.moveTo(-16, 0); s.lineTo(16, 0); s.lineTo(16, 14); s.lineTo(-16, 14); s.closePath();
    const h = new Path(); h.moveTo(-2.4, 0); h.lineTo(2.4, 0); h.lineTo(2.4, 3.2); h.absarc(0, 3.2, 2.4, 0, Math.PI, false); h.lineTo(-2.4, 0); s.holes.push(h);
    const arch = new Mesh(new ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: Math.round(28 * Q.seg) }), new MeshStandardMaterial({ map: A.T.crust, color: 0x1a110c, roughness: 1 }));
    arch.position.z = -0.6; far.add(arch);
    const fl = createFlame({ width: 2.8, height: 3.6, cards: 3, seed: 3 }); fl.position.set(0, 0.2, -0.2); far.add(fl);
    const fl2 = createFlame({ width: 1.8, height: 2.4, cards: 2, seed: 8 }); fl2.position.set(-1.1, 0.2, 0.1); far.add(fl2);
    far.userData.flames = [fl, fl2];
  }
  progress(0.62); await tick();

  // ---- room (built lazily after the first frame so start-up stays short) ----
  let room = null, roomBuilding = false; let roomDone; const roomReady = new Promise((r) => { roomDone = r; });

  // optional baked low-res cube env so the polished floor mirrors the lit room
  let cubeRT = null, floorEnv = null;
  const bakeFloorEnv = () => {
    if (!Q.cubeEnv) return;
    try {
      cubeRT?.dispose(); floorEnv?.dispose();
      cubeRT = new WebGLCubeRenderTarget(Q.cubeEnv, { type: HalfFloatType });
      const cc = new CubeCamera(0.1, 40, cubeRT); cc.position.copy(ROOM_OFF).add(new Vector3(0, 1.6, 0.5));
      hero.visible = false; room.group.visible = true; setLights('room'); room.floor.visible = false; scene.fog.density = 0.028;
      cc.update(renderer, scene); room.floor.visible = true;
      floorEnv = pmrem.fromCubemap(cubeRT.texture); room.M.floor.envMap = floorEnv.texture; room.M.floor.envMapIntensity = 1.4; room.M.floor.needsUpdate = true;
    } catch (e) { if (debug) console.warn('floor env bake failed', e); }
  };

  // software renderer: swap PBR materials for Lambert (far cheaper to compile/shade on the CPU); real GPUs keep PBR
  const lcache = new Map();
  const lambertize = (root) => root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material; if (!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return;
    let l = lcache.get(m);
    if (!l) { l = new MeshLambertMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors, depthWrite: m.depthWrite }); lcache.set(m, l); }
    o.material = l;
  });
  if (soft) lambertize(hero);

  // ---- state ----
  let stage = 'hero'; // 'hero' | 'room'
  function setLights(mode) {
    if (mode === 'room') {
      key.intensity = 0; rim.intensity = 0; hemi.intensity = 0.42; scene.environmentIntensity = 0.16;
      hearthLight.color.set(0xff8a3d); if (room) hearthLight.position.copy(room.hearthLight).add(ROOM_OFF);
      room?.spots.forEach((s) => { s.intensity = 26; });
      scene.fog.density = 0.028;
    } else {
      key.intensity = 300; rim.intensity = 0.9; hemi.intensity = 0.35; scene.environmentIntensity = 0.2;
      room?.spots.forEach((s) => { s.intensity = 0; });
    }
  }
  function setSet(mode) {
    stage = mode;
    hero.visible = mode === 'hero'; if (room) room.group.visible = mode === 'room'; setLights(mode);
  }
  async function buildRoomNow() {
    if (room || roomBuilding || disposed) return; roomBuilding = true;
    const r = await buildRoom(A, renderer);
    if (disposed) { r.dispose(); return; }
    if (soft) lambertize(r.group);
    r.group.position.copy(ROOM_OFF); r.group.visible = false; scene.add(r.group); room = r;
    { const kk = r.group.children.filter((o) => !o.isLight && o.type !== 'Object3D'), hv = hero.visible; hero.visible = false; r.group.visible = true; setLights('room');
      for (const k of kk) { kk.forEach((o) => { o.visible = o === k; }); try { renderer.compile(scene, camera); } catch (e) { /* ignore */ } await tick(); }
      kk.forEach((o) => { o.visible = true; }); r.group.visible = false; hero.visible = hv; setLights(stage); }
    await tick();
    if (Q.cubeEnv) { const keep = stage; bakeFloorEnv(); setSet(keep); }
    dirty = true; roomDone();
  }
  const afterFirstFrame = () => { const go = () => buildRoomNow().catch((e) => { if (debug) console.warn('room build failed', e); }); if (capture) return buildRoomNow(); (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 400)); };
  progress(0.9);

  // dish state
  // the scene may be built late (software mode): start on the dish currently selected in the page's tabs
  const initDish = (() => { const t = !capture && document.querySelector('[data-dish-tab][aria-selected="true"]'); const n = t ? parseInt(t.dataset.dishTab, 10) : 0; return Number.isFinite(n) ? MathUtils.clamp(n, 0, dishes.length - 1) : 0; })();
  const dstate = dishes.map((d, i) => ({ p: i === initDish ? 1 : 0, target: i === initDish ? 1 : 0, rot: i === 0 ? 0.55 : 0.3 + i, vel: 0 }));
  let activeDish = initDish, displayDish = initDish, transT = 1, transDir = 1;
  const dishCbs = new Set();
  const floorCbs = [];
  dishes[initDish].visible = true;
  floaters.setDishImmediate(initDish);

  // camera/scroll state
  const sections = {}; let measuredAt = -1e9; const heroBand = { top: 70, bot: 300, dom: false };
  const measure = (now) => {
    measuredAt = now;
    const y = window.scrollY;
    for (const k of ['hero', 'story', 'dishes', 'interior']) {
      const el = document.querySelector(`[data-stage="${k}"]`);
      if (el) { const r = el.getBoundingClientRect(); sections[k] = { top: r.top + y, h: r.height }; } else delete sections[k];
    }
    const hd = document.querySelector('.site-header'), eb = document.querySelector('.hero .eyebrow');
    if (hd && eb) { const hb = hd.getBoundingClientRect().bottom, et = eb.getBoundingClientRect().top + y; heroBand.top = Math.max(0, hb) + 6; heroBand.bot = et - 8; const ti = document.querySelector('.hero__title'); if (ti && heroBand.bot - heroBand.top < 0.3 * innerHeight) heroBand.bot = ti.getBoundingClientRect().top + y - 6; heroBand.dom = true; } else heroBand.dom = false;
  };
  const camPos = new Vector3(), camTgt = new Vector3(), desPos = new Vector3(), desTgt = new Vector3();
  const tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3(), right = new Vector3(), fwd = new Vector3(), upV = new Vector3(0, 1, 0);
  const dirA = new Vector3(), dirB = new Vector3();
  let camFov = 31, uSmooth = 0, snap = true;
  let ptrX = 0, ptrY = 0, ptrTX = 0, ptrTY = 0;
  let paused = false, lost = false, disposed = false, dirty = true, last = -1, rendered = false, frame = 0;
  let animT = 0, lastKey = '', lastRenderMs = -1e9, lastSY = -1;
  let size = { w: 1, h: 1 };
  let dpr = Math.min(window.devicePixelRatio || 1, Q.dprCap);
  const adaptive = new AdaptiveQuality(90); let adaptOn = !capture && !params.has('noadapt'); let degraded = 0;
  const fpsAvg = { v: 60 };

  const poseAt = (g, aspect, out) => {
    g = MathUtils.clamp(g, 0, POSES.length - 1); const i = Math.min(POSES.length - 2, Math.floor(g)), f = smoother(MathUtils.clamp(g - i, 0, 1));
    const a = POSES[i], b = POSES[Math.min(POSES.length - 1, i + 1)];
    dirA.set(...a.d).normalize(); dirB.set(...b.d).normalize();
    out.t.set(a.t[0], a.t[1], a.t[2]).lerp(tmpC.set(...b.t), f); out.dir.copy(dirA).lerp(dirB, f).normalize();
    out.dist = MathUtils.lerp(a.dist, b.dist, f); out.fov = MathUtils.lerp(a.fov, b.fov, f); out.shift = MathUtils.lerp(a.shift, b.shift, f); out.lift = MathUtils.lerp(a.lift ?? 0, b.lift ?? 0, f); out.half = MathUtils.lerp(a.half ?? 1.55, b.half ?? 1.55, f); out.fit = MathUtils.lerp(a.fit ?? 0, b.fit ?? 0, f);
  };
  let composedFov = 31; const vpM = new Matrix4();
  const P = { t: new Vector3(), dir: new Vector3(), dist: 5, fov: 30, shift: 0, lift: 0.75, half: 1.55, fit: 0 };
  // analytic plate fit: choose camera distance + vertical lift so the plate's projected bounds fill the band between header and headline
  const fitCam = new PerspectiveCamera(30, 1, 0.1, 100), fitPts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; fitPts.push(new Vector3(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2), new Vector3(Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8)); }
  const fitV = new Vector3(), fitOut = { dist: 5, lift: 0 };
  function fitPlate(p, fov, dir, aspect, dist0) {
    const h = size.h, topPx = heroBand.dom ? heroBand.top : 0.09 * h, botPx = heroBand.dom ? heroBand.bot : 0.45 * h;
    const bh = Math.max(0.2 * h, botPx - topPx), top = topPx, bot = topPx + bh;
    const yT = 1 - 2 * top / h, yB = 1 - 2 * bot / h, cN = (yT + yB) / 2, bandH = yT - yB;
    fitCam.fov = fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
    const tanH = Math.tan(MathUtils.degToRad(fov) / 2); let dist = dist0, L = 0;
    for (let it = 0; it < 7; it++) {
      fitCam.position.copy(p.t).addScaledVector(dir, dist); fitCam.position.y += L;
      fitV.copy(p.t); fitV.y += L; fitCam.lookAt(fitV); fitCam.updateMatrixWorld(true);
      let mn = 9, mx = -9, wx = 0;
      for (const q of fitPts) { fitV.copy(q).project(fitCam); mn = Math.min(mn, fitV.y); mx = Math.max(mx, fitV.y); wx = Math.max(wx, Math.abs(fitV.x)); }
      const ext = mx - mn, dH = dist * ext / bandH, dW = dist * wx / 0.96;
      dist = Math.max(dist * 0.5 + 0.5 * Math.max(dH, dW), 2.5);
      L += ((mx + mn) / 2 - cN) * dist * tanH;
    }
    fitOut.dist = dist; fitOut.lift = L; if (debug) window.__fit = { top, bot, yT, yB, dist, L, h, dom: heroBand.dom, fov, aspect }; return fitOut;
  }
  /** compose camera pos/target from a pose; handles aspect (wide shifts subject right, portrait pulls back & lowers subject) */
  const compose = (p, aspect, pos, tgt, extraYaw = 0, extraDist = 0) => {
    const portrait = MathUtils.clamp((1.1 - aspect) / 0.5, 0, 1);
    const fovEff = MathUtils.lerp(p.fov, 52, portrait * (p.dist < 8 ? 1 : 0.5)); composedFov = fovEff;
    const tanH = Math.tan(MathUtils.degToRad(fovEff) / 2);
    let dist = p.dist + extraDist;
    const shortK = MathUtils.clamp((760 - size.h) / 200, 0, 1);
    const needHalfW = (p.half ?? 1.55) * (1 + 0.85 * shortK * portrait); // keep the plate inside the frame on narrow screens (wider FOV instead of retreating)
    dist = Math.max(dist, needHalfW / (Math.max(0.3, aspect) * tanH) * (p.dist < 8 ? 1 : 0.6));
    const wide = MathUtils.clamp((aspect - 0.9) / 0.9, 0, 1);
    tmpA.copy(p.dir); if (extraYaw) tmpA.applyAxisAngle(upV, extraYaw);
    tgt.copy(p.t); pos.copy(tgt).addScaledVector(tmpA, dist);
    fwd.copy(tgt).sub(pos).normalize(); right.crossVectors(fwd, upV).normalize();
    const sh = p.shift * wide * (dist / p.dist) ;
    tgt.addScaledVector(right, -sh); pos.addScaledVector(right, -sh);
    // portrait: lift target so subject sits in the lower half under the headline
    const lift = portrait * (p.lift ?? 0.75) * (dist / p.dist) * (1 + 0.65 * shortK);
    const fitW = (p.fit || 0) * MathUtils.clamp((1.05 - aspect) / 0.1, 0, 1);
    if (fitW > 0.001) { // portrait / short screens: fit the plate exactly between the header and the headline block
      const f = fitPlate(p, fovEff, tmpA, aspect, dist); dist = MathUtils.lerp(dist, f.dist, fitW);
      pos.copy(p.t).addScaledVector(tmpA, dist); const l2 = MathUtils.lerp(lift, f.lift, fitW);
      tgt.copy(p.t); tgt.y += l2; pos.y += MathUtils.lerp(lift * 0.6, f.lift, fitW);
      return dist;
    }
    tgt.y += lift; pos.y += lift * 0.6;
    return dist;
  };

  function measureAll() { measure(performance.now()); }

  function visibleSets(y, vh) {
    const v = {}; let any = false;
    for (const k in sections) { const s = sections[k]; v[k] = s.top - y < vh && s.top + s.h - y > 0; any = any || v[k]; }
    v.any = any; return v;
  }

  function computeG(y, vh) {
    const S = sections; if (!S.hero && !S.story && !S.dishes) return 0;
    const keys = [];
    if (S.hero) keys.push([S.hero.top, 0]);
    if (S.story) { keys.push([S.story.top - 0.35 * vh, 1]); keys.push([S.story.top + S.story.h * 0.5 - vh * 0.5, 2]); }
    if (S.dishes) keys.push([S.dishes.top - 0.05 * vh, 3]);
    if (keys.length === 1) return keys[0][1];
    if (y <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (y <= keys[i][0]) { const [y0, g0] = keys[i - 1], [y1, g1] = keys[i]; return g0 + (g1 - g0) * MathUtils.clamp((y - y0) / Math.max(1, y1 - y0), 0, 1); }
    }
    return keys[keys.length - 1][1];
  }

  function applyDishTransforms(dt, anim) {
    const k = anim ? 1 - Math.exp(-dt * 4.2) : 1;
    for (let i = 0; i < dishes.length; i++) {
      const s = dstate[i], d = dishes[i];
      s.target = i === displayDish ? 1 : 0;
      s.p += (s.target - s.p) * k;
      if (Math.abs(s.target - s.p) < 0.002) s.p = s.target;
      const sh = s.target ? sstep(0.3, 1, s.p) : s.p;
      d.visible = sh > 0.004;
      if (!d.visible) continue;
      const yOff = s.target ? -0.55 * (1 - sh) : 0.85 * (1 - sh);
      d.position.y = yOff + (reducedMotion ? 0 : Math.sin(animT * 0.9 + i) * 0.012);
      d.scale.setScalar(0.4 + 0.6 * sh);
      d.userData.spin.rotation.y = s.rot + (s.target ? -1 : 1) * (1 - sh) * 1.4 * transDir;
    }
  }

  // ---- pointer / touch drag ----
  const drag = { t: 0, on: false, id: -1, x: 0, y: 0, sx: 0, sy: 0, decided: false, touch: false };
  const eligible = (e) => {
    if (stage !== 'hero' || !hero.visible || !renderedStageVisible.heroOrDishes) return false;
    if (e.target && e.target.closest && e.target.closest('a,button,input,select,textarea,label,[role="tab"],dialog,summary,.header-cta,.site-header')) return false;
    return innerWidth < 900 || e.clientX > innerWidth * 0.3;
  };
  const renderedStageVisible = { heroOrDishes: true };
  const onDown = (e) => { if (!eligible(e) || e.button > 0) return; drag.on = true; drag.id = e.pointerId; drag.x = drag.sx = e.clientX; drag.y = drag.sy = e.clientY; drag.decided = e.pointerType === 'mouse'; drag.touch = e.pointerType !== 'mouse'; drag.t = e.timeStamp; dstate[displayDish].vel = 0; };
  const onMove = (e) => {
    if (drag.on && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.decided) {
        const adx = Math.abs(e.clientX - drag.sx), ady = Math.abs(e.clientY - drag.sy);
        if (adx + ady < 8) return;
        if (ady > adx) { drag.on = false; return; } // vertical-dominant: let the page scroll
        drag.decided = true;
      }
      drag.x = e.clientX; drag.y = e.clientY;
      const s = dstate[displayDish]; const dr = dx * (drag.touch ? 0.013 : 0.01); s.rot += dr; const dtv = Math.max(0.008, (e.timeStamp - drag.t) / 1000); s.vel = MathUtils.clamp(dr / dtv, -5, 5) * 0.6; drag.t = e.timeStamp; dirty = true;
    }
    ptrTX = (e.clientX / innerWidth) * 2 - 1; ptrTY = -((e.clientY / innerHeight) * 2 - 1);
  };
  const onUp = (e) => { if (e.pointerId === drag.id) { drag.on = false; drag.id = -1; } };
  addEventListener('pointerdown', onDown, { passive: true });
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerup', onUp, { passive: true });
  addEventListener('pointercancel', onUp, { passive: true });

  // ---- context loss ----
  const onLost = (e) => { e.preventDefault(); lost = true; floorCbs.forEach((cb) => cb()); };
  const onRestored = () => { lost = false; try { buildEnv(); if (room) bakeFloorEnv(); setSet(stage); } catch (e) { /* ignore */ } dirty = true; snap = true; };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ---- resize ----
  const resize = () => {
    const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
    size.w = w; size.h = h;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; measureAll();
  };
  resize();

  // ---- main update ----
  function update(tMs) {
    if (disposed || paused || lost) { last = tMs / 1000; return; }
    if (soft && !capture && rendered) { // software renderer: render on demand (scroll/selection/drag), otherwise a slow ambient tick
      const sy = window.scrollY, moved = Math.abs(sy - lastSY) > 1; const need = moved || dirty;
      if (tMs - lastRenderMs < (need ? 120 : 2000)) return;
      lastSY = sy;
    }
    const now = tMs / 1000; let dt = last < 0 ? 1 / 60 : MathUtils.clamp(now - last, 0, 0.1); const rawMs = (now - last) * 1000; last = now;
    if (tMs - measuredAt > 700) measure(tMs);
    const y = window.scrollY, vh = innerHeight;
    const vis = visibleSets(y, vh);
    const hasStages = Object.keys(sections).length > 0;
    const showRoom = !!room && hasStages && vis.interior && !vis.dishes;
    if (hasStages && !vis.any) return; // opaque sections only: canvas paused
    const wantSet = showRoom ? 'room' : 'hero';
    if (wantSet !== stage) { setSet(wantSet); snap = true; dirty = true; }
    renderedStageVisible.heroOrDishes = !!(vis.hero || vis.story || vis.dishes || !hasStages);
    const aspect = size.w / size.h;
    const animate = !reducedMotion;
    if (animate) animT = now;

    // pointer smoothing
    const pk = 1 - Math.exp(-dt * 4); ptrX += (ptrTX - ptrX) * pk; ptrY += (ptrTY - ptrY) * pk;
    if (!animate) { ptrX = ptrY = 0; }

    let g = 0, camKey = '';
    if (stage === 'hero') {
      g = hasStages ? computeG(y, vh) : 0;
      if (!animate) { // static pose per section: nearest stage
        const cy = y + vh * 0.5, within = (s) => s && cy >= s.top && cy < s.top + s.h;
        const gi = within(sections.dishes) ? 3 : within(sections.story) ? 2 : within(sections.hero) ? 0 : vis.dishes ? 3 : vis.story ? 2 : 0;
        g = gi; }
      const wantDish = g < 1.2 ? 0 : activeDish;
      if (wantDish !== displayDish) { displayDish = wantDish; floaters.setDish(displayDish); if (!animate) floaters.setDishImmediate(displayDish); dirty = true; }
      camKey = `h${g}|${displayDish}`;
    } else {
      let u = sections.interior ? MathUtils.clamp((y - sections.interior.top) / Math.max(1, sections.interior.h - vh), 0, 1) : 0;
      if (!animate) u = u < 0.33 ? 0.06 : u < 0.66 ? 0.48 : 0.9;
      uSmooth = snap || !animate ? u : uSmooth + (u - uSmooth) * (1 - Math.exp(-dt * 5));
      camKey = `r${u}`;
    }
    if (!animate) { if (camKey + stage !== lastKey) { lastKey = camKey + stage; dirty = true; snap = true; } }

    // dish transition timeline
    if (transT < 1) { transT = Math.min(1, transT + dt / 1.25); }
    const pulse = animate ? Math.sin(Math.PI * transT) * (transT < 1 ? 1 : 0) : 0;

    // ----- camera targets -----
    const driftA = animate ? 1 : 0;
    if (stage === 'hero') {
      poseAt(g, aspect, P);
      const dp = g >= 2.5 && sections.dishes ? MathUtils.clamp((y - sections.dishes.top) / Math.max(1, sections.dishes.h - vh), 0, 1) : 0.5;
      const yaw = (g >= 2.5 ? (dp - 0.5) * 0.3 : 0) * (animate ? 1 : 0) + pulse * 0.32 * transDir;
      compose(P, aspect, desPos, desTgt, yaw, -pulse * 0.5);
      right.crossVectors(tmpA.copy(desTgt).sub(desPos).normalize(), upV).normalize();
      desPos.addScaledVector(right, ptrX * 0.28 * driftA).addScaledVector(upV, ptrY * 0.16 * driftA);
      desTgt.addScaledVector(right, ptrX * 0.1 * driftA);
      desPos.x += Math.sin(now * 0.31) * 0.025 * driftA; desPos.y += Math.sin(now * 0.43 + 1) * 0.02 * driftA; desTgt.y += Math.sin(now * 0.27 + 2) * 0.015 * driftA;
      camFov = composedFov;
    } else {
      room.camC.getPoint(uSmooth, desPos); room.tgtC.getPoint(uSmooth, desTgt);
      desPos.add(ROOM_OFF); desTgt.add(ROOM_OFF);
      right.crossVectors(tmpA.copy(desTgt).sub(desPos).normalize(), upV).normalize();
      desPos.addScaledVector(right, ptrX * 0.12 * driftA).addScaledVector(upV, ptrY * 0.06 * driftA);
      desPos.y += Math.sin(now * 0.5) * 0.012 * driftA; desPos.x += Math.sin(now * 0.37 + 1) * 0.01 * driftA;
      camFov = aspect < 1 ? 62 : 48;
    }
    if (snap || !animate) { camPos.copy(desPos); camTgt.copy(desTgt); camera.fov = camFov; snap = false; }
    else {
      const kk = 1 - Math.exp(-dt * 5.5);
      camPos.lerp(desPos, kk); camTgt.lerp(desTgt, kk * 1.1 > 1 ? 1 : kk * 1.1);
      camera.fov += (camFov - camera.fov) * kk;
    }
    camera.position.copy(camPos); camera.lookAt(camTgt); camera.updateProjectionMatrix();

    // ----- dishes, particles -----
    if (stage === 'hero') {
      const ds = dstate[displayDish];
      if (animate) {
        if (!drag.on) { ds.rot += ds.vel * dt; ds.vel *= Math.exp(-dt * 2.6); ds.rot += 0.1 * dt * (g >= 2.5 ? 1 : 0.7); }
        applyDishTransforms(dt, true);
      } else applyDishTransforms(dt, false);
      floaters.focus = camPos.distanceTo(tmpA.set(0, 0.3, 0)); floaters.camPos.copy(camPos);
      { camera.updateMatrixWorld(); vpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const wideF = MathUtils.clamp((aspect - 0.9) / 0.5, 0, 1), sd = g > 2.2 ? 1 : -1, am = 0.9 * wideF; floaters.update(animate ? now : 3, dt, 0, 0, 0, animate, vpM, sd, am, g > 2.2 ? 1 : 0); embers.setAvoid(sd, am * 0.85, g > 2.2 ? 1 : 0); }
      const tt = animate ? now : 3;
      embers.setTime(tt); bokeh.setTime(tt); hearthGlow.setTime(tt); { const vf = g > 0.45 && g < 2.6; far.visible = vf; hearthGlow.visible = vf; } far.userData.flames.forEach((f) => f.userData.setTime(tt));
      // hearth light: warm rim near the plate, then the far hearth during story
      const sw = sstep(0.8, 1.6, g) * (1 - sstep(2.2, 2.9, g)), fl = animate ? 1 + Math.sin(now * 9.1) * 0.08 + Math.sin(now * 14.7) * 0.05 : 1;
      hearthLight.position.set(MathUtils.lerp(1.2, 0.4, sw), MathUtils.lerp(1.2, 1.8, sw), MathUtils.lerp(-2.4, -15, sw));
      hearthLight.intensity = MathUtils.lerp(2.5, 140, sw) * fl; hearthLight.distance = 0;
      scene.fog.density = MathUtils.lerp(0.03, 0.04, sstep(0.3, 1, g)) * (g > 2.2 ? 0.8 : 1);
      if (Q.shadows && renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    } else {
      const tt = animate ? now : 3;
      room.update(tt); room.embers.setAvoid(-1, 0, 0.9);
      const fl = animate ? 1 + Math.sin(now * 8.3) * 0.1 + Math.sin(now * 17.3) * 0.06 : 1;
      hearthLight.intensity = 13 * fl;
    }

    if (!animate && !dirty) return; // reduced motion: still frames only
    dirty = false;
    renderer.render(scene, camera); lastRenderMs = tMs;
    frame++;
    if (!rendered) { rendered = true; readyResolve(); }
    if (adaptOn && animate) {
      if (rawMs > 0) fpsAvg.v += (1000 / Math.max(1, rawMs) - fpsAvg.v) * 0.05;
      const act = adaptive.push(rawMs);
      if (act === 'down' && dpr > Q.dprMin + 0.01) { dpr = Math.max(Q.dprMin, dpr - 0.25); resize(); }
      else if (act === 'up' && dpr < Math.min(devicePixelRatio || 1, Q.dprCap) - 0.01) { dpr = Math.min(Math.min(devicePixelRatio || 1, Q.dprCap), dpr + 0.125); resize(); }
      else if (act === 'degrade' && degraded < 2) {
        degraded++;
        floaters.visibleFrac = degraded === 1 ? 0.5 : 0.25;
        if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; key.castShadow = false; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); }); }
      }
    }
  }

  let readyResolve; const ready = new Promise((r) => { readyResolve = r; });

  const exp = {
    tier: tierName,
    ready, roomReady,
    update,
    resize,
    setPaused(v) { paused = !!v; if (!v) { dirty = true; last = -1; } },
    selectDish(i, { immediate = false } = {}) {
      i = MathUtils.clamp(Math.round(i), 0, dishes.length - 1);
      if (i === activeDish) return;
      transDir = i > activeDish ? 1 : -1; activeDish = i;
      if (displayDish !== 0 || stage === 'hero') { /* applied in update() once stage g>=1.2; force now when already on dishes */ }
      const inDishes = hero.visible && camPos.z > -1.5;
      if (inDishes || immediate) { displayDish = i; floaters.setDish(i); if (immediate || reducedMotion) { floaters.setDishImmediate(i); for (let j = 0; j < dstate.length; j++) { dstate[j].p = dstate[j].target = j === i ? 1 : 0; } } if (!immediate) transT = 0; }
      dirty = true;
      dishCbs.forEach((cb) => { try { cb(i); } catch (e) { /* ignore */ } });
    },
    getDish: () => activeDish,
    onDishChange(cb) { dishCbs.add(cb); return () => dishCbs.delete(cb); },
    setPointer(nx, ny) { ptrTX = nx; ptrTY = ny; },
    onContextLost(cb) { floorCbs.push(cb); },
    dispose() {
      if (disposed) return; disposed = true;
      removeEventListener('pointerdown', onDown); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); });
      Object.values(A.T).forEach((t) => t.dispose()); floaters.dispose(); room?.dispose();
      envRT?.dispose(); cubeRT?.dispose(); floorEnv?.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };

  // ---- capture (dev-only) & debug ----
  if (capture) {
    exp.capture = (name, w, h) => {
      adaptOn = false; dpr = 1; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; resize();
      const asp = w / h; const sh = SHOTS[name]; if (!sh) throw new Error('unknown shot ' + name);
      setSet(sh.set); snap = true;
      if (sh.set === 'hero') {
        activeDish = displayDish = sh.dish ?? 0; transDir = 1;
        dstate.forEach((s, i) => { s.p = s.target = i === displayDish ? 1 : 0; if (i === displayDish) s.rot = sh.rot ?? 0.5; });
        floaters.setDishImmediate(displayDish); applyDishTransforms(0, false);
        const t = sh.t ?? 3; animT = t;
        compose(sh.pose ? { ...sh.pose, t: new Vector3(...sh.pose.t), dir: new Vector3(...sh.pose.d).normalize() } : (poseAt(sh.g, asp, P), P), asp, camPos, camTgt, 0, 0);
        camera.fov = composedFov;
        camera.position.copy(camPos); camera.lookAt(camTgt); camera.updateProjectionMatrix();
        floaters.focus = camPos.distanceTo(tmpA.set(0, 0.3, 0)); floaters.camPos.copy(camPos); camera.updateMatrixWorld(); vpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); floaters.update(t, 0.016, 0, 0, 0, false, vpM, sh.g >= 3 ? 1 : -1, (sh.avoid ?? 0.9) * MathUtils.clamp((asp - 0.9) / 0.5, 0, 1)); embers.setAvoid(sh.g >= 3 ? 1 : -1, 0.7 * MathUtils.clamp((asp - 0.9) / 0.5, 0, 1));
        embers.setTime(t); bokeh.setTime(t); hearthGlow.setTime(t); far.visible = hearthGlow.visible = (sh.g ?? 0) > 0.45; far.userData.flames.forEach((f) => f.userData.setTime(t));
        hearthLight.position.set(...(sh.light ?? [2.8, 1.5, -3.2])); hearthLight.intensity = sh.lightI ?? 9;
        scene.fog.density = sh.fog ?? 0.03;
        if (Q.shadows) renderer.shadowMap.needsUpdate = true;
      } else {
        const t = sh.t ?? 5; room?.update(t);
        camPos.set(...sh.pos).add(ROOM_OFF); camTgt.set(...sh.tgt).add(ROOM_OFF);
        camera.fov = sh.fov ?? 50; camera.position.copy(camPos); camera.lookAt(camTgt); camera.updateProjectionMatrix();
        hearthLight.intensity = 13;
      }
      renderer.render(scene, camera);
      return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    };
    exp.renderer = renderer;
    exp.dishRoots = dishes;
  }
  if (debug) {
    window.__haldenDebug = { get exp() { return exp; }, get info() { return renderer.info; }, tier: tierName, get fps() { return fpsAvg.v; }, get dpr() { return dpr; }, get rot() { return dstate.map((s) => +s.rot.toFixed(2)); }, get stage() { return stage; }, scene, camera, renderer };
    console.info('[3d] tier', tierName, soft ? '(software renderer mode)' : '');
  }

  // ---- compile + first frame ----
  hero.visible = true; setLights('hero');
  { // staged shader compile (one group per task) so no single long task blocks the main thread
    const kids = [table, ...dishes, floaters.group, bokeh, embers, hearthGlow, far], was = kids.map((k) => k.visible);
    for (const k of kids) { kids.forEach((o) => { o.visible = o === k; }); try { renderer.compile(scene, camera); } catch (e) { /* ignore */ } await tick(); }
    kids.forEach((o, n) => { o.visible = was[n]; });
  }
  setSet('hero');
  progress(0.97); await tick();
  if (!sections.hero && !document.querySelector('[data-stage]')) measureAll();
  // render the first frame immediately (works even before the first ticker call)
  measureAll(); update(performance.now()); if (!rendered) { dirty = true; update(performance.now() + 16); }
  if (!rendered) { renderer.render(scene, camera); rendered = true; readyResolve(); }
  progress(1);
  const rb = afterFirstFrame(); if (capture) await rb;
  if (debug) setTimeout(() => console.info('[3d] draw calls', renderer.info.render.calls, 'triangles', renderer.info.render.triangles, 'geometries', renderer.info.memory.geometries, 'textures', renderer.info.memory.textures), 500);
  return exp;
}

// Deterministic capture shots (dev only; used by scripts/capture.mjs)
const SHOTS = {
  hero: { set: 'hero', dish: 0, rot: 0.55, g: 0, t: 3.2 },
  'hero-m': { set: 'hero', dish: 0, rot: 0.55, g: 0, t: 3.2 },
  ribeye: { set: 'hero', dish: 0, rot: 0.3, t: 2, pose: { t: [0, 0.25, 0], d: [0.35, 0.58, 1], dist: 3.9, fov: 30, shift: 0 }, fog: 0.04 },
  scallops: { set: 'hero', dish: 1, rot: 0.2, t: 2, pose: { t: [0, 0.15, 0], d: [0.3, 0.62, 1], dist: 3.7, fov: 30, shift: 0 }, fog: 0.04 },
  tart: { set: 'hero', dish: 2, rot: 0.25, t: 2, pose: { t: [0.3, 0.2, 0], d: [0.3, 0.66, 1], dist: 5.3, fov: 30, shift: 0 }, fog: 0.04 },
  dining: { set: 'room', pos: [-6.8, 1.75, 4.6], tgt: [0.5, 1.0, -1.6], fov: 58 },
  bar: { set: 'room', pos: [3.0, 1.4, 3.8], tgt: [6.7, 1.1, -0.5], fov: 55 },
  table: { set: 'room', pos: [-1.1, 1.25, -0.6], tgt: [-2.0, 0.78, -2.9], fov: 42 },
  hearth: { set: 'room', pos: [-2.6, 1.45, -1.4], tgt: [-4.5, 1.3, -6.0], fov: 50 },
};
export const __SHOTS = SHOTS;
