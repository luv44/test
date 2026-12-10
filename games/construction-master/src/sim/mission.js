// Mission = contract: objectives + time limit + budget. Objectives are small, testable state machines.
import { inZone } from './geometry.js';

const OBJECTIVES = {
    /** Move `volume` m3 of soil into the dump zone (delivered = clumps resting there). */
    haul: {
        label: (o) => `Deliver ${o.volume} m³ of soil to the dump site`,
        progress: (o, w) => Math.min(1, w.stats.delivered / o.volume),
        detail: (o, w) => `${w.stats.delivered.toFixed(1)} / ${o.volume} m³`
    }
};
const pct = (v) => `${Math.round(Math.min(1, v) * 100)}%`;
Object.assign(OBJECTIVES, {
    /** Excavate a zone down to `depth` metres below the original ground (share of cells). */
    digTo: {
        label: (o) => `Excavate the marked area ${o.depth} m deep`,
        progress: (o, w) => Math.min(1, w.terrain.shareBelow(o.zone, -o.depth + 0.12) / (o.share ?? 0.85)),
        detail: (o, w) => pct(w.terrain.shareBelow(o.zone, -o.depth + 0.12) / (o.share ?? 0.85))
    },
    /** Make the zone flat at `target` height (+/- tol). Bulldozer: set the blade to the target height and drive across. */
    levelGround: {
        label: (o) => `Level the marked area to ${o.target.toFixed(1)} m`,
        progress: (o, w) => Math.min(1, w.terrain.zoneStats(o.zone, o.target, o.tol).withinTol / (o.share ?? 0.9)),
        detail: (o, w) => pct(w.terrain.zoneStats(o.zone, o.target, o.tol).withinTol / (o.share ?? 0.9))
    },
    compact: {
        label: () => 'Compact the marked surface with the roller',
        progress: (o, w) => Math.min(1, w.terrain.shareCompacted(o.zone, o.level ?? 0.8) / (o.share ?? 0.9)),
        detail: (o, w) => pct(w.terrain.shareCompacted(o.zone, o.level ?? 0.8) / (o.share ?? 0.9))
    },
    /** Push every rock out of the work zone. */
    clearRocks: {
        label: () => 'Clear all rocks from the work area',
        progress: (o, w) => { const n = Rocks.inside(o, w); o._total = Math.max(o._total ?? 0, n); return o._total ? 1 - n / o._total : 1; },
        detail: (o, w) => `${Rocks.inside(o, w)} rocks left`
    },
    /** Place concrete blocks into the outlined slots with the crane. */
    placeBlocks: {
        label: (o) => `Place ${o.slots.length} concrete blocks in the outlined slots`,
        progress: (o, w) => Blocks.filled(o, w) / o.slots.length,
        detail: (o, w) => `${Blocks.filled(o, w)} / ${o.slots.length} placed`
    }
});
const Rocks = { inside: (o, w) => w.rocks.filter((r) => { const p = w.physics.position(r.h); return inZone(p[0], p[2], o.zone); }).length };
export const Blocks = {
    /** Slots currently occupied by a resting block (each block fills at most one slot). */
    slotsFilled(o, w) {
        const P = w.physics, used = new Set(), out = [];
        const pos = w.blocks.map((b) => P.position(b.h));
        o.slots.forEach((s, si) => {
            const i = pos.findIndex((p, k) => !used.has(k) && Math.abs(p[0] - s.x) <= 0.7 && Math.abs(p[2] - s.z) <= 0.7 && Math.abs(p[1] - s.y) <= 0.45 && P.speed(w.blocks[k].h) < 0.5 && !w.machines.some((m) => m.attached === w.blocks[k]));
            if (i >= 0) { used.add(i); out.push(si); }
        });
        return out;
    },
    filled: (o, w) => Blocks.slotsFilled(o, w).length
};
export function registerObjective(type, def) { OBJECTIVES[type] = def; }

export class Mission {
    constructor(level, world) {
        this.level = level; this.world = world;
        this.objectives = level.objectives.map((o, i) => ({ ...o, index: i, done: false, progress: 0 }));
        // levelGround target 'auto' = just under the zone's mean height, so the job is feasible with the soil already on site (excess stays in the blade)
        for (const o of this.objectives) if (o.type === 'levelGround' && o.target === 'auto') o.target = Math.round((world.terrain.zoneStats(o.zone, 0, 1).mean - 0.06) * 20) / 20;
        this.state = 'running';                 // running | won | failed
        this.failReason = null; this.result = null;
        this.timeLimit = level.timeLimit ?? 600; this.budget = level.budget ?? 3000;
        this.sandbox = !!level.sandbox;
    }
    get elapsed() { return this.world.time; }
    get cost() { return this.world.cost + this.rentalCost + this.operatingCost; }
    get operatingCost() { return (this.level.opCostPerSecond ?? 1.0) * this.world.machines.length * this.world.time; }
    get rentalCost() { return 0; }

    update(dt = 1 / 60) {
        if (this.state !== 'running' || this.sandbox) return;
        if (this.elapsed >= this.timeLimit) return this._finish('failed', 'time');
        if (this.cost >= this.budget) return this._finish('failed', 'budget');
        this._acc = (this._acc ?? 0) + dt; if (this._acc < 0.1 && this._ran) return; this._acc = 0; this._ran = true;   // objectives are evaluated 10x per second
        for (const o of this.objectives) {
            const def = OBJECTIVES[o.type];
            if (!def) throw new Error(`objective not implemented: ${o.type}`);
            o.progress = def.progress(o, this.world);
            if (!o.done && o.progress >= 1 - 1e-6) { o.done = true; this.world.events.push({ type: 'objective', index: o.index }); }
        }
        if (this.objectives.every((o) => o.done)) return this._finish('won');
        if (this.elapsed >= this.timeLimit) return this._finish('failed', 'time');
        if (this.cost >= this.budget) return this._finish('failed', 'budget');
    }

    _finish(state, reason = null) {
        this.state = state; this.failReason = reason;
        const L = this.level, tFrac = this.elapsed / this.timeLimit, bFrac = this.cost / this.budget;
        const stars = state === 'won' ? 1 + (tFrac <= 0.7 ? 1 : 0) + (bFrac <= 0.6 ? 1 : 0) : 0;
        const timeBonus = state === 'won' ? Math.round((1 - tFrac) * (L.reward ?? 0) * 0.25) : 0;
        const budgetBonus = state === 'won' ? Math.round(Math.max(0, this.budget - this.cost) * 0.2) : 0;
        const reward = state === 'won' ? (L.reward ?? 0) : 0;
        this.result = { state, reason, stars, reward, timeBonus, budgetBonus, total: reward + timeBonus + budgetBonus,
            time: this.elapsed, cost: this.cost, spills: this.world.stats.spills, collisions: this.world.stats.collisions };
        this.world.events.push({ type: state === 'won' ? 'won' : 'failed', result: this.result });
    }

    snapshot() {
        return { state: this.state, failReason: this.failReason, timeLeft: Math.max(0, this.timeLimit - this.elapsed), budgetLeft: Math.max(0, this.budget - this.cost),
            cost: this.cost, objectives: this.objectives.map((o) => ({ label: OBJECTIVES[o.type].label(o), detail: OBJECTIVES[o.type].detail(o, this.world), progress: o.progress, done: o.done })),
            result: this.result };
    }
}

export const objectiveLabel = (o) => (OBJECTIVES[o.type] ? OBJECTIVES[o.type].label(o) : o.type);
