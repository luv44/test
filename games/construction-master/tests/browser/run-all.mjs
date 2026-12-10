// Runs every browser test, prints a summary and writes test-results/browser-results.json. Exit code 1 if anything fails.
import fs from 'node:fs';
import path from 'node:path';
import { TESTS } from './suite.mjs';

const only = process.argv[2];
const results = []; let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
    if (only && !name.toLowerCase().includes(only.toLowerCase())) continue;
    const t0 = Date.now();
    try { const info = await fn(); results.push({ name, ok: true, seconds: +((Date.now() - t0) / 1000).toFixed(1), info }); console.log(`PASS  ${name}  (${((Date.now() - t0) / 1000).toFixed(1)}s)${info ? '  ' + JSON.stringify(info) : ''}`); }
    catch (e) { failed++; results.push({ name, ok: false, seconds: +((Date.now() - t0) / 1000).toFixed(1), error: e.message }); console.log(`FAIL  ${name}\n      ${e.message}`); }
}
const dir = path.resolve(import.meta.dirname, '../../test-results'); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'browser-results.json'), JSON.stringify({ date: new Date().toISOString(), passed: results.length - failed, failed, results }, null, 2));
console.log(`\n${results.length - failed}/${results.length} browser tests passed`);
process.exit(failed ? 1 : 0);
