// World: owns terrain, machines, Jolt bodies and soil clumps; advances everything with a fixed step.
// Pure simulation (no DOM, no three.js) so Node tests can drive it with real control inputs.
import { Terrain } from './terrain.js';
import { PhysicsWorld, quatYawPitch } from './physics.js';
import { Excavator } from './excavator.js';
import { DumpTruck, TRUCK } from './dumptruck.js';
import { CLUMP_VOLUME, clumpRadius } from './bucket.js';
import { obbPush, fwd, inZone, clamp } from './geometry.js';
import { Mission } from './mission.js';

export const STEP = 1 / 60;
const FACTORY = { excavator: (p) => new Excavator(p), dumptruck: (p) => new DumpTruck(p) };

export class World {
    /** level: definition from levels.js. extraFactories lets later vehicle modules register themselves. */
    static async create(level, { physics } = {}) {
        const w = new World(level);
        w.physics = physics ?? await PhysicsWorld.create();
        w._buildStatics();
        w._buildMachineBodies();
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
        this.activeId = this.machines[0].id;
        this.clumps = []; this.events = [];
        this.stats = { dug: 0, delivered: 0, spilledVolume: 0, spills: 0, collisions: 0, lost: 0 };
        this.cost = 0;
        this.mission = new Mission(level, this);
        this.bodies = {};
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
    get active() { return this.byId.get(this.activeId); }
    switchTo(id) { if (this.byId.has(id)) { this.activeId = id; this.events.push({ type: 'switch', id }); return true; } return false; }
    cycleVehicle(dir = 1) {
        const i = this.machines.findIndex((m) => m.id === this.activeId);
        this.switchTo(this.machines[(i + dir + this.machines.length) % this.machines.length].id);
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
    _buildMachineBodies() {
        const p = this.physics;
        for (const m of this.machines) {
            if (m.type === 'dumptruck') {
                const B = TRUCK.bed;
                m.parts = {
                    chassis: p.addKinematicBox([TRUCK.hx - 0.2, 0.55, TRUCK.hz - 0.2], [m.x, 1.0, m.z]),
                    floor: p.addKinematicBox([B.len / 2, 0.12, B.wid / 2], [m.x, B.floorY, m.z]),
                    left: p.addKinematicBox([B.len / 2, B.wall / 2, 0.1], [m.x, B.floorY + B.wall / 2, m.z]),
                    right: p.addKinematicBox([B.len / 2, B.wall / 2, 0.1], [m.x, B.floorY + B.wall / 2, m.z]),
                    front: p.addKinematicBox([0.1, B.wall / 2 + 0.3, B.wid / 2], [m.x, B.floorY + B.wall / 2, m.z]),
                    gate: p.addKinematicBox([0.1, B.wall / 2, B.wid / 2], [m.x, B.floorY + B.wall / 2, m.z])
                };
            } else if (m.type === 'excavator') {
                m.parts = { body: p.addKinematicBox([2.3, 0.7, 1.5], [m.x, 0.9, m.z]), cab: p.addKinematicBox([1.3, 1.0, 1.2], [m.x, 2.2, m.z]) };
            }
        }
    }
    _syncBodies(dt) {
        const p = this.physics;
        for (const m of this.machines) {
            if (!m.parts) continue;
            if (m.type === 'dumptruck') {
                const B = TRUCK.bed, q = quatYawPitch(m.yaw, m.tilt), qy = quatYawPitch(m.yaw, 0), f = fwd(m.yaw);
                p.moveKinematic(m.parts.chassis, [m.x + f[0] * 0.0, 1.0, m.z + f[1] * 0.0], qy, dt);
                const put = (h, lx, ly, lz, rot) => p.moveKinematic(h, m.bedToWorld(lx, ly, lz), rot, dt);
                put(m.parts.floor, B.hingeX + B.len / 2, B.floorY, 0, q);
                put(m.parts.left, B.hingeX + B.len / 2, B.floorY + B.wall / 2, -B.wid / 2, q);
                put(m.parts.right, B.hingeX + B.len / 2, B.floorY + B.wall / 2, B.wid / 2, q);
                put(m.parts.front, B.hingeX + B.len, B.floorY + B.wall / 2 + 0.3, 0, q);
                // tailgate swings open (drops out of the way) once the bed is tilted
                put(m.parts.gate, B.hingeX, B.floorY + B.wall / 2 - m.gate * (B.wall + 0.3), 0, q);
            } else if (m.type === 'excavator') {
                const q = quatYawPitch(m.yaw), qc = quatYawPitch(m.cabYaw());
                p.moveKinematic(m.parts.body, [m.x, 0.9, m.z], q, dt);
                p.moveKinematic(m.parts.cab, [m.x, 2.2, m.z], qc, dt);
            }
        }
    }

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
        for (const m of this.machines) { m.update(dt, this); }
        this._resolveCollisions();
        this._syncBodies(dt);
        this.physics.step(dt);
        this._updateClumps(dt);
        this._collisionCooldown = Math.max(0, this._collisionCooldown - dt);
        this.mission.update(dt);
    }

    _resolveCollisions() {
        const T = this.terrain, lim = T.half - 2;
        for (const m of this.machines) { m.x = clamp(m.x, -lim, lim); m.z = clamp(m.z, -lim, lim); }
        for (let i = 0; i < this.machines.length; i++) for (let j = i + 1; j < this.machines.length; j++) {
            const a = this.machines[i], b = this.machines[j], push = obbPush(a.footprint(), b.footprint());
            if (push) {
                a.x += push[0] / 2; a.z += push[1] / 2; b.x -= push[0] / 2; b.z -= push[1] / 2;
                if (a.speed) a.speed *= 0.2; if (b.speed) b.speed *= 0.2;
                if (this._collisionCooldown <= 0) { this.stats.collisions++; this.cost += this.level.collisionFee ?? 25; this._collisionCooldown = 1.2; this.events.push({ type: 'bump', x: a.x, z: a.z, speed: 1 }); }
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
            terrainVolume: this.terrain.totalVolume() };
    }
    dispose() { for (const c of this.clumps) this.physics.releaseClump(c.h); this.clumps = []; }
}
