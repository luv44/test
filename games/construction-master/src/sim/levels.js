// Level definitions (data-driven). Slice phase: level 1 only. Further levels are added after the slice passes its gate.
const site = { size: 48, n: 64 };

const common = { timeLimit: 600, budget: 2500, reward: 1800, opCostPerSecond: 1.0, spillFee: 15, collisionFee: 25 };
const HAUL_ROUTE = [[6, 19], [-14, 19], [-15, 7]];
const container = (x, z, yaw = 0) => ({ x, z, yaw, hx: 3, hz: 1.2, h: 2.6, kind: 'container' });
const wallSlots = (cx, cz, perRow, layers, gap = 2.2) => { const out = []; for (let l = 0; l < layers; l++) for (let i = 0; i < perRow; i++) out.push({ x: cx + (i - (perRow - 1) / 2) * gap, z: cz, y: 0.5 + l }); return out; };
const pallet = (cx, cz, n, perRow = 6) => Array.from({ length: n }, (_, i) => ({ x: cx + ((i % perRow) - (perRow - 1) / 2) * 2.4, z: cz + Math.floor(i / perRow) * 1.6 }));

/** Layout A: excavator + dump truck beside a soil pile (contract 1 layout). */
const excHaul = (o) => ({ ...common, terrain: { size: 48, n: 64, noise: 0.06, mounds: [{ x: 5, z: 0, r: o.r ?? 5.2, h: o.h ?? 2.6 }] }, zones: { dig: { x: 5, z: 0, r: o.r ?? 5.2 }, dump: { x: 15, z: 14, r: 5.0 } },
    vehicles: [{ type: 'excavator', x: -2, z: 0, yaw: 0 }, { type: 'dumptruck', x: -10, z: 7.0, yaw: 0 }], obstacles: o.obstacles ?? [], objectives: [{ type: 'haul', volume: o.volume }], ...o.rest });
/** Layout B: excavator digs a trench/pit; spoil is heaped beside it. */
const excPit = (o) => ({ ...common, terrain: { size: 48, n: 64, noise: 0.03 }, zones: { dump: { x0: -2, z0: 4, x1: 12, z1: 10 } }, vehicles: [{ type: 'excavator', x: o.zone.x0 - 5.4, z: (o.zone.z0 + o.zone.z1) / 2, yaw: 0 }],
    obstacles: o.obstacles ?? [], objectives: [{ type: 'digTo', zone: o.zone, depth: o.depth, share: 0.85 }], spillFee: 0, ...o.rest });
/** Layout C: wheel loader scoops a pile into a truck, which hauls to the dump zone. */
const loaderHaul = (o) => ({ ...common, terrain: { size: 48, n: 64, noise: 0.05, mounds: [{ x: 6, z: 0, r: 5.5, h: o.h ?? 2.6 }] }, zones: { dig: { x: 6, z: 0, r: 5.5 }, dump: { x: 15, z: 14, r: 5 } },
    vehicles: [{ type: 'loader', x: -6, z: 0, yaw: 0 }, { type: 'dumptruck', x: -12, z: 6, yaw: 0 }], obstacles: o.obstacles ?? [], objectives: [{ type: 'haul', volume: o.volume }], ...o.rest });
