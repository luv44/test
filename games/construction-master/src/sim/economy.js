// Money, unlocks and the save schema. Saves are validated on load so older/corrupt data can never crash the game.
export const VEHICLES = {
    excavator: { name: 'Excavator', price: 0, blurb: 'Independent boom, arm and bucket. Digs and loads.' },
    dumptruck: { name: 'Dump Truck', price: 0, blurb: 'Hauls soil and materials. Hydraulic tipping bed.' },
    loader: { name: 'Wheel Loader', price: 4000, blurb: 'Scoops and carries material in its tilting bucket.' },
    bulldozer: { name: 'Bulldozer', price: 6500, blurb: 'Adjustable blade levels ground and pushes rock.' },
    roller: { name: 'Road Roller', price: 9000, blurb: 'Compacts soil and asphalt into a solid surface.' },
    crane: { name: 'Tower Crane', price: 14000, blurb: 'Rotating boom and hook lift concrete blocks.' }
};
export const RENTAL_FEE = 0.06;          // fraction of a level's reward charged per rented (unowned) machine

export function defaultSave() {
    return { v: 1, money: 0, owned: ['excavator', 'dumptruck'], progress: {}, tutorialDone: false, bestScore: 0,
        settings: { quality: 'auto', sfx: 0.8, sensitivity: 1, touch: 'auto', haptics: true, tutorialHints: true } };
}

const num = (v, d, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export function sanitizeSave(raw) {
    const d = defaultSave();
    if (!raw || typeof raw !== 'object') return d;
    const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const progress = {};
    if (raw.progress && typeof raw.progress === 'object') for (const [k, p] of Object.entries(raw.progress)) {
        const id = Number(k); if (!Number.isInteger(id) || id < 1 || id > 99 || !p || typeof p !== 'object') continue;
        progress[id] = { stars: Math.round(num(p.stars, 0, 0, 3)), best: num(p.best, 0, 0, 1e6), done: !!p.done };
    }
    const owned = Array.isArray(raw.owned) ? raw.owned.filter((id) => id in VEHICLES) : [];
    for (const id of d.owned) if (!owned.includes(id)) owned.push(id);
    return {
        v: 1, money: Math.round(num(raw.money, 0, 0, 1e9)), owned: [...new Set(owned)], progress, tutorialDone: !!raw.tutorialDone, bestScore: Math.round(num(raw.bestScore, 0, 0, 1e9)),
        settings: { quality: ['auto', 'low', 'medium', 'high'].includes(s.quality) ? s.quality : d.settings.quality, sfx: num(s.sfx, d.settings.sfx, 0, 1), sensitivity: num(s.sensitivity, 1, 0.4, 2.5),
            touch: ['auto', 'on', 'off'].includes(s.touch) ? s.touch : 'auto', haptics: s.haptics !== false, tutorialHints: s.tutorialHints !== false }
    };
}

export const isUnlocked = (save, levelId) => levelId === 1 || (save.progress[levelId - 1]?.stars ?? 0) > 0;
export const stars = (save) => Object.values(save.progress).reduce((n, p) => n + p.stars, 0);

export function rentalFee(save, level) {
    const need = [...new Set(level.vehicles.map((v) => v.type))].filter((t) => !save.owned.includes(t));
    return Math.round(need.length * RENTAL_FEE * (level.reward ?? 0));
}

/** Apply a mission result to the save: pays reward minus rental fees, records stars/best time. Returns a new save. */
export function applyResult(save, level, result) {
    const s = structuredClone(save);
    if (result.state !== 'won') return s;
    const fee = rentalFee(save, level), net = Math.max(0, result.total - fee);
    s.money += net;
    const p = s.progress[level.id] ?? { stars: 0, best: 0, done: false };
    p.stars = Math.max(p.stars, result.stars); p.done = true; p.best = p.best ? Math.min(p.best, result.time) : result.time;
    s.progress[level.id] = p;
    s.bestScore = Math.max(s.bestScore, Math.round(result.total));
    return Object.assign(s, { lastPayout: { gross: result.total, fee, net } });
}

export function buy(save, vehicleId) {
    const v = VEHICLES[vehicleId];
    if (!v || save.owned.includes(vehicleId) || save.money < v.price) return null;
    const s = structuredClone(save); s.money -= v.price; s.owned.push(vehicleId); return s;
}

/** Merge progress made this session (`local`, started from defaults) into a cloud save that arrived late. Cloud settings win. */
export function mergeSaves(cloud, local) {
    const s = structuredClone(cloud);
    s.money = Math.min(1e9, cloud.money + local.money);
    s.owned = [...new Set([...cloud.owned, ...local.owned])];
    for (const [id, p] of Object.entries(local.progress)) { const c = s.progress[id]; s.progress[id] = c ? { stars: Math.max(c.stars, p.stars), best: c.best && p.best ? Math.min(c.best, p.best) : c.best || p.best, done: c.done || p.done } : p; }
    s.tutorialDone = cloud.tutorialDone || local.tutorialDone; s.bestScore = Math.max(cloud.bestScore, local.bestScore);
    return s;
}
