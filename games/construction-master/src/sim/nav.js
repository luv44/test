// Navigation for site workers and AI vehicles.
//   web build:     Recast Navigation (navmesh baked from the site's floor + obstacle geometry, WASM)
//   YouTube build: grid A* in plain JS (YouTube may reject WebAssembly), same interface
import { isYouTube } from './target.js';
import { fwd, wrapAngle } from './geometry.js';

/** Static blockers in the site: level obstacles (oriented boxes), crane bases and water. Returns [{x,z,yaw,hx,hz}]. */
export function siteBlockers(level) {
    const out = (level.obstacles ?? []).map((o) => ({ x: o.x, z: o.z, yaw: o.yaw ?? 0, hx: o.hx, hz: o.hz }));
    for (const v of level.vehicles ?? []) if (v.type === 'crane') out.push({ x: v.x, z: v.z, yaw: 0, hx: 1.6, hz: 1.6 });
    if (level.water) { const w = level.water; out.push({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, yaw: 0, hx: (w.x1 - w.x0) / 2, hz: (w.z1 - w.z0) / 2 }); }
    return out;
}
const corners = (o, pad = 0) => { const f = fwd(o.yaw), r = [Math.sin(o.yaw), Math.cos(o.yaw)]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [o.x + f[0] * (o.hx + pad) * a + r[0] * (o.hz + pad) * b, o.z + f[1] * (o.hx + pad) * a + r[1] * (o.hz + pad) * b]); };
const inside = (o, x, z, pad = 0) => { const dx = x - o.x, dz = z - o.z, f = fwd(o.yaw), r = [Math.sin(o.yaw), Math.cos(o.yaw)]; return Math.abs(dx * f[0] + dz * f[1]) <= o.hx + pad && Math.abs(dx * r[0] + dz * r[1]) <= o.hz + pad; };

/** Grid A* (8-neighbour) with line-of-sight smoothing. */
export function createGridNav(level, { cell = 1, radius = 0.7 } = {}) {
    const half = (level.terrain?.size ?? 48) / 2 - 1.5, n = Math.ceil((half * 2) / cell) + 1, blockers = siteBlockers(level);
    const blocked = new Uint8Array(n * n);
    const toCell = (v) => Math.max(0, Math.min(n - 1, Math.round((v + half) / cell))), toWorld = (i) => i * cell - half;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) blocked[j * n + i] = blockers.some((o) => inside(o, toWorld(i), toWorld(j), radius)) ? 1 : 0;
    const free = (i, j) => i >= 0 && j >= 0 && i < n && j < n && !blocked[j * n + i];
    const los = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.ceil(d / (cell * 0.5)); for (let s = 0; s <= steps; s++) { const t = s / steps; if (!free(toCell(a[0] + (b[0] - a[0]) * t), toCell(a[1] + (b[1] - a[1]) * t))) return false; } return true; };
    return {
        backend: 'grid',
        findPath(sx, sz, tx, tz) {
            const s = [toCell(sx), toCell(sz)], t = [toCell(tx), toCell(tz)];
            if (!free(t[0], t[1])) return [];
            const key = (i, j) => j * n + i, g = new Map([[key(...s), 0]]), from = new Map(), open = [[0, ...s]], closed = new Set();
            while (open.length) {
                open.sort((a, b) => a[0] - b[0]); const [, i, j] = open.shift(), k = key(i, j);
                if (closed.has(k)) continue; closed.add(k);
                if (i === t[0] && j === t[1]) break;
                for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                    const ni = i + di, nj = j + dj; if (!free(ni, nj) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
                    const nk = key(ni, nj), ng = g.get(k) + (di && dj ? 1.414 : 1);
                    if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); from.set(nk, k); open.push([ng + Math.hypot(t[0] - ni, t[1] - nj), ni, nj]); }
                }
            }
            if (!from.has(key(...t)) && key(...s) !== key(...t)) return [];
            const raw = []; for (let k = key(...t); k !== undefined; k = from.get(k)) raw.push([toWorld(k % n), toWorld(Math.floor(k / n))]);
            raw.reverse(); raw[0] = [sx, sz]; raw[raw.length - 1] = [tx, tz];
            const out = [raw[0]]; let a = 0;                                             // string-pulling
            while (a < raw.length - 1) { let b = raw.length - 1; while (b > a + 1 && !los(raw[a], raw[b])) b--; out.push(raw[b]); a = b; }
            return out;
        },
        isFree: (x, z) => free(toCell(x), toCell(z))
    };
}