/** Layout D: road/site preparation strip with bulldozer, roller and optional rocks. */
const strip = (o) => {
    const zone = o.zone ?? { x0: -8, z0: -3, x1: 8, z1: 3 }, objectives = [];
    if (o.rocks) objectives.push({ type: 'clearRocks', zone });
    if (o.level) objectives.push({ type: 'levelGround', zone, target: 'auto', tol: 0.1, share: 0.85 });
    if (o.compact) objectives.push({ type: 'compact', zone, level: 0.8, share: 0.9 });
    const vehicles = []; if (o.rocks || o.level) vehicles.push({ type: 'bulldozer', x: zone.x0 - 8, z: 0, yaw: 0 }); if (o.compact) vehicles.push({ type: 'roller', x: zone.x0 - 8, z: 12, yaw: 0 });
    return { ...common, terrain: { size: 48, n: 64, noise: o.level ? 0.25 : 0.03, mounds: o.level ? [{ x: 0, z: 0, r: 3, h: 0.8 }, { x: -4, z: 2, r: 2, h: 0.6 }, { x: 4, z: -2, r: 2.5, h: 0.7 }] : [] }, zones: {}, vehicles, rocks: o.rocks ?? [], obstacles: o.obstacles ?? [], objectives, ...o.rest, road: o.road ?? true, roadZone: zone };
};
/** Layout E: tower crane builds with concrete blocks (optionally after site prep with other machines). */
const build = (o) => {
    const crane = o.crane ?? { x: 0, z: 14 }, vehicles = [{ type: 'crane', x: crane.x, z: crane.z, yaw: 0 }], objectives = [];
    const slots = o.slots; const pad = o.pad;
    if (o.dig) { vehicles.push({ type: 'excavator', x: o.dig.x0 - 5.4, z: (o.dig.z0 + o.dig.z1) / 2, yaw: 0 }); objectives.push({ type: 'digTo', zone: o.dig, depth: o.digDepth ?? 0.8, share: 0.85 }); }
    if (pad) { vehicles.push({ type: 'bulldozer', x: pad.x0 - 8, z: (pad.z0 + pad.z1) / 2, yaw: 0 }); objectives.push({ type: 'levelGround', zone: pad, target: 'auto', tol: 0.1, share: 0.85 }); }
    objectives.push({ type: 'placeBlocks', slots });
    return { ...common, terrain: { size: 48, n: 64, noise: pad ? 0.2 : 0.02, mounds: pad ? [{ x: (pad.x0 + pad.x1) / 2, z: (pad.z0 + pad.z1) / 2, r: 2.5, h: 0.7 }] : [] }, zones: o.dig ? { dump: { x0: o.dig.x0 - 2, z0: o.dig.z1 + 3, x1: o.dig.x1 + 3, z1: o.dig.z1 + 9 } } : {},
        vehicles, blocks: pallet(o.pallet?.x ?? 0, o.pallet?.z ?? 20, slots.length, o.perRow ?? 6), obstacles: o.obstacles ?? [], objectives, spillFee: 0, water: o.water, ...o.rest };
};

const R1 = 'Excavation & Training', R2 = 'Material Transport', R3 = 'Road Construction', R4 = 'Residential Construction', R5 = 'Bridge Construction', R6 = 'Commercial Projects';
const rocks3 = [{ x: -4, z: 0.6, s: 1.0 }, { x: 1.5, z: -1.2, s: 1.2 }, { x: 5.5, z: 1.0, s: 0.9 }];
const rocks5 = [...rocks3, { x: -6.5, z: -1.4, s: 1.1 }, { x: 3.5, z: 1.6, s: 1.0 }];
const AMBIENT_TRUCK = [{ type: 'dumptruck', x: -18, z: -20, yaw: 0, loop: [[18, -20], [-18, -20]] }];
const L = (id, name, region, blurb, base, extra = {}) => ({ id, name, region, blurb, ...base, ...(id % 5 === 1 && id > 5 ? { ai: AMBIENT_TRUCK } : {}), ...extra });

