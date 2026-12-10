import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { verify } from '../scripts/verify.mjs';

const SDK = '<script src="https://www.youtube.com/game_api/v1"></script>';
const html = (head) => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">${head}</head><body></body></html>`;
const GOOD_SRC = `YouTubePlayables.firstFrameReady(); YouTubePlayables.gameReady(); YouTubePlayables.setOnPause(()=>{}); YouTubePlayables.setOnResume(()=>{});
YouTubePlayables.saveData({}); YouTubePlayables.loadData(); YouTubePlayables.sendScore(1); input.on('pointerdown', f); keyboard.addKeys('A');`;

function makeGame({ web = html('<script type="module" src="./a.js"></script>'), yt = html(SDK + '<script type="module" src="./a.js"></script>'), src = GOOD_SRC } = {}) {
    const g = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-'));
    for (const [t, h] of [['web', web], ['youtube', yt]]) { fs.mkdirSync(path.join(g, 'dist', t), { recursive: true }); fs.writeFileSync(path.join(g, 'dist', t, 'index.html'), h); }
    fs.mkdirSync(path.join(g, 'src')); fs.writeFileSync(path.join(g, 'src', 'main.js'), src);
    return g;
}
const status = (checks, id) => checks.find((c) => c.id === id)?.status;

test('a correct project has no failures', () => {
    const c = verify(makeGame());
    assert.deepEqual(c.filter((x) => x.status === 'fail'), []);
    assert.equal(status(c, 'youtube.sdk-first-script'), 'pass');
});
test('web build containing the SDK fails', () => {
    assert.equal(status(verify(makeGame({ web: html(SDK) })), 'web.no-sdk'), 'fail');
});
test('SDK not first script fails', () => {
    const c = verify(makeGame({ yt: html('<script src="./a.js"></script>' + SDK) }));
    assert.equal(status(c, 'youtube.sdk-first-script'), 'fail');
});
test('other external URLs and root-absolute paths fail', () => {
    const c = verify(makeGame({ yt: html(SDK + '<script src="https://cdn.example.com/x.js"></script><link href="/style.css">') }));
    assert.equal(status(c, 'youtube.no-other-external-urls'), 'fail');
    assert.equal(status(c, 'youtube.relative-paths'), 'fail');
});
test('missing SDK lifecycle calls fail', () => {
    const c = verify(makeGame({ src: 'console.log(1)' }));
    for (const id of ['src.firstFrameReady', 'src.gameReady', 'src.pause-resume']) assert.equal(status(c, id), 'fail');
});
test('manual certification items are never auto-passed', () => {
    const c = verify(makeGame());
    for (const id of ['cert.test-suite', 'cert.policy', 'cert.metadata', 'youtube.initial-size']) assert.equal(status(c, id), 'manual');
});
test('missing builds fail', () => {
    const g = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-')); fs.mkdirSync(path.join(g, 'src'));
    assert.equal(status(verify(g), 'web.build-exists'), 'fail');
});
