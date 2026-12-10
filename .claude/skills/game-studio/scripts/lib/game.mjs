import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');

/** Accept "my-game", "games/my-game" or an absolute path. */
export function resolveGame(arg) {
    if (!arg) { console.error('game name or path required'); process.exit(2); }
    const candidates = [path.resolve(arg), path.join(REPO_ROOT, 'games', arg), path.join(REPO_ROOT, arg)];
    const hit = candidates.find((c) => fs.existsSync(path.join(c, 'package.json')));
    if (!hit) { console.error(`game not found: ${arg}`); process.exit(2); }
    return hit;
}

/** Playwright is installed globally in some environments: resolve it like the repo smoke test does. */
export async function loadPlaywright() {
    const { createRequire } = await import('node:module');
    try { return createRequire(import.meta.url)('playwright'); } catch { return null; }
}
