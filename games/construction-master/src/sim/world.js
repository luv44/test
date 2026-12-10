// World: owns terrain, machines, Jolt bodies and soil clumps; advances everything with a fixed step.
// Pure simulation (no DOM, no three.js) so Node tests can drive it with real control inputs.
import { Terrain } from './terrain.js';
import { PhysicsWorld } from './physics.js';
import { MACHINES } from './machines.js';
import { Workers, PathDriver } from './nav.js';
import { CLUMP_VOLUME, clumpRadius } from './bucket.js';
import { obbPush, fwd, inZone, clamp } from './geometry.js';
import { Mission } from './mission.js';

export const STEP = 1 / 60;
const FACTORY = MACHINES;

export class World {
    /** level: definition from levels.js. extraFactories lets later vehicle modules register themselves. */
    static async create(level, { physics, nav } = {}) {
        const w = new World(level); w.nav = nav ?? null;
        w.physics = physics ?? await PhysicsWorld.create();
        w._buildStatics();
        w._buildMachineBodies(); w._buildProps();
        if (nav) {                                                   // ambient life: walking site workers and AI-driven trucks on navigation paths
            if (level.workers !== 0) w.workers = new Workers(w, nav, { count: level.workers ?? 4 });
            for (const a of level.ai ?? []) { const m = w.addMachine(a.type, { ...a, id: `ai-${a.type}-${w.ai.length}` }); m.ai = true; m.buildBodies?.(w.physics); w.ai.push(new PathDriver(w, m, nav, a.loop)); }
        }
        return w;
    }

    constructor(level) {
        this.level = level;
        this.time = 0; this.acc = 0;
        this.terrain = new Terrain(level.terrain?.size ? { size: level.terrain.size, n: level.terrain.n ?? 64 } : {});
        const t = level.terrain ?? {};
        if (t.noise) this.terrain.noise(t.noiseSeed ?? level.id, t.noise);
        for (const m of t.mounds ?? []) this.terrain.addMound(m.x, m.z, m.r, m.h);
        for (const r of t.rects ?? []) this.terrain.addRect(r.x0, r.z0, r.x1, r.z1, r.h);
        this.zones = level.zones ?? {};
        this.obstacles = level.obstacles ?? [];
        this.machines = []; this.byId = new Map();
        for (const v of level.vehicles) this.addMachine(v.type, v);
        this.activeId = this.playable[0].id;
        this.clumps = []; this.events = [];
        this.stats = { dug: 0, delivered: 0, spilledVolume: 0, spills: 0, collisions: 0, lost: 0 };
        this.cost = 0;
        this.mission = new Mission(level, this);
        this.bodies = {}; this.rocks = []; this.blocks = []; this.workers = null; this.ai = [];
        this.paused = false;
        this._collisionCooldown = 0;
    }

    addMachine(type, pose) {
        const make = FACTORY[type];
        if (!make) throw new Error(`vehicle type not implemented: ${type}`);
        const m = make({ x: pose.x, z: pose.z, yaw: pose.yaw ?? 0 });
        let id = pose.id ?? type; for (let n = 2; this.byId.has(id); n++) id = `${type}-${n}`; m.id = id; m.rented = pose.rented ?? false;
        this.machines.push(m); this.byId.set(m.id, m);
        return m;
    }
    /** Machines the player can operate (AI-driven ambient traffic is excluded). */
    get playable() { return this.machines.filter((m) => !m.ai); }
    get active() { return this.byId.get(this.activeId); }
    switchTo(id) { if (this.byId.has(id)) { this.activeId = id; this.events.push({ type: 'switch', id }); return true; } return false; }
    cycleVehicle(dir = 1) {
        const list = this.playable, i = list.findIndex((m) => m.id === this.activeId);
        this.switchTo(list[(i + dir + list.length) % list.length].id);
    }
    /** Merge control values into the active machine (UI/keyboard/bots all use this single path). */
    setControls(c) { Object.assign(this.active.controls, c); }
    clearControls() { for (const m of this.machines) for (const k of Object.keys(m.controls)) m.controls[k] = 0; }