/** Recast navmesh (web build). Falls back to grid A* if the navmesh cannot be built. */
export async function createRecastNav(level) {
    const core = await import('@recast-navigation/core'), { generateSoloNavMesh } = await import('@recast-navigation/generators');
    await core.init();
    const half = (level.terrain?.size ?? 48) / 2, v = [], idx = [], H = 3;
    const quad = (a, b, c, d) => { const o = v.length / 3; v.push(...a, ...b, ...c, ...d); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    quad([-half, 0, -half], [-half, 0, half], [half, 0, half], [half, 0, -half]);
    for (const o of siteBlockers(level)) {
        const c = corners(o), top = c.map(([x, z]) => [x, H, z]), bot = c.map(([x, z]) => [x, 0, z]);
        quad(...top); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(bot[i], top[i], top[j], bot[j]); }
    }
    const { success, navMesh } = generateSoloNavMesh(new Float32Array(v), new Uint32Array(idx), { cs: 0.3, ch: 0.2, walkableSlopeAngle: 35, walkableHeight: 8, walkableClimb: 3, walkableRadius: 2, maxEdgeLen: 40, maxSimplificationError: 1.3, minRegionArea: 4, mergeRegionArea: 20, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1 });
    if (!success) return createGridNav(level);
    const query = new core.NavMeshQuery(navMesh), halfExtents = { x: 1.5, y: 2, z: 1.5 };
    return {
        backend: 'recast',
        findPath(sx, sz, tx, tz) { const r = query.computePath({ x: sx, y: 0, z: sz }, { x: tx, y: 0, z: tz }, { halfExtents }); return r.success ? r.path.map((p) => [p.x, p.z]) : []; },
        isFree(x, z) { const r = query.findClosestPoint({ x, y: 0, z }, { halfExtents: { x: 0.3, y: 2, z: 0.3 } }); return r.success && Math.hypot(r.point.x - x, r.point.z - z) < 0.3; },
        destroy() { query.destroy(); navMesh.destroy(); }
    };
}
export async function createNav(level) {
    if (isYouTube()) return createGridNav(level);
    try { return await createRecastNav(level); } catch (e) { console.warn('Recast unavailable, using grid navigation', e); return createGridNav(level); }
}

// ---------------------------------------------------------------------------------------------------- site workers
let seedBase = 12345;
const rnd = (o) => ((o.seed = (o.seed * 1664525 + 1013904223) >>> 0) / 4294967296);
export const DEFAULT_POSTS = [[-19, -15], [-13, -19], [-3, -19], [17, -17], [20, -6], [-20, 8], [19, 20], [-18, 19]];

export class Workers {
    constructor(world, nav, { count = 4, posts = DEFAULT_POSTS } = {}) {
        this.world = world; this.nav = nav; this.posts = posts.filter(([x, z]) => nav.isFree?.(x, z) !== false);
        this.rng = { seed: seedBase + world.level.id }; this.list = [];
        for (let i = 0; i < count && this.posts.length; i++) { const p = this.posts[i % this.posts.length]; this.list.push({ id: i, x: p[0], z: p[1], yaw: rnd(this.rng) * 6.28, phase: 0, walking: false, path: [], wait: 1 + rnd(this.rng) * 4, speed: 1.3 + rnd(this.rng) * 0.4 }); }
    }
    update(dt) {
        const W = this.world;
        for (const w of this.list) {
            if (w.path.length) {
                const t = w.path[0], d = Math.hypot(t[0] - w.x, t[1] - w.z);
                const nx = w.x + ((t[0] - w.x) / (d || 1)) * w.speed * dt, nz = w.z + ((t[1] - w.z) / (d || 1)) * w.speed * dt;
                // yield to machines: wait if the next step would put the worker within 2.2 m of one
                const blocked = W.machines.some((m) => Math.hypot(m.x - nx, m.z - nz) < (m.hx ?? 2) + 1.6);
                if (blocked) { w.walking = false; w.wait = Math.max(w.wait, 0.5); w.blockedT = (w.blockedT ?? 0) + dt; if (w.blockedT > 6) { w.path = []; w.blockedT = 0; } continue; }
                w.blockedT = 0; w.walking = true; w.x = nx; w.z = nz; w.phase += dt * 7; w.yaw = Math.atan2(-(t[1] - w.z), t[0] - w.x);
                if (d < 0.4) w.path.shift();
                if (!w.path.length) { w.walking = false; w.wait = 3 + rnd(this.rng) * 6; }
            } else {
                w.walking = false; w.wait -= dt;
                if (w.wait <= 0) { const p = this.posts[Math.floor(rnd(this.rng) * this.posts.length)]; w.path = this.nav.findPath(w.x, w.z, p[0], p[1]).slice(1); if (!w.path.length) w.wait = 2; }
            }
        }
    }
    toJSON() { return this.list.map((w) => ({ x: w.x, z: w.z, walking: w.walking })); }
}

/** Path-following controller for an AI-driven wheeled machine (dump truck / loader): steers towards the next waypoint of a navmesh path. */
export class PathDriver {
    constructor(world, machine, nav, loop, { speed = 0.55 } = {}) { this.world = world; this.m = machine; this.nav = nav; this.loop = loop; this.i = 0; this.path = []; this.speed = speed; this.pause = 0; }
    update(dt) {
        const m = this.m, c = m.controls; c.tip = 0;
        if (this.pause > 0) { this.pause -= dt; c.throttle = -0.5; c.steer = 0; return; }
        if (!this.path.length) { const t = this.loop[this.i++ % this.loop.length]; this.path = this.nav.findPath(m.x, m.z, t[0], t[1]).slice(1); if (!this.path.length) { this.pause = 2; return; } }
        const t = this.path[0], d = Math.hypot(t[0] - m.x, t[1] - m.z), err = wrapAngle(Math.atan2(-(t[1] - m.z), t[0] - m.x) - m.yaw);
        // yield to other machines ahead
        const f = fwd(m.yaw), ahead = this.world.machines.some((o) => o !== m && Math.hypot(o.x - (m.x + f[0] * 5), o.z - (m.z + f[1] * 5)) < 3.2);
        c.steer = Math.max(-1, Math.min(1, -err * 2.5)); c.throttle = ahead ? -0.6 : (Math.abs(err) > 0.9 ? 0.15 : this.speed);
        if (d < 2.2) { this.path.shift(); if (!this.path.length) this.pause = 1.5; }
    }
}
