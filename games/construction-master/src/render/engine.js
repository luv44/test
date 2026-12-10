// three.js renderer. Reads the simulation (never writes to it). Quality adapts to frame time for low-end phones.
import * as THREE from 'three';
import { mat, box, cyl, C, skyTexture, windowsTexture, softCircleTexture } from './materials.js';
import { buildExcavator, buildDumpTruck } from './models.js';
import { buildLoader, buildBulldozer, buildRoller, buildCrane, buildWorker } from './models2.js';
import { Blocks } from '../sim/mission.js';
import { clumpRadius } from '../sim/bucket.js';
import { fwd } from '../sim/geometry.js';

const MODELS = { excavator: buildExcavator, dumptruck: buildDumpTruck, loader: buildLoader, bulldozer: buildBulldozer, roller: buildRoller, crane: buildCrane };
export const registerModel = (type, fn) => { MODELS[type] = fn; };

const QUALITY = [
    { name: 'low', pixelRatio: 1, shadows: false, shadowSize: 0, particles: 80, trees: 18, aa: false },
    { name: 'medium', pixelRatio: 1.25, shadows: true, shadowSize: 1024, particles: 160, trees: 36, aa: false },
    { name: 'high', pixelRatio: 2, shadows: true, shadowSize: 2048, particles: 320, trees: 60, aa: true }
];