    // ---- Jolt bodies --------------------------------------------------------------------------------------
    _buildStatics() {
        const p = this.physics, half = this.terrain.half + 6;
        this.bodies.ground = p.addStaticBox([half, 1, half], [0, -1, 0]);
        for (const o of this.obstacles) {
            const hy = (o.h ?? 3) / 2;
            this.bodies[`obs${this.obstacles.indexOf(o)}`] = p.addStaticBox([o.hx, hy, o.hz], [o.x, hy, o.z]);
        }
    }
    /** Rocks (level.rocks) and concrete blocks (level.blocks) are dynamic Jolt boxes sitting on the flat physics ground. */
    _buildProps() {
        const p = this.physics;
        for (const r of this.level.rocks ?? []) { const hs = r.s / 2; this.rocks.push({ h: p.addDynamicBox([hs, hs * 0.8, hs], [r.x, hs * 0.8, r.z], [0, 0, 0, 1], { friction: 0.9, linearDamping: 0.4, angularDamping: 2 }), half: [hs, hs * 0.8, hs], spawn: [r.x, hs * 0.8, r.z] }); }
        for (const b of this.level.blocks ?? []) { const half = [1.0, 0.5, 0.5]; this.blocks.push({ h: p.addDynamicBox(half, [b.x, b.y ?? 0.5, b.z], [0, 0, 0, 1], { friction: 0.9, linearDamping: 0.3, angularDamping: 6 }), half, spawn: [b.x, b.y ?? 0.5, b.z] }); }
    }
    _updateProps() {
        const P = this.physics;
        for (const o of [...this.rocks, ...this.blocks]) { const q = P.position(o.h); if (q[1] < -2 || Math.abs(q[0]) > this.terrain.half + 6 || Math.abs(q[2]) > this.terrain.half + 6) { P.teleport(o.h, o.spawn); P.setVelocity(o.h, [0, 0, 0]); } }
    }
    _buildMachineBodies() { for (const m of this.machines) m.buildBodies?.(this.physics); }
    _syncBodies(dt) { for (const m of this.machines) m.syncBodies?.(this.physics, dt); }

    // ---- soil clumps --------------------------------------------------------------------------------------
    spawnClump(x, y, z, volume) {
        if (this.clumps.length >= 260) this._settleOldest();
        const r = clumpRadius(volume);
        const h = this.physics.addClump([x, y, z], Math.round(r * 100) / 100);
        this.clumps.push({ h, volume, rest: 0, born: this.time, state: 'air' });
        this.events.push({ type: 'pour', x, y, z });
    }
    _settleOldest() {
        const c = this.clumps.shift();
        const p = this.physics.position(c.h);
        this.terrain.deposit(p[0], p[2], 1.0, c.volume);
        this.physics.releaseClump(c.h);
    }
    loadOf(truck) { return this.clumps.reduce((s, c) => { const p = this.physics.position(c.h); return s + (truck.bedContains(p[0], p[1], p[2]) ? c.volume : 0); }, 0); }

