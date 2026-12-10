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
export function registerObjective(type, def) { OBJECTIVES[type] = def; }

export class Mission {
    constructor(level, world) {
        this.level = level; this.world = world;
        this.objectives = level.objectives.map((o, i) => ({ ...o, index: i, done: false, progress: 0 }));
        this.state = 'running';                 // running | won | failed
        this.failReason = null; this.result = null;
        this.timeLimit = level.timeLimit ?? 600; this.budget = level.budget ?? 3000;
        this.sandbox = !!level.sandbox;
    }
    get elapsed() { return this.world.time; }
    get cost() { return this.world.cost + this.rentalCost + this.operatingCost; }
    get operatingCost() { return (this.level.opCostPerSecond ?? 1.0) * this.world.machines.length * this.world.time; }
    get rentalCost() { return 0; }

    update() {
        if (this.state !== 'running' || this.sandbox) return;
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
