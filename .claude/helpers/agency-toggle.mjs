#!/usr/bin/env node
// Park or restore The Agency (agents + agency skill). Plain renames, nothing is deleted. Start a new Claude session afterwards.
import { existsSync, renameSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const R = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = [['.agency-inactive/agents', '.claude/agents'], ['.agency-inactive/skills/agency', '.claude/skills/agency'], ['.agency-inactive/agency-config.json', '.claude/agency-config.json']];
const mode = process.argv[2], on = p => existsSync(`${R}/${p[1]}`), off = p => existsSync(`${R}/${p[0]}`);
if (mode === 'status') { console.log(P.every(on) ? 'agency: ACTIVE' : P.every(off) ? 'agency: inactive (parked in .agency-inactive/)' : 'agency: PARTIAL, check manually'); process.exit(0); }
if (!['on', 'off'].includes(mode)) { console.error('usage: on|off|status'); process.exit(2); }
for (const [parked, live] of P) { const [from, to] = mode === 'on' ? [parked, live] : [live, parked]; if (!existsSync(`${R}/${from}`)) continue; if (existsSync(`${R}/${to}`)) { console.error('refusing: target exists ' + to); process.exit(1); } mkdirSync(dirname(`${R}/${to}`), { recursive: true }); renameSync(`${R}/${from}`, `${R}/${to}`); }
console.log(`agency ${mode === 'on' ? 'restored: start a new session' : 'parked'}`);
