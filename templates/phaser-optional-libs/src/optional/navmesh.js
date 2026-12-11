// Optional navmesh pathfinding (Recast Navigation, MIT). Lazy: loads only when createNavigation() is called.
// Default package entries embed the WASM, so no separate .wasm request is made.
export async function createNavigation(positions, indices, config = {}) {
    const core = await import('@recast-navigation/core');
    const { generateSoloNavMesh } = await import('@recast-navigation/generators');
    await core.init();

    const cfg = { cs: 0.25, ch: 0.2, walkableSlopeAngle: 35, walkableHeight: 8, walkableClimb: 3, walkableRadius: 2,
        maxEdgeLen: 40, maxSimplificationError: 1.3, minRegionArea: 4, mergeRegionArea: 20, maxVertsPerPoly: 6,
        detailSampleDist: 6, detailSampleMaxError: 1, ...config };
    const { success, navMesh } = generateSoloNavMesh(positions, indices, cfg);
    if (!success) throw new Error('navmesh generation failed');

    const query = new core.NavMeshQuery(navMesh);
    const halfExtents = { x: 1, y: 2, z: 1 };
    let crowd = null;

    return {
        navMesh,
        /** Shortest walkable path as [{x,y,z}], or [] when unreachable. */
        findPath(start, end) {
            const r = query.computePath(start, end, { halfExtents });
            return r.success ? r.path : [];
        },
        /** Add a steering agent (e.g. an enemy). Returns an object with moveTo / position. */
        addEnemy(pos, { radius = 0.4, height = 1.8, maxSpeed = 3, maxAcceleration = 20 } = {}) {
            crowd ??= new core.Crowd(navMesh, { maxAgents: 64, maxAgentRadius: 1 });
            const agent = crowd.addAgent(pos, { radius, height, maxSpeed, maxAcceleration });
            return { moveTo: (t) => agent.requestMoveTarget(t), position: () => agent.position() };
        },
        update: (dt) => crowd?.update(dt),
        destroy() { crowd?.destroy(); query.destroy(); navMesh.destroy(); }
    };
}

/** Test/demo helper: flat floor (size x size) with a box obstacle, as triangles. */
export function floorWithWall(size = 20, wall = { x0: -1, x1: 1, z0: -6, z1: 6, h: 3 }) {
    const h = size / 2, v = [], i = [];
    const quad = (a, b, c, d) => { const o = v.length / 3; v.push(...a, ...b, ...c, ...d); i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    quad([-h, 0, -h], [-h, 0, h], [h, 0, h], [h, 0, -h]);
    const { x0, x1, z0, z1, h: H } = wall;
    quad([x0, H, z0], [x0, H, z1], [x1, H, z1], [x1, H, z0]);                       // top
    quad([x0, 0, z0], [x0, H, z0], [x1, H, z0], [x1, 0, z0]);                       // sides
    quad([x1, 0, z1], [x1, H, z1], [x0, H, z1], [x0, 0, z1]);
    quad([x0, 0, z1], [x0, H, z1], [x0, H, z0], [x0, 0, z0]);
    quad([x1, 0, z0], [x1, H, z0], [x1, H, z1], [x1, 0, z1]);
    return { positions: new Float32Array(v), indices: new Uint32Array(i) };
}
