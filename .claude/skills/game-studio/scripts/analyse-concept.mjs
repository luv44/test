#!/usr/bin/env node
// Analyse a game concept and recommend engine, optional libraries and OpenGame templates.
// Usage: analyse-concept.mjs "<concept text>" [--opengame-dir <path>]   (prints JSON)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const GENRES = {
    'match-3': /match[- ]?3|match three|candy|bejewel|gem swap/, puzzle: /puzzle|sudoku|jigsaw|sokoban|sort|merge|2048|tile|brain/,
    runner: /runner|endless run|dash|lane|dodge/, platformer: /platform|jump|hop|climb/, shooter: /shoot|shooter|gun|bullet|sniper|archer|bow|fps/,
    racing: /racing|race|drift|car|kart|moto|driving/, 'tower-defense': /tower defen[cs]e|td\b|wave defen/, tycoon: /tycoon|idle|incremental|clicker|simulation|sim\b/,
    rpg: /\brpg\b|quest|dungeon|roguelike|hero/, card: /card|solitaire|mahjong|poker/, sports: /soccer|football|golf|basketball|billiard|pool|pinball|boxing/,
    narrative: /visual novel|story|branching|narrative/, arcade: /arcade|casual|one[- ]tap|reflex|survive/
};
const SYNONYMS = { 'match-3': ['match', 'candy', 'bubble'], runner: ['run', 'dash'], platformer: ['hop', 'jump', 'parkour'], shooter: ['shoot', 'gun', 'sniper', 'archer', 'blast'],
    racing: ['drift', 'racing', 'moto', 'car'], 'tower-defense': ['td', 'defense'], tycoon: ['tycoon', 'idle'], puzzle: ['puzzle', 'sort', 'merge', 'sudoku', 'jigsaw'],
    card: ['card', 'mahjong'], sports: ['soccer', 'golf', 'billiards', 'pinball', 'basketball'], rpg: ['rpg', 'quest', 'hero'], arcade: ['arcade', 'catch', 'pop'] };

export function analyse(concept, { opengameDir } = {}) {
    const t = ` ${concept.toLowerCase()} `;
    const has = (re) => re.test(t);
    const reasons = [], warnings = [];

    const explicit3d = has(/\b3d\b|three\.?js|first[- ]person|third[- ]person|voxel|open[- ]world|webgl/);
    const dimension = explicit3d ? '3d' : '2d';

    const wantsPhysics = has(/physic|rigid|ragdoll|stack|topple|knock ?down|destruct|vehicle|bounce|gravity|throw|collision|crash/);
    const wantsPathing = has(/path ?find|nav ?mesh|a\*|chase|patrol|follow(s|ing)? the player|enemy ai|enem(y|ies) (that )?(hunt|track|navigate)|zombie|horde|rts|tower defen[cs]e|npc/);

    // Jolt: only for genuine 3D rigid-body simulation. 2D physics is covered by Phaser Arcade/Matter.
    const physics3d = dimension === '3d' && wantsPhysics;
    // Recast: only for 3D (or explicit navmesh) agent navigation. 2D grids use simple A*/steering.
    const nav = (dimension === '3d' && wantsPathing) || has(/nav ?mesh/);
    if (dimension === '2d' && wantsPhysics) reasons.push('2D physics: use Phaser Arcade (simple) or Matter (stacking/joints). Jolt is not needed.');
    if (dimension === '2d' && wantsPathing && !nav) reasons.push('2D enemy movement: use grid A* or steering; Recast is not needed.');

    let engine, pipeline;
    if (dimension === '2d') {
        engine = 'phaser'; pipeline = 'dual-target Phaser workflow (browser + YouTube Playables)';
        reasons.push('2D game: Phaser 3 is lightweight (about 1.2 MB raw, 0.31 MB gzip) and already wired for both targets.');
    } else {
        engine = 'three.js (via an OpenGame template)'; pipeline = 'OpenGame Studio template; adapt the dual-target Vite config manually';
        reasons.push('True 3D rendering needs Three.js. The automated dual-target scaffold is Phaser-only, so 3D is a manual adaptation.');
        warnings.push('3D builds are heavier; check the YouTube Playables size limits early.');
    }
    if (physics3d) reasons.push('3D rigid-body physics requested: add Jolt Physics (adds ~0.93 MB gzip, lazy-loaded).');
    if (nav) reasons.push('Navmesh agents requested: add Recast Navigation (adds ~0.22 MB gzip, lazy-loaded).');
    if (!physics3d && !nav) reasons.push('No 3D physics or navmesh needed: build without the optional libraries.');

    if (has(/multiplayer|online|co-?op online|pvp|leaderboard server|chat/)) warnings.push('Networked features are out of scope for a self-contained Playables build; use single-player or local-only play.');
    if (has(/\bads?\b|advert|in[- ]app|purchase|iap|payment|login|sign[- ]in|account/)) warnings.push('Ads, purchases, accounts and external sign-in are not available in the standalone-friendly build; confirm YouTube Playables policy before including them.');
    if (has(/real[- ]money|gambl|betting|casino/)) warnings.push('Gambling-style mechanics likely violate store/platform policy.');

    const genres = Object.entries(GENRES).filter(([, re]) => re.test(t)).map(([g]) => g);
    const genre = genres[0] ?? 'arcade';

    // OpenGame templates: score template ids against concept words + genre synonyms.
    const dir = opengameDir ?? path.resolve(HERE, '../../../../opengame/templates/games');
    const suggestions = [];
    if (fs.existsSync(dir)) {
        const words = new Set([...t.split(/[^a-z0-9]+/).filter((w) => w.length >= 4), ...genres.flatMap((g) => SYNONYMS[g] ?? [])]);
        for (const id of fs.readdirSync(dir)) {
            if (/-sv$/.test(id)) continue;                       // unnamed hash ids
            const parts = id.split('-');
            const score = parts.filter((p) => words.has(p)).length;
            if (score > 0) suggestions.push({ id, score, path: `opengame/templates/games/${id}` });
        }
        suggestions.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    }
    const useOpenGame = suggestions.length > 0 && suggestions[0].score >= 2;
    reasons.push(useOpenGame
        ? `OpenGame template "${suggestions[0].id}" matches closely: inspect it for mechanics, then write ORIGINAL code, art and audio (do not copy assets or branding).`
        : 'No close OpenGame match: start from the Phaser starter and design original gameplay.');

    return {
        concept, dimension, genre, genres, engine, pipeline,
        libs: { physics3d, nav },
        controls: ['desktop: arrows/WASD + SPACE', 'mobile: touch drag stick + second-finger action'],
        opengame: { useTemplate: useOpenGame, suggestions: suggestions.slice(0, 5) },
        newProject: engine === 'phaser'
            ? `.claude/skills/game-studio/scripts/new-project.sh <name> --starter${physics3d ? ' --physics' : ''}${nav ? ' --nav' : ''}`
            : 'manual: remix an OpenGame template, then reuse playables-workflow/ packaging',
        reasons, warnings
    };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const i = args.indexOf('--opengame-dir');
    const opengameDir = i >= 0 ? args.splice(i, 2)[1] : undefined;
    const concept = args.join(' ').trim();
    if (!concept) { console.error('usage: analyse-concept.mjs "<concept>" [--opengame-dir <path>]'); process.exit(2); }
    console.log(JSON.stringify(analyse(concept, { opengameDir }), null, 2));
}
