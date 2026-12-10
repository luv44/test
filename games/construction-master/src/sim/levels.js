// Level definitions (data-driven). Slice phase: level 1 only. Further levels are added after the slice passes its gate.
const site = { size: 48, n: 64 };

export const LEVELS = [
    {
        id: 1, name: 'First Dig', region: 'Excavation & Training', blurb: 'Dig soil with the excavator and haul it away in the dump truck.',
        terrain: { ...site, noise: 0.06, mounds: [{ x: 5, z: 0, r: 5.2, h: 2.6 }] },
        zones: { dig: { x: 5, z: 0, r: 5.2 }, dump: { x: 15, z: 14, r: 5.0 } },
        vehicles: [{ type: 'excavator', x: -2, z: 0, yaw: 0 }, { type: 'dumptruck', x: -10, z: 7.0, yaw: 0 }],
        obstacles: [],
        objectives: [{ type: 'haul', volume: 10 }],
        timeLimit: 600, budget: 2500, reward: 1800, opCostPerSecond: 1.0, spillFee: 15, collisionFee: 25,
        tutorial: 'basic'
    }
];

export const levelById = (id) => LEVELS.find((l) => l.id === id);

/** All 30 planned contracts in order. `ready` is true only when the level exists in LEVELS (implemented AND covered by tests). */
const PLAN = [
    ['Excavation & Training', ['First Dig', 'Trench Work', 'Foundation Pit', 'Pond Excavation', 'Training Graduation']],
    ['Material Transport', ['Gravel Run', 'Sand Shuttle', 'Quarry Loop', 'Two-Truck Convoy', 'Night Shift Haul']],
    ['Road Construction', ['Access Road', 'Grading the Lane', 'Compacted Base', 'Village Bypass', 'Highway Section']],
    ['Residential Construction', ['House Foundation', 'Raising Walls', 'Cul-de-sac', 'Duplex Build', 'Housing Estate']],
    ['Bridge Construction', ['Creek Crossing', 'Pier Placement', 'Deck Lifting', 'River Span', 'Suspension Approach']],
    ['Commercial Projects', ['Warehouse Pad', 'Strip Mall', 'Office Block', 'Logistics Hub', 'Grand Tower']]
];
export const CATALOG = PLAN.flatMap(([region, names], r) => names.map((name, i) => ({ id: r * 5 + i + 1, name, region, ready: LEVELS.some((l) => l.id === r * 5 + i + 1) })));
export const REGIONS = PLAN.map(([r]) => r);

/** Free-play: no objectives, no limits. Only machines that are implemented and tested are offered (excavator + dump truck for now). */
export const SANDBOX = {
    id: 0, name: 'Free-Play Sandbox', region: 'Sandbox', sandbox: true, blurb: 'Dig, haul and dump with no time or budget.',
    terrain: { size: 48, n: 64, noise: 0.08, mounds: [{ x: 5, z: 0, r: 6, h: 2.8 }, { x: -8, z: -12, r: 4, h: 1.8 }] },
    zones: { dump: { x: 15, z: 14, r: 5.0 } },
    vehicles: [{ type: 'excavator', x: -2, z: 0, yaw: 0 }, { type: 'dumptruck', x: -10, z: 7, yaw: 0 }],
    obstacles: [], objectives: [], timeLimit: 1e9, budget: 1e9, reward: 0, opCostPerSecond: 0, spillFee: 0, collisionFee: 0
};