function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export class Renderer {
    constructor(canvas, world, { quality = 'auto' } = {}) {
        this.canvas = canvas; this.world = world;
        this.auto = quality === 'auto';
        this.qIndex = this.auto ? (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 0 : 1) : Math.max(0, QUALITY.findIndex((q) => q.name === quality));
        const q = QUALITY[this.qIndex];
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa, powerPreference: 'high-performance', alpha: false });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.scene.background = skyTexture();
        this.scene.fog = new THREE.Fog(0xcfe3f0, 70, 190);
        this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 400);
        this.cam = { yaw: -0.7, pitch: 0.62, dist: 26, tx: 0, ty: 1, tz: 0, userUntil: 0, shake: 0 };
        this.models = new Map(); this.frameTimes = []; this.time = 0;
        this._lights(); this._terrain(); this._environment(); this._zones(); this._machines(); this._props(); this._workers(); this._clumps(); this._particles();
        this.applyQuality();
        this.resize();
    }

    // ---------- setup ----------
    _lights() {
        this.scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x7a6a50, 0.85));
        const sun = this.sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
        sun.position.set(30, 45, 20); sun.castShadow = true;
        const s = sun.shadow.camera; s.left = -26; s.right = 26; s.top = 26; s.bottom = -26; s.near = 5; s.far = 140;
        sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
        this.scene.add(sun, sun.target);
    }
    _terrain() {
        const t = this.world.terrain;
        const g = new THREE.PlaneGeometry(t.size, t.size, t.n, t.n); g.rotateX(-Math.PI / 2);
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
        this.terrainMesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
        this.terrainMesh.receiveShadow = true; this.scene.add(this.terrainMesh);
        this._terrainVersion = -1;
        const far = new THREE.Mesh(new THREE.CircleGeometry(260, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7ea04a }));
        far.position.y = -0.06; far.receiveShadow = true; this.scene.add(far);
        // rim apron so the site edge reads as a worked area
        const apron = new THREE.Mesh(new THREE.RingGeometry(t.half * 1.0, t.half + 6, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x90784f })); apron.position.y = -0.04; this.scene.add(apron);
    }
    _syncTerrain() {
        const t = this.world.terrain; if (t.version === this._terrainVersion) return; this._terrainVersion = t.version;
        const pos = this.terrainMesh.geometry.attributes.position, col = this.terrainMesh.geometry.attributes.color, S = t.stride;
        const cDirt = new THREE.Color(0xa07a52), cPit = new THREE.Color(0x6c4d33), cHigh = new THREE.Color(0xb8956b), cComp = new THREE.Color(0x8d8f93), tmp = new THREE.Color();
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
            const k = j * S + i, h = t.h[k];
            pos.setY(k, h);
            tmp.copy(h < -0.2 ? cPit : cDirt).lerp(cHigh, Math.min(1, Math.max(0, h / 3)));
            tmp.lerp(cComp, t.compaction[k] * 0.85);
            const n = 0.9 + hash(i, j) * 0.2; col.setXYZ(k, tmp.r * n, tmp.g * n, tmp.b * n);
        }
        pos.needsUpdate = true; col.needsUpdate = true;
        this.terrainMesh.geometry.computeVertexNormals();
    }
    _environment() {
        const half = this.world.terrain.half, env = new THREE.Group(); this.scene.add(env);
        // perimeter fence
        const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.5, 0.18), mat(0xc9ccd0), 4 * 24); let n = 0; const m4 = new THREE.Matrix4();
        for (let side = 0; side < 4; side++) for (let i = 0; i < 24; i++) {
            const u = -half + (i / 23) * 2 * half, x = side % 2 === 0 ? u : (side === 1 ? half : -half), z = side % 2 === 1 ? u : (side === 0 ? half : -half);
            m4.makeTranslation(x * 1.0, 0.75, z * 1.0); post.setMatrixAt(n++, m4);
        }
        post.castShadow = true; env.add(post);
        for (const [x, z, w, d] of [[0, half, half * 2, 0.06], [0, -half, half * 2, 0.06], [half, 0, 0.06, half * 2], [-half, 0, 0.06, half * 2]]) {
            const rail = box(w, 0.35, d, C.yellow); rail.position.set(x, 1.15, z); env.add(rail);
        }
        // trees outside the fence (instanced)
        this.treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2, 6), mat(0x6b4a2f), 80);
        this.treeLeaves = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 4.6, 7), mat(0x3f7d3a), 80);
        this.treeLeaves2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.4, 3.4, 7), mat(0x4e9446), 80);
        this.treeSpots = [];
        for (let i = 0; i < 80; i++) {
            const a = (i / 80) * Math.PI * 2 + hash(i, 1) * 0.3, r = half + 7 + hash(i, 2) * 26, s = 0.8 + hash(i, 3) * 0.8;
            this.treeSpots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s });
        }
        env.add(this.treeTrunks, this.treeLeaves, this.treeLeaves2);
        // distant buildings with lit windows (low poly)
        const wt = windowsTexture(); const bm = new THREE.MeshLambertMaterial({ map: wt });
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + 0.3, r = half + 46 + hash(i, 5) * 22, h = 10 + hash(i, 6) * 26;
            const b = new THREE.Mesh(new THREE.BoxGeometry(9 + hash(i, 7) * 8, h, 9 + hash(i, 8) * 8), bm);
            b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); b.castShadow = false; env.add(b);
        }
        // hills
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2, r = 150;
            const hill = new THREE.Mesh(new THREE.ConeGeometry(34 + hash(i, 9) * 20, 22 + hash(i, 10) * 18, 7), new THREE.MeshLambertMaterial({ color: 0x6f9055 }));
            hill.position.set(Math.cos(a) * r, 8, Math.sin(a) * r); env.add(hill);
        }
        // traffic cones near the gate + a site office
        const cone = new THREE.ConeGeometry(0.28, 0.8, 8), coneMat = mat(0xff6a1a);
        for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(cone, coneMat); c.position.set(-half + 2 + i * 0.9, 0.4, half - 3); c.castShadow = true; env.add(c); }
        const office = box(6, 2.8, 3, C.white); office.position.set(-half + 6, 1.4, -half + 3.5); env.add(office);
        const officeRoof = box(6.4, 0.25, 3.4, C.steel); officeRoof.position.set(-half + 6, 2.9, -half + 3.5); env.add(officeRoof);
        const sign = box(3.2, 1.1, 0.12, C.yellow); sign.position.set(-half + 6, 3.9, -half + 2.0); env.add(sign);
        this.env = env;
    }
    _zones() {
        this.zoneMeshes = [];
        const ring = (z, color) => {
            const grp = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }); let mesh;
            if (z.r !== undefined) {
                grp.position.set(z.x, 0, z.z); mesh = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.25, z.r, 64).rotateX(-Math.PI / 2), m); mesh.position.y = 0.08; grp.add(mesh);
                for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const pole = cyl(0.08, 1.8, color, 'y', 6); pole.position.set(Math.cos(a) * z.r, 0.9, Math.sin(a) * z.r); grp.add(pole); const flag = box(0.7, 0.4, 0.05, color); flag.position.set(Math.cos(a) * z.r + 0.35, 1.6, Math.sin(a) * z.r); grp.add(flag); }
            } else {
                const w = z.x1 - z.x0, d = z.z1 - z.z0, t = 0.22; grp.position.set((z.x0 + z.x1) / 2, 0, (z.z0 + z.z1) / 2);
                mesh = new THREE.Group(); for (const [sx, sz, ex, ez] of [[0, -d / 2, w, t], [0, d / 2, w, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(ex, ez).rotateX(-Math.PI / 2), m); e.position.set(sx, 0.09, sz); mesh.add(e); }
                mesh.material = m; grp.add(mesh);
                for (const [x, zz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const pole = cyl(0.08, 1.8, color, 'y', 6); pole.position.set(x, 0.9, zz); grp.add(pole); const flag = box(0.7, 0.4, 0.05, color); flag.position.set(x + 0.35, 1.6, zz); grp.add(flag); }
            }
            this.scene.add(grp); this.zoneMeshes.push({ grp, ring: mesh, z });
        };
        const Z = this.world.zones;
        if (Z.dig) ring(Z.dig, 0xffc629);
        if (Z.dump) ring(Z.dump, 0x55d6ff);
        for (const e of Z.extra ?? []) ring(e.zone, e.color ?? 0xff8844);
        const OC = { digTo: 0xffc629, levelGround: 0x7bd88f, compact: 0xff8a4c, clearRocks: 0xff5d5d };
        for (const o of this.world.mission.objectives) if (o.zone && OC[o.type]) ring(o.zone, OC[o.type]);
    }
    _machines() { for (const m of this.world.machines) this._addModel(m); }
    _addModel(m) {
        const make = MODELS[m.type]; if (!make) return;
        const mdl = make(); this.scene.add(mdl.group); this.models.set(m.id, mdl);
    }
    /** Obstacles, water, rocks, concrete blocks and the outlined target slots for crane work. */
    _workers() {
        this.workerModels = []; const list = this.world.workers?.list ?? [];
        const colors = [C.hivis, C.orange ?? C.hivis, C.hivis, C.yellow];
        list.forEach((w, i) => { const m = buildWorker(colors[i % colors.length]); this.scene.add(m.group); this.workerModels.push(m); m.update(w); });
    }
    _props() {
        const W = this.world, L = W.level; this.propMeshes = { rocks: [], blocks: [], ghosts: [] };
        for (const o of W.obstacles) {
            const g = new THREE.Group(); const body = box(o.hx * 2, o.h ?? 2.6, o.hz * 2, o.kind === 'container' ? 0x2f6fa8 : C.concrete); body.position.y = (o.h ?? 2.6) / 2; g.add(body);
            if (o.kind === 'container') for (let i = -2; i <= 2; i++) { const rib = box(0.1, (o.h ?? 2.6) - 0.3, o.hz * 2 + 0.06, 0x24557f); rib.position.set(i * (o.hx * 0.4), (o.h ?? 2.6) / 2, 0); g.add(rib); }
            g.position.set(o.x, 0, o.z); g.rotation.y = o.yaw ?? 0; this.scene.add(g);
        }
        if (L.water) { const w = L.water, m = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b9fd6, transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.2 })); m.position.set((w.x0 + w.x1) / 2, 0.04, (w.z0 + w.z1) / 2); this.scene.add(m); this.water = m; }
        if (L.road && L.roadZone) { const z = L.roadZone, m = new THREE.Mesh(new THREE.PlaneGeometry(z.x1 - z.x0 + 24, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20242b, transparent: true, opacity: 0.0 })); this.roadPlane = m; }
        for (const r of W.rocks) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r.half[0] * 1.08, 0), mat(0x7b7f85, { flatShading: true, roughness: 0.95 })); m.scale.y = 0.8; m.castShadow = m.receiveShadow = true; this.scene.add(m); this.propMeshes.rocks.push(m); }
        for (const b of W.blocks) {
            const m = box(2, 1, 1, C.concrete, { roughness: 0.9 }); const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x8a8f96 })); m.add(edges);
            const stripe = box(2.02, 0.18, 1.02, 0xf2b705); stripe.position.y = 0.3; m.add(stripe); this.scene.add(m); this.propMeshes.blocks.push(m);
        }
        for (const o of W.mission.objectives) if (o.type === 'placeBlocks') for (const sl of o.slots) {
            const g = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0x55d6ff, transparent: true, opacity: 0.22, depthWrite: false }));
            g.add(new THREE.LineSegments(new THREE.EdgesGeometry(g.geometry), new THREE.LineBasicMaterial({ color: 0x55d6ff }))); g.position.set(sl.x, sl.y, sl.z); g.userData = { obj: o, slot: o.slots.indexOf(sl) }; this.scene.add(g); this.propMeshes.ghosts.push(g);
        }
        this._ghostT = 0;
    }
    _syncProps(dt) {
        const W = this.world, P = W.physics;
        W.rocks.forEach((r, i) => { const p = P.position(r.h), q = P.quat(r.h), m = this.propMeshes.rocks[i]; m.position.set(p[0], p[1], p[2]); m.quaternion.set(q[0], q[1], q[2], q[3]); });
        W.blocks.forEach((b, i) => { const p = P.position(b.h), q = P.quat(b.h), m = this.propMeshes.blocks[i]; m.position.set(p[0], p[1], p[2]); m.quaternion.set(q[0], q[1], q[2], q[3]); });
        this._ghostT -= dt;
        if (this._ghostT <= 0 && this.propMeshes.ghosts.length) {
            this._ghostT = 0.25; const filled = new Map(); for (const g of this.propMeshes.ghosts) if (!filled.has(g.userData.obj)) filled.set(g.userData.obj, new Set(Blocks.slotsFilled(g.userData.obj, W)));
            for (const g of this.propMeshes.ghosts) g.visible = !filled.get(g.userData.obj).has(g.userData.slot);
        }
        if (this.water) this.water.material.opacity = 0.72 + Math.sin(this.time * 1.5) * 0.05;
    }
    _clumps() {
        const g = new THREE.IcosahedronGeometry(1, 1);
        this.clumpMesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), 300);
        this.clumpMesh.castShadow = true; this.clumpMesh.receiveShadow = true; this.clumpMesh.frustumCulled = false;
        this.clumpMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(300 * 3), 3);
        this.scene.add(this.clumpMesh);
        this._tmpM = new THREE.Matrix4(); this._tmpQ = new THREE.Quaternion(); this._tmpV = new THREE.Vector3(); this._tmpS = new THREE.Vector3(); this._tmpC = new THREE.Color();
    }
    _syncClumps() {
        const P = this.world.physics, list = this.world.clumps; let n = 0;
        for (const c of list) {
            if (n >= 300) break;
            const p = P.position(c.h), q = P.quat(c.h), r = clumpRadius(c.volume) * 1.12;
            this._tmpM.compose(this._tmpV.set(p[0], p[1], p[2]), this._tmpQ.set(q[0], q[1], q[2], q[3]), this._tmpS.set(r, r * 0.85, r));
            this.clumpMesh.setMatrixAt(n, this._tmpM);
            const v = 0.78 + ((n * 37) % 11) / 11 * 0.3; this._tmpC.setRGB(0.55 * v, 0.38 * v, 0.24 * v); this.clumpMesh.setColorAt(n, this._tmpC);
            n++;
        }
        this.clumpMesh.count = n; this.clumpMesh.instanceMatrix.needsUpdate = true; if (this.clumpMesh.instanceColor) this.clumpMesh.instanceColor.needsUpdate = true;
    }

    // ---------- dust particles (pooled) ----------
    _particles() {
        const N = 320; this.pN = N; this.pi = 0;
        this.pPos = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3); this.pLife = new Float32Array(N); this.pMax = new Float32Array(N); this.pSize = new Float32Array(N); this.pAlpha = new Float32Array(N);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.pAlpha, 1));
        const tex = softCircleTexture();
        this.dust = new THREE.Points(g, new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, uniforms: { map: { value: tex }, scale: { value: 400 } },
            vertexShader: 'attribute float size; attribute float alpha; varying float vA; uniform float scale; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
            fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(0.72,0.62,0.5, t.a * vA * 0.55); }'
        }));
        this.dust.frustumCulled = false; this.scene.add(this.dust);
    }
    emitDust(x, y, z, count = 3, spread = 0.6, up = 1.2, size = 1.4) {
        const lim = Math.min(this.pN, QUALITY[this.qIndex].particles);
        for (let c = 0; c < count; c++) {
            const i = this.pi++ % lim, k = i * 3;
            this.pPos[k] = x + (Math.random() - 0.5) * spread; this.pPos[k + 1] = y; this.pPos[k + 2] = z + (Math.random() - 0.5) * spread;
            this.pVel[k] = (Math.random() - 0.5) * 1.2; this.pVel[k + 1] = up * (0.5 + Math.random()); this.pVel[k + 2] = (Math.random() - 0.5) * 1.2;
            this.pMax[i] = this.pLife[i] = 0.7 + Math.random() * 0.8; this.pSize[i] = size * (0.7 + Math.random() * 0.8);
        }
    }
    _updateParticles(dt) {
        for (let i = 0; i < this.pN; i++) {
            if (this.pLife[i] <= 0) { this.pAlpha[i] = 0; continue; }
            this.pLife[i] -= dt; const k = i * 3, a = Math.max(0, this.pLife[i] / this.pMax[i]);
            this.pPos[k] += this.pVel[k] * dt; this.pPos[k + 1] += this.pVel[k + 1] * dt; this.pPos[k + 2] += this.pVel[k + 2] * dt; this.pVel[k + 1] *= 0.96;
            this.pAlpha[i] = a; this.pSize[i] *= 1 + dt * 0.7;
        }
        const g = this.dust.geometry.attributes; g.position.needsUpdate = g.size.needsUpdate = g.alpha.needsUpdate = true;
    }
    _gameplayDust(dt) {
        const w = this.world;
        for (const m of w.machines) {
            if (m.type === 'excavator' && m.bucket.digging) { const t = m.tipWorld(); this.emitDust(t[0], Math.max(0.1, t[1]), t[2], 2, 0.8, 1.6, 1.3); }
            if (m.type === 'loader' && m.bucket.digging) { const t = m.tipWorld(); this.emitDust(t[0], Math.max(0.1, t[1]), t[2], 2, 0.8, 1.4, 1.3); }
            if (m.type === 'bulldozer' && m.speed > 0.3 && m.carry > 0.05) { const f = fwd(m.yaw); this.emitDust(m.x + f[0] * 3.3, 0.2, m.z + f[1] * 3.3, 2, 1.4, 0.8, 1.4); }
            if (m.type === 'roller' && m.vibrating) this.emitDust(m.x, 0.15, m.z, 1, 1.6, 0.4, 1.1);
            if (m.type === 'dumptruck' && Math.abs(m.speed) > 3) { const f = fwd(m.yaw); this.emitDust(m.x - f[0] * 3.2, 0.2, m.z - f[1] * 3.2, 1, 1.2, 0.8, 1.6); }
            if (m.speed && m.type !== 'dumptruck' && Math.abs(m.speed) > 1.2) this.emitDust(m.x, 0.15, m.z, 1, 2.2, 0.5, 1.2);
        }
        for (const e of w.events) {
            if (e.type === 'pour') this.emitDust(e.x, e.y, e.z, 1, 0.4, 0.6, 0.9);
            else if (e.type === 'deliver') this.emitDust(e.x, 0.2, e.z, 2, 1.0, 1.0, 1.5);
            else if (e.type === 'spill') this.emitDust(e.x, 0.2, e.z, 3, 1.0, 1.0, 1.4);
            else if (e.type === 'bump') this.cam.shake = 0.5;
        }
    }

    // ---------- camera ----------
    rotateCamera(dyaw, dpitch) { this.cam.yaw += dyaw; this.cam.pitch = Math.min(1.35, Math.max(0.18, this.cam.pitch + dpitch)); this.cam.userUntil = performance.now() + 2500; }
    zoomCamera(f) { this.cam.dist = Math.min(52, Math.max(11, this.cam.dist * f)); }
    _updateCamera(dt) {
        const m = this.world.active, c = this.cam;
        let tx = m.x, tz = m.z, ty = 1.4;
        if (m.type === 'excavator' || m.type === 'loader') { const t = m.tipWorld(); tx = m.x * 0.65 + t[0] * 0.35; tz = m.z * 0.65 + t[2] * 0.35; }
        else if (m.type === 'crane') { const hk = m.hookPos(); tx = m.x * 0.4 + hk[0] * 0.6; tz = m.z * 0.4 + hk[2] * 0.6; ty = 3; }
        const k = 1 - Math.exp(-dt * 4);
        c.tx += (tx - c.tx) * k; c.ty += (ty - c.ty) * k; c.tz += (tz - c.tz) * k;
        const speedPull = Math.abs(m.speed ?? 0) * 0.5;
        const d = c.dist + speedPull;
        if (performance.now() > c.userUntil && m.type === 'dumptruck' && m.speed > 1.5) {
            // chase cam: ease the orbit behind a moving truck (camera sits opposite the truck's forward direction)
            const f = fwd(m.yaw), want = Math.atan2(-f[1], -f[0]);
            let diff = want - c.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            c.yaw += diff * Math.min(1, dt * 0.9);
        }
        c.shake = Math.max(0, c.shake - dt * 2.5);
        const sh = c.shake * 0.25, cp = Math.cos(c.pitch);
        this.camera.position.set(c.tx + Math.cos(c.yaw) * cp * d + (Math.random() - 0.5) * sh, c.ty + Math.sin(c.pitch) * d + (Math.random() - 0.5) * sh, c.tz + Math.sin(c.yaw) * cp * d);
        this.camera.lookAt(c.tx, c.ty, c.tz);
        this.sun.position.set(c.tx + 30, 45, c.tz + 20); this.sun.target.position.set(c.tx, 0, c.tz); this.sun.target.updateMatrixWorld();
    }
    /** Screen projection helper for HUD arrows. */
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight, behind: v.z > 1 }; }

    // ---------- quality + loop ----------
    applyQuality() {
        const q = QUALITY[this.qIndex];
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
        this.renderer.shadowMap.enabled = q.shadows; this.sun.castShadow = q.shadows;
        if (q.shadows && this.sun.shadow.mapSize.x !== q.shadowSize) { this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
        const trees = q.trees, m4 = new THREE.Matrix4(), qd = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
        this.treeTrunks.count = this.treeLeaves.count = this.treeLeaves2.count = trees;
        for (let i = 0; i < trees; i++) {
            const t = this.treeSpots[i], y = this.treeTrunks.geometry.parameters.height / 2 * t.s;
            m4.compose(p.set(t.x, y, t.z), qd, s.set(t.s, t.s, t.s)); this.treeTrunks.setMatrixAt(i, m4);
            m4.compose(p.set(t.x, 2 * t.s + 2.2 * t.s, t.z), qd, s.set(t.s, t.s, t.s)); this.treeLeaves.setMatrixAt(i, m4);
            m4.compose(p.set(t.x, 2 * t.s + 4.6 * t.s, t.z), qd, s.set(t.s, t.s, t.s)); this.treeLeaves2.setMatrixAt(i, m4);
        }
        for (const mesh of [this.treeTrunks, this.treeLeaves, this.treeLeaves2]) mesh.instanceMatrix.needsUpdate = true;
        this.resize();
    }
    setQuality(name) { if (name === 'auto') { this.auto = true; return; } this.auto = false; this.qIndex = Math.max(0, QUALITY.findIndex((q) => q.name === name)); this.applyQuality(); }
    get qualityName() { return QUALITY[this.qIndex].name; }
    _adapt(frameMs) {
        if (!this.auto) return;
        this.frameTimes.push(frameMs); if (this.frameTimes.length < 90) return;
        const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length; this.frameTimes.length = 0;
        if (avg > 28 && this.qIndex > 0) { this.qIndex--; this.applyQuality(); this.adapted = (this.adapted ?? 0) + 1; }
        else if (avg < 13 && this.qIndex < 2 && this.upgrades !== -1) { if ((this.upgradeTries = (this.upgradeTries ?? 0) + 1) < 3) { this.qIndex++; this.applyQuality(); } }
    }
    resize() {
        const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 62 : 48; this.camera.updateProjectionMatrix();
        this.dust.material.uniforms.scale.value = h * 0.9;
    }
    frame(dt) {
        const t0 = performance.now(); this.time += dt;
        this._syncTerrain();
        for (const m of this.world.machines) { if (!this.models.has(m.id)) this._addModel(m); this.models.get(m.id)?.update(m, dt); }
        this._syncClumps(); this._syncProps(dt); this.workerModels?.forEach((m, i) => m.update(this.world.workers.list[i])); this._gameplayDust(dt); this._updateParticles(dt); this._updateCamera(dt);
        const pulse = 0.6 + 0.4 * Math.sin(this.time * 3); for (const z of this.zoneMeshes) z.ring.material.opacity = pulse * 0.6 + 0.35;
        this.renderer.render(this.scene, this.camera);
        this.lastRenderMs = performance.now() - t0; this._adapt(dt * 1000);
    }
    dispose() { this.renderer.dispose(); this.scene.traverse((o) => { o.geometry?.dispose?.(); }); }
}