    _updateClumps(dt) {
        const P = this.physics, keep = [];
        const trucks = this.machines.filter((m) => m.type === 'dumptruck');
        for (const c of this.clumps) {
            const pos = P.position(c.h), sp = P.speed(c.h);
            let remove = false;
            if (sp > 30 || Math.abs(pos[0]) > this.terrain.half + 8 || Math.abs(pos[2]) > this.terrain.half + 8) { this.stats.glitches = (this.stats.glitches ?? 0) + 1; this.stats.lost += c.volume; remove = true; }
            else if (pos[1] < -6) { this.stats.lost += c.volume; remove = true; }
            else {
                const inBed = trucks.some((t) => t.bedContains(pos[0], pos[1], pos[2], 0.15));
                c.inBed = inBed;
                c.rest = sp < 0.35 ? c.rest + dt : 0;
                if (c.rest > 0.7 && !inBed) {
                    const dz = this.zones.dump;
                    const inDump = dz && inZone(pos[0], pos[2], dz);
                    if (inDump || this.zones.extraDump?.some((z) => inZone(pos[0], pos[2], z))) { this.terrain.deposit(pos[0], pos[2], 1.1, c.volume); this.stats.delivered += c.volume; this.events.push({ type: 'deliver', volume: c.volume, x: pos[0], z: pos[2] }); remove = true; }
                    else if (c.rest > 1.4) {
                        const src = this.zones.dig;
                        const inSrc = src && inZone(pos[0], pos[2], { ...src, r: (src.r ?? 0) + 2.5 });
                        this.terrain.deposit(pos[0], pos[2], 1.0, c.volume);
                        if (!inSrc) { this.stats.spilledVolume += c.volume; this.stats.spills++; this.cost += this.level.spillFee ?? 15; this.events.push({ type: 'spill', x: pos[0], z: pos[2] }); }
                        remove = true;
                    }
                }
            }
            if (remove) P.releaseClump(c.h); else keep.push(c);
        }
        this.clumps = keep;
        for (const t of trucks) t.loadVolume = this.loadOf(t);
    }

    // ---- main step ----------------------------------------------------------------------------------------
    /** Advance by real time; runs as many fixed steps as needed. */
    advance(realDt, cap = 0.1) {
        this.acc += Math.min(realDt, cap);
        let n = 0; const max = Math.ceil(cap / STEP) + 1;
        while (this.acc >= STEP && n < max) { this.step(STEP); this.acc -= STEP; n++; }
    }

    step(dt = STEP) {
        if (this.paused) return;
        this.time += dt;
        for (const a of this.ai) a.update(dt);
        this.workers?.update(dt);
        for (const m of this.machines) { m.update(dt, this); }
        this._resolveCollisions();
        this._syncBodies(dt);
        this.physics.step(dt);
        this._updateClumps(dt); this._updateProps();
        this._collisionCooldown = Math.max(0, this._collisionCooldown - dt);
        this.mission.update(dt);
    }

    _resolveCollisions() {
        const T = this.terrain, lim = T.half - 2;
        for (const m of this.machines) { m.x = clamp(m.x, -lim, lim); m.z = clamp(m.z, -lim, lim); }
        for (let i = 0; i < this.machines.length; i++) for (let j = i + 1; j < this.machines.length; j++) {
            const a = this.machines[i], b = this.machines[j], push = obbPush(a.footprint(), b.footprint());
            if (push) {
                const fa = a.fixed ? 0 : b.fixed ? 1 : 0.5, fb = b.fixed ? 0 : a.fixed ? 1 : 0.5; a.x += push[0] * fa; a.z += push[1] * fa; b.x -= push[0] * fb; b.z -= push[1] * fb;
                if (a.speed) a.speed *= 0.2; if (b.speed) b.speed *= 0.2;
                if (this._collisionCooldown <= 0 && !a.ai && !b.ai) { this.stats.collisions++; this.cost += this.level.collisionFee ?? 25; this._collisionCooldown = 1.2; this.events.push({ type: 'bump', x: a.x, z: a.z, speed: 1 }); }
            }
        }
        for (const o of this.obstacles) for (const m of this.machines) {
            const push = obbPush(m.footprint(), { x: o.x, z: o.z, yaw: o.yaw ?? 0, hx: o.hx, hz: o.hz });
            if (push) { m.x += push[0]; m.z += push[1]; if (m.speed) m.speed *= 0.2; }
        }
    }

    /** Snapshot for UI/tests (read-only plain data). */
    snapshot() {
        return { time: this.time, active: this.activeId, cost: this.cost, stats: { ...this.stats }, clumps: this.clumps.length,
            machines: Object.fromEntries(this.machines.map((m) => [m.id, m.toJSON()])), mission: this.mission.snapshot(),
            terrainVolume: this.terrain.totalVolume(), rocks: this.rocks.map((r) => this.physics.position(r.h)), blocks: this.blocks.map((b) => this.physics.position(b.h)) };
    }
    dispose() { for (const c of this.clumps) this.physics.releaseClump(c.h); this.clumps = []; }
}
