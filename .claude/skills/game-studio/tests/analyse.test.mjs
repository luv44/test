import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyse } from '../scripts/analyse-concept.mjs';

const none = { opengameDir: '/nonexistent' };

test('2D match-3 -> Phaser, no optional libs', () => {
    const r = analyse('A colourful 2D match-3 candy puzzle for phones', none);
    assert.equal(r.engine, 'phaser'); assert.equal(r.dimension, '2d');
    assert.deepEqual(r.libs, { physics3d: false, nav: false });
    assert.ok(r.genres.includes('match-3'));
});

test('2D physics and chasing enemies still avoid Jolt and Recast', () => {
    const r = analyse('2D platformer with bouncing physics and enemies that chase the player', none);
    assert.deepEqual(r.libs, { physics3d: false, nav: false });
    assert.match(r.reasons.join(' '), /Arcade|Matter/);
});

test('3D stacking game needs Jolt', () => {
    const r = analyse('3D crate stacking with realistic physics and gravity', none);
    assert.equal(r.libs.physics3d, true); assert.match(r.engine, /three/i);
});

test('3D zombie horde needs Recast', () => {
    const r = analyse('3D survival where zombies chase the player with pathfinding', none);
    assert.equal(r.libs.nav, true);
});

test('explicit navmesh request enables Recast', () => {
    assert.equal(analyse('top-down game using a navmesh for guards', none).libs.nav, true);
});

test('warnings for multiplayer, ads and gambling', () => {
    const w = analyse('online multiplayer casino game with ads and login', none).warnings.join(' ');
    assert.match(w, /Networked/); assert.match(w, /Ads, purchases/); assert.match(w, /Gambling/);
});

test('suggests matching OpenGame templates from a directory', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));
    for (const id of ['candy-match', 'block-blast', 'tidebreaker', 'abc123-sv']) fs.mkdirSync(path.join(dir, id));
    const r = analyse('candy match puzzle', { opengameDir: dir });
    assert.equal(r.opengame.suggestions[0].id, 'candy-match');
    assert.equal(r.opengame.useTemplate, true);
    assert.ok(!r.opengame.suggestions.some((s) => s.id.endsWith('-sv')));
    fs.rmSync(dir, { recursive: true });
});

test('newProject command reflects chosen libs for Phaser only', () => {
    assert.match(analyse('2D runner', none).newProject, /new-project\.sh <name> --starter$/);
});
