// Small, deterministic demonstrations. Each returns measured numbers; used by tests and the browser page.
import { createPhysics } from '../optional/physics3d.js';
import { createNavigation, floorWithWall } from '../optional/navmesh.js';

export async function gravityDemo() {
    const w = await createPhysics();
    const ball = w.addSphere(0.5, [0, 10, 0]);
    w.step(1);
    const y = w.position(ball)[1], vy = w.velocity(ball)[1];
    const g = w.gravity();
    w.destroy();
    return { gravity: g, y, vy, expectedY: 10 - 0.5 * 9.81, expectedVy: -9.81 };
}

export async function collisionDemo() {
    const w = await createPhysics();
    const floor = w.addStaticBox([20, 1, 20], [0, -1, 0]);
    const ball = w.addSphere(0.5, [0, 5, 0], { restitution: 0.2 });
    const hits = [];
    w.onContact((a, b) => hits.push([a, b]));
    w.step(3);
    const out = { hits: hits.length, involvesBall: hits.some((h) => h.includes(w.indexOf(ball))), restY: w.position(ball)[1], floorIndex: w.indexOf(floor) };
    w.destroy();
    return out;
}

export async function stackingDemo(count = 6) {
    const w = await createPhysics();
    w.addStaticBox([20, 1, 20], [0, -1, 0]);
    const boxes = Array.from({ length: count }, (_, i) => w.addBox([0.5, 0.5, 0.5], [0, 0.5 + i * 1.001, 0]));
    w.step(4);
    const ys = boxes.map((b) => w.position(b)[1]);
    const drift = Math.max(...boxes.map((b) => Math.hypot(w.position(b)[0], w.position(b)[2])));
    const asleep = boxes.every((b) => !w.isActive(b));
    w.destroy();
    return { ys, drift, asleep, topY: ys[ys.length - 1], expectedTopY: 0.5 + (count - 1) };
}

export async function pathfindingDemo() {
    const { positions, indices } = floorWithWall();
    const nav = await createNavigation(positions, indices);
    const start = { x: -8, y: 0, z: 0 }, end = { x: 8, y: 0, z: 0 };   // wall blocks the straight line
    const path = nav.findPath(start, end);
    const enemy = nav.addEnemy(start);
    enemy.moveTo(end);
    const trail = [];
    for (let i = 0; i < 60 * 12; i++) { nav.update(1 / 60); if (i % 30 === 0) trail.push(enemy.position()); }
    const p = enemy.position();
    const out = { pathLength: path.length, path, finalDistance: Math.hypot(p.x - end.x, p.z - end.z), trail, finalPos: p,
        straightLineBlocked: path.length > 2, maxAbsZ: Math.max(...path.map((q) => Math.abs(q.z))) };
    nav.destroy();
    return out;
}
