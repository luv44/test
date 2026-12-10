// Mechanic-level tests: each new machine is exercised on a small purpose-built level before it is used in real contracts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../src/sim/world.js';
import { PhysicsWorld } from '../../src/sim/physics.js';
import { run } from './bots.mjs';
import { levelZone, compactZone, pushRocksOut, placeBlocks, over, craneMoveTo } from './bots2.mjs';

let physics; const phys = async () => { physics ??= await PhysicsWorld.create(); physics.clearAll(); return physics; };
const base = { terrain: { size: 48, n: 64 }, zones: {}, obstacles: [], timeLimit: 900, budget: 99999, reward: 1000, opCostPerSecond: 0, spillFee: 0, collisionFee: 0 };
const mk = async (extra) => World.create({ id: 99, name: 't', ...base, ...extra }, { physics: await phys() });

test('bulldozer levels uneven ground by cutting high spots and filling hollows (volume conserved)', async () => {
    const zone = { x0: -6, z0: -4, x1: 6, z1: 4 };
    const w = await mk({ terrain: { size: 48, n: 64, noise: 0.25, mounds: [{ x: 0, z: 0, r: 3, h: 0.8 }, { x: -4, z: 2, r: 2, h: 0.6 }, { x: 4, z: -2, r: 2.5, h: 0.7 }] }, vehicles: [{ type: 'bulldozer', x: -14, z: 0, yaw: 0 }], objectives: [{ type: 'levelGround', zone, target: 'auto', tol: 0.1, share: 0.9 }] });
    const T = w.mission.objectives[0].target, dz = w.byId.get('bulldozer'), before = w.terrain.zoneStats(zone, T, 0.1), v0 = w.terrain.totalVolume() + dz.carry;
    assert.ok(before.withinTol < 0.75, `starts uneven (${before.withinTol})`);
    levelZone(w, dz, zone, T, { passes: 4 });
    const after = w.terrain.zoneStats(zone, T, 0.1);
    assert.ok(w.mission.state === 'won' || after.withinTol >= 0.9, `levelled (${after.withinTol.toFixed(2)}) state ${w.mission.state}`);
    assert.ok(Math.abs(w.terrain.totalVolume() + dz.carry - v0) < 1e-6, 'soil conserved');
});

test('road roller compacts the surface in passes; one pass is not enough', async () => {
    const zone = { x0: -8, z0: -3, x1: 8, z1: 3 };
    const w = await mk({ terrain: { size: 48, n: 64 }, vehicles: [{ type: 'roller', x: -16, z: 0, yaw: 0 }], objectives: [{ type: 'compact', zone, level: 0.8, share: 0.9 }] });
    const ro = w.byId.get('roller'); ro.controls.throttle = 1; run(w, 4); ro.controls.throttle = 0; run(w, 1);
    assert.ok(w.terrain.shareCompacted(zone, 0.8) < 0.3, 'a short drive does not compact the zone');
    compactZone(w, ro, zone);
    assert.equal(w.mission.state, 'won', `compacted ${w.terrain.shareCompacted(zone, 0.8).toFixed(2)}`);
});

test('bulldozer pushes rocks (Jolt bodies) out of the work area', async () => {
    const zone = { x0: -6, z0: -3, x1: 6, z1: 3 };
    const w = await mk({ vehicles: [{ type: 'bulldozer', x: -14, z: 0, yaw: 0 }], rocks: [{ x: -3, z: 0.5, s: 1.0 }, { x: 2, z: -1, s: 1.2 }], objectives: [{ type: 'clearRocks', zone }] });
    pushRocksOut(w, w.byId.get('bulldozer'), zone);
    assert.equal(w.mission.state, 'won', 'rocks cleared: ' + JSON.stringify(w.mission.snapshot().objectives));
});

test('tower crane lifts concrete blocks with the hook and stacks them in slots', async () => {
    const slots = [{ x: 8, z: 0, y: 0.5 }, { x: 10.2, z: 0, y: 0.5 }, { x: 8, z: 0, y: 1.5 }];
    const w = await mk({ vehicles: [{ type: 'crane', x: 0, z: 0, yaw: 0 }], blocks: [{ x: 5, z: 6 }, { x: 5, z: 8.5 }, { x: 7.5, z: 7 }], objectives: [{ type: 'placeBlocks', slots }] });
    const c = w.byId.get('crane');
    // hook must be at the block to grab: far away it must not attach
    craneMoveTo(w, c, -8, 0, 6); c.controls.grab = 1; run(w, 0.1); c.controls.grab = 0; assert.ok(!c.attached, 'nothing to grab far from the blocks');
    placeBlocks(w, c, w.mission.objectives[0]);
    run(w, 2);
    assert.equal(w.mission.state, 'won', 'placed: ' + JSON.stringify(w.mission.snapshot().objectives));
});

test('wheel loader digs a pile, dumps into the truck bed; truck hauls it to the dump zone', async () => {
    const { loaderHaulMission } = await import('./bots2.mjs');
    const w = await mk({ terrain: { size: 48, n: 64, noise: 0.05, mounds: [{ x: 6, z: 0, r: 5.5, h: 2.6 }] }, zones: { dig: { x: 6, z: 0, r: 5.5 }, dump: { x: 15, z: 14, r: 5 } },
        vehicles: [{ type: 'loader', x: -6, z: 0, yaw: 0 }, { type: 'dumptruck', x: -12, z: 8, yaw: 0 }], objectives: [{ type: 'haul', volume: 9 }] });
    loaderHaulMission(w, { route: [[6, 19], [-14, 19], [-15, 6]] });
    assert.equal(w.mission.state, 'won', `delivered ${w.stats.delivered.toFixed(2)} in ${w.time.toFixed(0)}s, spills ${w.stats.spills}, glitches ${w.stats.glitches ?? 0}`);
    assert.ok(w.stats.spilledVolume < 3, 'little soil spilled');
});

test('excavator digs a trench to depth and heaps the spoil beside it', async () => {
    const { digPit } = await import('./bots2.mjs');
    const zone = { x0: 2, z0: -1.4, x1: 9, z1: 1.4 };
    const w = await mk({ terrain: { size: 48, n: 64, noise: 0.03 }, zones: { dump: { x0: -2, z0: 4, x1: 12, z1: 10 } }, vehicles: [{ type: 'excavator', x: -3.5, z: 0, yaw: 0 }], objectives: [{ type: 'digTo', zone, depth: 0.8, share: 0.85 }] });
    const v0 = w.terrain.totalVolume();
    digPit(w, w.byId.get('excavator'), zone, 0.8);
    assert.equal(w.mission.state, 'won', `pit ${w.terrain.shareBelow(zone, -0.68).toFixed(2)} in ${w.time.toFixed(0)}s`);
    const ex = w.byId.get('excavator'); assert.ok(Math.abs(w.terrain.totalVolume() + ex.bucket.volume + w.clumps.reduce((a, c) => a + c.volume, 0) - v0) < 1e-5, 'soil conserved');
});
