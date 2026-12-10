import test from 'node:test';
import assert from 'node:assert/strict';
import { stickVector, keyAxis, mergeAxes, deadzone, clamp } from '../assets/game-studio/inputMath.js';
import { seededRandom } from '../assets/game-studio/procedural.js';

test('stickVector scales to radius and clamps at 1', () => {
    assert.deepEqual(stickVector(0, 0), { x: 0, y: 0 });
    assert.deepEqual(stickVector(40, 0, 80), { x: 0.5, y: 0 });
    const v = stickVector(300, 400, 80); assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9);
});
test('keyAxis normalises diagonals and cancels opposites', () => {
    const d = keyAxis({ right: true, down: true }); assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9);
    assert.deepEqual(keyAxis({ left: true, right: true }), { x: 0, y: 0 });
});
test('mergeAxes never exceeds unit length', () => {
    const v = mergeAxes({ x: 1, y: 0 }, { x: 1, y: 1 }, null); assert.ok(Math.hypot(v.x, v.y) <= 1 + 1e-9);
    assert.deepEqual(mergeAxes(), { x: 0, y: 0 });
});
test('deadzone and clamp', () => { assert.equal(deadzone(0.1), 0); assert.equal(deadzone(0.5), 0.5); assert.equal(clamp(5, 0, 1), 1); });
test('seededRandom is deterministic and in [0,1)', () => {
    const a = seededRandom(42), b = seededRandom(42), c = seededRandom(43);
    const xs = Array.from({ length: 5 }, a), ys = Array.from({ length: 5 }, b);
    assert.deepEqual(xs, ys); assert.ok(xs.every((n) => n >= 0 && n < 1)); assert.notEqual(c(), xs[0]);
});
