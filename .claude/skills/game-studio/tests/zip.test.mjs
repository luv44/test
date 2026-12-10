import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { zipDirectory } from '../scripts/lib/zip.mjs';

function fixture() {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
    fs.writeFileSync(path.join(d, 'index.html'), '<html>hi</html>'.repeat(50));
    fs.mkdirSync(path.join(d, 'assets'));
    fs.writeFileSync(path.join(d, 'assets', 'a.js'), 'x'.repeat(10000));
    fs.writeFileSync(path.join(d, 'assets', 'ünï.txt'), 'unicode name');
    fs.writeFileSync(path.join(d, 'assets', 'rand.bin'), Buffer.from(Array.from({ length: 300 }, (_, i) => (i * 7919) % 256)));
    return d;
}

test('zip is valid, has index.html at root and keeps content', () => {
    const d = fixture(), z = path.join(d, '..', `t-${Date.now()}.zip`);
    const r = zipDirectory(d, z);
    assert.equal(r.files, 4);
    assert.match(execFileSync('unzip', ['-tq', z]).toString(), /No errors/);
    const names = execFileSync('unzip', ['-Z1', z]).toString().split('\n').filter(Boolean);
    assert.ok(names.includes('index.html') && names.includes('assets/a.js'));
    assert.equal(execFileSync('unzip', ['-p', z, 'assets/a.js']).toString(), 'x'.repeat(10000));
    const py = execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(sorted(z.namelist()))', z]).toString();
    assert.match(py, /^None/); assert.match(py, /ünï\.txt/);
});

test('zip output is reproducible', () => {
    const d = fixture(), a = path.join(d, '..', `a-${Date.now()}.zip`), b = path.join(d, '..', `b-${Date.now()}.zip`);
    zipDirectory(d, a); zipDirectory(d, b);
    assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)));
});
