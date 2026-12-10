// End-to-end: scaffold -> build -> smoke -> verify -> responsive -> package. Slow (~2 min); opt in with GAME_STUDIO_E2E=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const S = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts');
const ROOT = path.resolve(S, '../../../..');
const name = `e2e-${Date.now()}`;
const run = (cmd, args, o = {}) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'pipe', timeout: 600000, ...o }).toString();

test('full pipeline on a fresh starter project', { skip: !process.env.GAME_STUDIO_E2E, timeout: 900000 }, () => {
    try {
        run(`${S}/new-project.sh`, [name, '--starter']);
        run('npm', ['run', 'build:all'], { cwd: path.join(ROOT, 'games', name) });
        run('node', [`${S}/verify.mjs`, name, '--smoke']);
        const resp = run('node', [`${S}/responsive-test.mjs`, name, '--target', 'web']);
        assert.ok(!/FAIL/.test(resp), resp);
        run('node', [`${S}/package.mjs`, name]);
        const rel = fs.readdirSync(path.join(ROOT, 'games', name, 'release'));
        assert.ok(rel.some((f) => f.endsWith('-web.zip')) && rel.some((f) => f.endsWith('-youtube.zip')) && rel.includes('SHA256SUMS'));
    } finally {
        fs.rmSync(path.join(ROOT, 'games', name), { recursive: true, force: true });
    }
});
