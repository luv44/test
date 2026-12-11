// Vertical-slice gate: excavation mission 1 (excavator + dump truck). Everything is driven through control inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, STEP } from '../../src/sim/world.js';
import { levelById } from '../../src/sim/levels.js';
import { solveArm } from '../../src/sim/ik.js';
import { Excavator } from '../../src/sim/excavator.js';
import { Terrain } from '../../src/sim/terrain.js';
import { goPose, poseAt, run, runUntil, driveTruckTo, brake, tipBed, digCycle, haulMission } from './bots.mjs';

const fresh = async (over = {}) => World.create({ ...structuredClone(levelById(1)), ...over });
const totalSoil = (w) => w.terrain.totalVolume() + w.machines.reduce((s, m) => s + (m.bucket?.volume ?? 0), 0) + w.clumps.reduce((s, c) => s + c.volume, 0) + w.stats.lost;
const parkAtLoading = async (w) => { const tr = w.byId.get('dumptruck'); driveTruckTo(w, tr, -2, 7, { radius: 0.5 }); brake(w, tr, 1.5); return tr; };
const toDumpZone = (w, tr) => { const d = w.zones.dump, ux = d.x - tr.x, uz = d.z - tr.z, l = Math.hypot(ux, uz); const ok = driveTruckTo(w, tr, d.x + ux / l * 3, d.z + uz / l * 3, { radius: 1.0 }); brake(w, tr, 2); return ok; };

test('terrain: excavate + deposit conserve volume exactly', () => {
    const t = new Terrain(); t.addMound(0, 0, 5, 2);
    const v0 = t.totalVolume(), got = t.excavate(0, 0, 0.3, 1.5, 2.0);
    assert.ok(got > 0 && got <= 2.0 + 1e-9);
    assert.ok(Math.abs(v0 - got - t.totalVolume()) < 1e-6);
    t.deposit(10, 10, 2, got);
    assert.ok(Math.abs(v0 - t.totalVolume()) < 1e-6);
});

test('excavator inverse kinematics round-trips through forward kinematics', () => {
    const ex = new Excavator();
    for (const [x, y, a] of [[6, 1.4, -100], [3.6, 0.5, -150], [7, 4, -45], [4.2, 3.6, -150]]) {
        const s = solveArm(x, y, a * Math.PI / 180); assert.ok(s, `reachable ${x},${y}`);
        ex.boomA = s.boom; ex.armA = s.arm; ex.bucketA = s.bucket;
        const j = ex.joints(); assert.ok(Math.hypot(j.tip[0] - x, j.tip[1] - y) < 1e-6);
    }
});

test('joints move independently and respect limits', async () => {
    const w = await fresh(), ex = w.byId.get('excavator');
    const before = { b: ex.boomA, a: ex.armA, k: ex.bucketA, s: ex.swing };
    ex.controls.boom = 1; run(w, 1);
    assert.ok(ex.boomA > before.b && ex.armA === before.a && ex.bucketA === before.k && ex.swing === before.s, 'only the boom moved');
    run(w, 10); assert.ok(ex.boomA <= 66 * Math.PI / 180 + 1e-9, 'boom clamps at its limit');
    ex.controls.boom = 0; ex.controls.arm = 1; run(w, 1); assert.ok(ex.armA > before.a);
    ex.controls.arm = 0; ex.controls.bucket = -1; run(w, 1); assert.ok(ex.bucketA < before.k);
    ex.controls.bucket = 0; ex.controls.swing = 1; run(w, 1); assert.ok(ex.swing > 0);
});

test('bucket does NOT fill while the cutting edge is above the ground', async () => {
    const w = await fresh(), ex = w.byId.get('excavator');
    goPose(w, ex, { ...poseAt(6.5, 3.6, -100), swing: 0 }); run(w, 2);
    assert.equal(ex.bucket.volume, 0);
});

test('digging fills the bucket and removes exactly that volume from the terrain', async () => {
    const w = await fresh(), ex = w.byId.get('excavator'), v0 = w.terrain.totalVolume();
    goPose(w, ex, { ...poseAt(6.9, 3.4, -100), swing: 0 }); goPose(w, ex, poseAt(6.4, 1.6, -100)); goPose(w, ex, poseAt(4.0, 0.5, -150));
    assert.ok(ex.bucket.volume > 0.5, `bucket ${ex.bucket.volume}`);
    assert.ok(Math.abs((v0 - w.terrain.totalVolume()) - ex.bucket.volume) < 1e-6);
});

test('a bucket held still under the surface barely digs (digging needs motion)', async () => {
    const w = await fresh(), ex = w.byId.get('excavator');
    goPose(w, ex, { ...poseAt(6.9, 3.4, -100), swing: 0 }); goPose(w, ex, poseAt(6.4, 1.6, -100));
    const after = ex.bucket.volume; run(w, 3);
    assert.ok(ex.bucket.volume - after < 0.1);
});

