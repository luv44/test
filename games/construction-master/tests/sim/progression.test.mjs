// Level numbering and progression: 25 contracts numbered 1..25 in order, each unlocked only by a star on the previous one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, CATALOG, REGIONS, levelById } from '../../src/sim/levels.js';
import { defaultSave, applyResult, isUnlocked, sanitizeSave } from '../../src/sim/economy.js';

test('exactly 25 levels, ids 1..25 in order, names unique, catalogue matches', () => {
    assert.equal(LEVELS.length, 25);
    LEVELS.forEach((l, i) => assert.equal(l.id, i + 1));
    assert.equal(new Set(LEVELS.map((l) => l.name)).size, 25);
    assert.deepEqual(CATALOG.map((c) => c.id), LEVELS.map((l) => l.id));
    assert.deepEqual(CATALOG.map((c) => c.name), LEVELS.map((l) => l.name));
    assert.equal(levelById(26), undefined);
    for (const r of REGIONS) assert.ok(CATALOG.some((c) => c.region === r));
});

test('original order preserved (removed 5, 9, 10, 19, 28)', () => {
    assert.deepEqual(LEVELS.map((l) => l.name), ['First Dig', 'Trench Work', 'Foundation Pit', 'Pond Excavation', 'Gravel Run', 'Sand Shuttle', 'Quarry Loop', 'Access Road', 'Compacted Base', 'Grading the Lane', 'Village Bypass', 'Highway Section', 'House Foundation', 'Raising Walls', 'Cul-de-sac', 'Housing Estate', 'Creek Crossing', 'Pier Placement', 'Deck Lifting', 'River Span', 'Approach Road', 'Warehouse Pad', 'Strip Mall', 'Logistics Hub', 'Grand Tower']);
});

test('unlock chain: only level 1 at start; each win unlocks exactly the next; no gaps', () => {
    let s = defaultSave();
    for (let n = 1; n <= 25; n++) {
        for (let k = 1; k <= 25; k++) assert.equal(isUnlocked(s, k), k <= n, `before winning ${n}, level ${k}`);
        s = applyResult(s, levelById(n), { state: 'won', stars: 1, total: 1000, time: 100 });
        assert.equal(s.progress[n].done, true);
    }
    assert.ok(LEVELS.every((l) => isUnlocked(s, l.id)));
});

test('a lost run does not unlock the next level; a saved progress record survives sanitising', () => {
    let s = applyResult(defaultSave(), levelById(1), { state: 'lost', stars: 0, total: 0, time: 50 });
    assert.equal(isUnlocked(s, 2), false);
    s = applyResult(s, levelById(1), { state: 'won', stars: 2, total: 900, time: 90 });
    const again = sanitizeSave(JSON.parse(JSON.stringify(s)));
    assert.equal(isUnlocked(again, 2), true);
    assert.equal(again.progress[1].stars, 2);
});