export const LEVELS = [
    L(1, 'First Dig', R1, 'Dig soil with the excavator and haul it away in the dump truck.', excHaul({ volume: 10 }), { tutorial: 'basic' }),
    L(2, 'Trench Work', R2 && R1, 'Dig a straight utility trench to the marked depth. Heap the spoil beside it.', excPit({ zone: { x0: 2, z0: -1.4, x1: 9, z1: 1.4 }, depth: 0.8 }), { reward: 2200, budget: 2800, timeLimit: 720 }),
    L(3, 'Foundation Pit', R1, 'Excavate a deeper foundation pit. Creep the excavator forward as you go.', excPit({ zone: { x0: 2, z0: -1.7, x1: 9, z1: 1.7 }, depth: 1.0 }), { reward: 2800, budget: 3200, timeLimit: 900 }),
    L(4, 'Pond Excavation', R1, 'More soil and a tighter deadline. Watch your spills.', excHaul({ volume: 14, h: 3.0, r: 5.6, obstacles: [container(-14, -9), container(13, -9, 0)] }), { reward: 3000, timeLimit: 1020, budget: 2500 }),
    L(5, 'Training Graduation', R1, 'The final test: a big haul against the clock.', excHaul({ volume: 18, h: 3.4, r: 6.0, obstacles: [container(-14, -9), container(13, -9, 0)] }), { reward: 3600, timeLimit: 700, budget: 2800 }),
    L(6, 'Gravel Run', R2, 'Meet the wheel loader. Scoop the pile into the truck and haul it away.', loaderHaul({ volume: 9 }), { reward: 3000, timeLimit: 930, budget: 2400 }),
    L(7, 'Sand Shuttle', R2, 'A bigger pile and a longer day.', loaderHaul({ volume: 12 }), { reward: 3300, timeLimit: 930, budget: 2300 }),
    L(8, 'Quarry Loop', R2, 'Keep the truck moving between loader and dump site.', loaderHaul({ volume: 15, h: 3.0, obstacles: [container(-14, -9), container(13, -9, 0)] }), { reward: 3700, timeLimit: 990, budget: 2500 }),
    L(9, 'Two-Truck Convoy', R2, 'Large haul, tight budget. Plan every trip.', loaderHaul({ volume: 18, h: 3.2 }), { reward: 4200, timeLimit: 850, budget: 3000 }),
    L(10, 'Night Shift Haul', R2, 'The biggest haul yet.', loaderHaul({ volume: 22, h: 3.4 }), { reward: 4800, timeLimit: 950, budget: 3400 }),
    L(11, 'Access Road', R3, 'Level the road bed with the bulldozer. Set the blade height and drive across the strip.', strip({ level: true }), { reward: 4500, timeLimit: 300, budget: 1500 }),
    L(12, 'Compacted Base', R3, 'The ground is level, now compact the surface with the road roller.', strip({ compact: true }), { reward: 4500, timeLimit: 1380, budget: 1500 }),
    L(13, 'Grading the Lane', R3, 'Level, then compact: a complete road base.', strip({ level: true, compact: true }), { reward: 5200, timeLimit: 1200, budget: 2400 }),
    L(14, 'Village Bypass', R3, 'Clear the boulders from the route, then level it.', strip({ rocks: rocks3, level: true }), { reward: 5600, timeLimit: 300, budget: 1500 }),
    L(15, 'Highway Section', R3, 'Clear, level and compact a long section.', strip({ rocks: rocks5, level: true, compact: true, zone: { x0: -10, z0: -3, x1: 10, z1: 3 } }), { reward: 7000, timeLimit: 1860, budget: 3800 }),
    L(16, 'House Foundation', R4, 'Meet the tower crane. Lift concrete blocks into the outlined footing.', build({ slots: wallSlots(0, 3, 4, 1) }), { reward: 5400, timeLimit: 300, budget: 1500 }),
    L(17, 'Raising Walls', R4, 'Stack a two-course wall.', build({ slots: wallSlots(0, 3, 4, 2) }), { reward: 6000, timeLimit: 390, budget: 1500 }),
    L(18, 'Cul-de-sac', R4, 'Level the building pad first, then set the footings.', build({ pad: { x0: -6, z0: -4, x1: 6, z1: 4 }, slots: wallSlots(0, 0, 4, 1), crane: { x: 0, z: 14 } }), { reward: 7000, timeLimit: 420, budget: 1500 }),
    L(19, 'Duplex Build', R4, 'Dig the basement, then build the walls.', build({ dig: { x0: 2, z0: -1.4, x1: 9, z1: 1.4 }, digDepth: 0.8, crane: { x: 0, z: 18 }, pallet: { x: 0, z: 24 }, slots: wallSlots(5, -8, 4, 2) }), { reward: 7800, timeLimit: 1500, budget: 5000 }),
    L(20, 'Housing Estate', R4, 'A bigger structure: three courses of blocks.', build({ slots: wallSlots(0, 3, 4, 3) }), { reward: 8000, timeLimit: 600, budget: 1500 }),
    L(21, 'Creek Crossing', R5, 'Place the first bridge piers on the creek bank.', build({ slots: wallSlots(0, 3, 3, 2, 3.0), water: { x0: -9, z0: -2, x1: 9, z1: 8 } }), { reward: 8000, timeLimit: 300, budget: 1500 }),
    L(22, 'Pier Placement', R5, 'Taller piers and more of them.', build({ slots: wallSlots(0, 3, 3, 3, 3.0), water: { x0: -9, z0: -2, x1: 9, z1: 8 } }), { reward: 9000, timeLimit: 450, budget: 1500 }),
    L(23, 'Deck Lifting', R5, 'Lift the deck blocks on top of the piers.', build({ slots: [...wallSlots(0, 3, 3, 3, 3.0), ...wallSlots(0, 3, 3, 1, 3.0).map((s) => ({ ...s, y: 3.5 }))], water: { x0: -9, z0: -2, x1: 9, z1: 8 } }), { reward: 10000, timeLimit: 600, budget: 1500 }),
    L(24, 'River Span', R5, 'Level the abutment, then build the piers.', build({ pad: { x0: -6, z0: -4, x1: 6, z1: 4 }, slots: wallSlots(0, 0, 3, 3, 3.0), water: { x0: -12, z0: 6, x1: 12, z1: 14 } }), { reward: 11000, timeLimit: 690, budget: 1500 }),
    L(25, 'Approach Road', R5, 'Compact the approach road and complete the viaduct.', { ...build({ slots: wallSlots(0, 3, 4, 3, 3.0), water: { x0: -9, z0: -2, x1: 9, z1: 8 } }), }, { reward: 12000, timeLimit: 600, budget: 1500 }),
    L(26, 'Warehouse Pad', R6, 'Prepare the pad and raise the warehouse frame.', build({ pad: { x0: -6, z0: -4, x1: 6, z1: 4 }, slots: wallSlots(0, 0, 4, 2) }), { reward: 12000, timeLimit: 870, budget: 1700 }),
    L(27, 'Strip Mall', R6, 'A wider footprint: more blocks, more time pressure.', build({ slots: wallSlots(0, 3, 6, 2) }), { reward: 13000, timeLimit: 600, budget: 1500 }),
    L(28, 'Office Block', R6, 'Dig, then build a tall block.', build({ dig: { x0: 2, z0: -1.4, x1: 9, z1: 1.4 }, digDepth: 0.8, crane: { x: 0, z: 18 }, pallet: { x: 0, z: 24 }, slots: wallSlots(5, -8, 4, 3) }), { reward: 14000, timeLimit: 2100, budget: 7000 }),
    L(29, 'Logistics Hub', R6, 'Pad, then a long building.', build({ pad: { x0: -6, z0: -4, x1: 6, z1: 4 }, slots: wallSlots(0, 0, 6, 2) }), { reward: 15000, timeLimit: 840, budget: 1700 }),
    L(30, 'Grand Tower', R6, 'The finale: a four-course tower on a prepared pad.', build({ pad: { x0: -6, z0: -4, x1: 6, z1: 4 }, slots: wallSlots(0, 0, 4, 4) }), { reward: 20000, timeLimit: 1020, budget: 2100 })
];

