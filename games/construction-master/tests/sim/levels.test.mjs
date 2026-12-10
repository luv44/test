// Every contract flagged ready must be completed by its reference bot through controls only. Unfinished levels are listed, never counted as complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../src/sim/world.js';
import { PhysicsWorld } from '../../src/sim/physics.js';
import { LEVELS, READY_IDS } from '../../src/sim/levels.js';
import { solveLevel } from './solver.mjs';

const only = process.env.LEVEL ? process.env.LEVEL.split(',').map(Number) : null;
const probe = process.env.PROBE === '1';
const lim = Number(process.env.LIMITX || 1);        // PROBE only: multiply time/budget limits to learn the bot's real completion time                // PROBE=1: run every level (even not-ready ones) and print a table instead of asserting
let physics;

for (const level0 of LEVELS) { let level = level0;
    if (only && !only.includes(level.id)) continue;
    const ready = READY_IDS.includes(level.id);
    if (!ready && !probe) { test(`level ${level.id} "${level.name}" is NOT ready (no verified bot run yet)`, { skip: 'in development' }, () => {}); continue; }
    test(`level ${level.id} "${level.name}": reference bot completes the contract`, async () => {
        physics = await PhysicsWorld.create(); if (lim !== 1) level = { ...level, timeLimit: level.timeLimit * lim, budget: level.budget * lim };     // fresh Jolt world per level: no state leaks between sequential contracts
        const w = await World.create(level, { physics });
        const state = solveLevel(w, level), m = w.mission, r = m.result;
        const line = `L${level.id} ${level.name}: ${state} t=${w.time.toFixed(0)}/${level.timeLimit} cost=${m.cost.toFixed(0)}/${level.budget} stars=${r?.stars ?? 0} spills=${w.stats.spills} coll=${w.stats.collisions} glitches=${w.stats.glitches ?? 0}`;
        if (probe) { console.log(line); return; }
        assert.equal(state, 'won', line);
        assert.ok((w.stats.glitches ?? 0) === 0, 'no physics glitches: ' + line);
        assert.ok(r.stars >= 1, line);
        console.log('  ' + line);
    });
}
