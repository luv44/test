import test from 'node:test';
import assert from 'node:assert/strict';
import { gravityDemo, collisionDemo, stackingDemo, pathfindingDemo } from '../src/demos/demos.js';

test('gravity: ball falls like 1/2 g t^2', async () => {
    const r = await gravityDemo();
    assert.deepEqual(r.gravity.map((n) => +n.toFixed(2)), [0, -9.81, 0]);
    assert.ok(Math.abs(r.y - r.expectedY) < 0.15, `y=${r.y}`);
    // Jolt applies small default linear damping (0.05), so vy is slightly under g*t.
    assert.ok(Math.abs(r.vy - r.expectedVy) < 0.4, `vy=${r.vy}`);
});

test('collision: ball hits floor, reports contact, rests on top', async () => {
    const r = await collisionDemo();
    assert.ok(r.hits >= 1 && r.involvesBall);
    assert.ok(Math.abs(r.restY - 0.5) < 0.05, `restY=${r.restY}`);
});

test('stacking: 6 boxes stay stacked and go to sleep', async () => {
    const r = await stackingDemo(6);
    assert.ok(Math.abs(r.topY - r.expectedTopY) < 0.1, `topY=${r.topY}`);
    assert.ok(r.drift < 0.05, `drift=${r.drift}`);
    assert.ok(r.asleep);
});

test('pathfinding: path routes around the wall and an enemy agent reaches the goal', async () => {
    const r = await pathfindingDemo();
    assert.ok(r.straightLineBlocked, `path points=${r.pathLength}`);
    assert.ok(r.maxAbsZ > 5.5, 'path must go around the wall end (|z| > 5.5)');
    assert.ok(r.finalDistance < 1.0, `finalDistance=${r.finalDistance}`);
});
