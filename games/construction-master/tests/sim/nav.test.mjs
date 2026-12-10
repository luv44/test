// Navigation layer: grid A* backend (YouTube build) and Recast navmesh (web build), site workers and an AI-driven dump truck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../src/sim/world.js';
import { PhysicsWorld } from '../../src/sim/physics.js';
import { levelById } from '../../src/sim/levels.js';
import { createGridNav, createRecastNav, siteBlockers } from '../../src/sim/nav.js';

const level = { ...levelById(16), ai: [{ type: 'dumptruck', x: -18, z: -20, yaw: 0, loop: [[18, -20], [-18, -20]] }] };

for (const [name, make] of [['grid A*', async (l) => createGridNav(l)], ['Recast navmesh', createRecastNav]]) {
    test(`${name}: paths avoid blockers and reach the target`, async () => {
        const nav = await make(level);
        const lvl = { ...level, obstacles: [{ x: 0, z: -10, yaw: 0, hx: 1, hz: 8 }] };
        const n2 = await make(lvl);
        const p = n2.findPath(-10, -10, 10, -10);
        assert.ok(p.length >= 3, 'detours around the wall: ' + JSON.stringify(p));
        const end = p[p.length - 1]; assert.ok(Math.hypot(end[0] - 10, end[1] + 10) < 1.5, 'ends near target');
        for (let i = 0; i < p.length - 1; i++) for (let s = 0; s <= 20; s++) { const x = p[i][0] + (p[i + 1][0] - p[i][0]) * s / 20, z = p[i][1] + (p[i + 1][1] - p[i][1]) * s / 20; assert.ok(!(Math.abs(x) < 1 && z > -18 && z < -2), `segment passes through the wall at ${x},${z}`); }
        assert.ok(nav.findPath(-10, -10, 10, -10).length >= 2);
        assert.ok(siteBlockers(lvl).length >= 1);
    });
}

test('workers walk between posts and yield to machines; AI truck follows its loop without collisions counted', async () => {
    const physics = await PhysicsWorld.create();
    const nav = createGridNav(level);
    const w = await World.create(level, { physics, nav });
    assert.ok(w.workers.list.length >= 1, 'workers exist');
    assert.ok(w.machines.some((m) => m.ai), 'AI truck exists');
    assert.ok(w.playable.every((m) => !m.ai));
    const start = w.workers.list.map((k) => [k.x, k.z]), ai = w.machines.find((m) => m.ai), a0 = [ai.x, ai.z];
    for (let i = 0; i < 60 * 90; i++) w.step(1 / 60);
    const moved = w.workers.list.filter((k, i) => Math.hypot(k.x - start[i][0], k.z - start[i][1]) > 2).length;
    assert.ok(moved >= 1, 'at least one worker walked somewhere');
    assert.ok(Math.hypot(ai.x - a0[0], ai.z - a0[1]) > 8, `AI truck drove: ${ai.x.toFixed(1)},${ai.z.toFixed(1)}`);
    assert.equal(w.stats.collisions, 0);
    for (const k of w.workers.list) for (const m of w.machines) assert.ok(Math.hypot(k.x - m.x, k.z - m.z) > 0.8, 'worker is not inside a machine');
});
