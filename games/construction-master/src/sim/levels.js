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