/** Levels whose reference bot run is verified by tests/sim/levels.test.mjs. Only these are playable in the UI. */
export const READY_IDS = [1, 2, 3, 4, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 29, 30];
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
export const CATALOG = PLAN.flatMap(([region, names], r) => names.map((name, i) => ({ id: r * 5 + i + 1, name, region, ready: READY_IDS.includes(r * 5 + i + 1) })));
export const REGIONS = PLAN.map(([r]) => r);

/** Free-play: no objectives, no limits. Only machines that are implemented and tested are offered (excavator + dump truck for now). */
export const SANDBOX = {
    id: 0, name: 'Free-Play Sandbox', region: 'Sandbox', sandbox: true, blurb: 'Dig, haul and dump with no time or budget.',
    terrain: { size: 48, n: 64, noise: 0.08, mounds: [{ x: 5, z: 0, r: 6, h: 2.8 }, { x: -8, z: -12, r: 4, h: 1.8 }] },
    zones: { dump: { x: 15, z: 14, r: 5.0 } },
    vehicles: [{ type: 'excavator', x: -2, z: 0, yaw: 0 }, { type: 'dumptruck', x: -10, z: 7, yaw: 0 }, { type: 'loader', x: 4, z: 12, yaw: 0 }, { type: 'bulldozer', x: -14, z: -8, yaw: 0 }, { type: 'roller', x: -14, z: -14, yaw: 0 }, { type: 'crane', x: -16, z: 16, yaw: 0 }],
    blocks: pallet(-16, 21, 6, 3), rocks: [{ x: 10, z: -10, s: 1.0 }, { x: 12, z: -8, s: 0.9 }],
    obstacles: [], objectives: [], timeLimit: 1e9, budget: 1e9, reward: 0, opCostPerSecond: 0, spillFee: 0, collisionFee: 0
};