test('carrying soil while swinging does not spill; dumping only happens with the mouth facing down', async () => {
    const w = await fresh(), ex = w.byId.get('excavator'); await parkAtLoading(w);
    goPose(w, ex, { ...poseAt(6.9, 3.4, -100), swing: 0 }); goPose(w, ex, poseAt(6.4, 1.6, -100)); goPose(w, ex, poseAt(4.0, 0.5, -150));
    const v = ex.bucket.volume;
    goPose(w, ex, poseAt(4.2, 3.6, -150)); goPose(w, ex, { ...poseAt(6.0, 3.8, -150), swing: -Math.PI / 2 }); run(w, 1);
    assert.equal(w.clumps.length, 0); assert.ok(Math.abs(ex.bucket.volume - v) < 1e-9);
});

test('dumping over the truck bed loads it; dumping elsewhere spills and costs money', async () => {
    const w = await fresh(), ex = w.byId.get('excavator'), tr = await parkAtLoading(w);
    digCycle(w, ex); run(w, 2);
    assert.ok(tr.loadVolume > 1.0, `bed load ${tr.loadVolume}`);
    assert.equal(w.stats.spills, 0);
    // now dump on bare ground (swing 0 = no truck there)
    const cost0 = w.cost;
    goPose(w, ex, { ...poseAt(6.9, 3.4, -100), swing: 0.5 }); goPose(w, ex, poseAt(6.4, 1.6, -100)); goPose(w, ex, poseAt(4.0, 0.5, -150));
    goPose(w, ex, { ...poseAt(6.0, 3.8, -150), swing: 1.9 }); goPose(w, ex, { ...poseAt(7.0, 3.0, -45), swing: 1.9 });
    run(w, 6);
    assert.ok(w.stats.spills > 0 && w.cost > cost0, 'soil dropped outside any zone is a spill with a fee');
    assert.equal(w.stats.delivered, 0);
});

test('the load stays in the truck while driving; tipping in the dump zone delivers it', async () => {
    const w = await fresh(), ex = w.byId.get('excavator'), tr = await parkAtLoading(w);
    for (let i = 0; i < 5; i++) digCycle(w, ex);
    run(w, 2); const loaded = tr.loadVolume; assert.ok(loaded > 3, `loaded ${loaded}`);
    assert.ok(toDumpZone(w, tr), 'truck reached the dump zone');
    assert.ok(tr.loadVolume > loaded - 0.6, `load kept while driving (${tr.loadVolume} of ${loaded})`);
    assert.equal(w.stats.delivered, 0, 'nothing delivered while the bed is down');
    assert.ok(tipBed(w, tr, true), 'bed reached full tilt'); run(w, 6);
    assert.ok(tr.loadVolume < 0.3, `bed emptied (${tr.loadVolume})`);
    assert.ok(w.stats.delivered > loaded * 0.55, `delivered ${w.stats.delivered} of ${loaded}`);
    tipBed(w, tr, false); assert.ok(tr.tilt === 0);
});

test('truck rules: cannot drive fast with the bed raised, cannot tip while moving fast', async () => {
    const w = await fresh(), tr = w.byId.get('dumptruck');
    tr.controls.throttle = 1; run(w, 4); assert.ok(tr.speed > 5);
    tr.controls.tip = 1; run(w, 1); assert.equal(tr.tilt, 0, 'no tipping at speed');
    tr.controls.throttle = 0; tr.controls.tip = 1; runUntil(w, () => tr.tilt > 0.3, 8);
    tr.controls.throttle = 1; run(w, 3); assert.ok(tr.speed <= 1.51, `speed limited with bed raised (${tr.speed})`);
});

test('machines collide: no overlap and a collision fee', async () => {
    const w = await fresh(), tr = w.byId.get('dumptruck'), ex = w.byId.get('excavator');
    tr.x = ex.x - 8; tr.z = ex.z; tr.yaw = 0; tr.controls.throttle = 1;
    run(w, 5);
    assert.ok(w.stats.collisions >= 1);
    const dx = Math.abs(tr.x - ex.x), dz = Math.abs(tr.z - ex.z);
    assert.ok(dx > 2 || dz > 2, 'truck is not inside the excavator');
});

test('pausing freezes the simulation', async () => {
    const w = await fresh(); w.paused = true; const t = w.time; run(w, 2); assert.equal(w.time, t);
});

test('SLICE GATE: bot completes the excavation contract through controls only, conserving all soil', async () => {
    const w = await fresh(), initial = totalSoil(w);
    const r = haulMission(w);
    assert.equal(r.state, 'won', JSON.stringify(w.mission.snapshot()));
    const res = w.mission.result;
    assert.ok(res.time < w.level.timeLimit && res.cost < w.level.budget);
    assert.ok(res.stars >= 1 && res.total >= w.level.reward);
    assert.ok(w.stats.delivered >= 10);
    assert.ok(Math.abs(totalSoil(w) - initial) < 1e-6, `soil conserved (${totalSoil(w)} vs ${initial})`);
    assert.equal(w.stats.glitches ?? 0, 0, 'no physics glitches');
});

test('contract fails when time runs out', async () => {
    const w = await fresh({ timeLimit: 5 }); run(w, 6);
    assert.equal(w.mission.state, 'failed'); assert.equal(w.mission.failReason, 'time'); assert.equal(w.mission.result.total, 0);
});
test('contract fails when the budget is spent', async () => {
    const w = await fresh({ budget: 10 }); run(w, 8);
    assert.equal(w.mission.state, 'failed'); assert.equal(w.mission.failReason, 'budget');
});
