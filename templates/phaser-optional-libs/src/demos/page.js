// Browser demo: loads the optional libs only on this page. Left: stack of boxes falling (side view). Right: enemy path around a wall (top view).
import { createPhysics } from '../optional/physics3d.js';
import { createNavigation, floorWithWall } from '../optional/navmesh.js';

const log = document.getElementById('log');
const side = document.getElementById('side').getContext('2d');
const top = document.getElementById('top').getContext('2d');

async function main() {
const w = await createPhysics();
w.addStaticBox([20, 1, 20], [0, -1, 0]);
const boxes = Array.from({ length: 6 }, (_, i) => w.addBox([0.5, 0.5, 0.5], [0.05 * i, 0.5 + i * 1.5, 0]));
const ball = w.addSphere(0.5, [0.2, 12, 0], { restitution: 0.3 });

const { positions, indices } = floorWithWall();
const nav = await createNavigation(positions, indices);
const start = { x: -8, y: 0, z: 0 }, goal = { x: 8, y: 0, z: 0 };
const path = nav.findPath(start, goal);
const enemy = nav.addEnemy(start);
enemy.moveTo(goal);

const S = 18;
let frames = 0;
function draw() {
    side.clearRect(0, 0, 360, 360);
    side.fillStyle = '#555'; side.fillRect(0, 340, 360, 20);
    side.fillStyle = '#e8a33d';
    for (const b of boxes) { const [x, y] = w.position(b); side.fillRect(180 + x * S - S / 2, 340 - y * S - S / 2, S, S); }
    const [bx, by] = w.position(ball); side.beginPath(); side.fillStyle = '#4fc3f7'; side.arc(180 + bx * S, 340 - by * S, S / 2, 0, 7); side.fill();

    top.clearRect(0, 0, 360, 360);
    top.fillStyle = '#444'; top.fillRect(180 - 1 * S, 180 - 6 * S, 2 * S, 12 * S);
    top.strokeStyle = '#7bd88f'; top.beginPath(); path.forEach((p, i) => top[i ? 'lineTo' : 'moveTo'](180 + p.x * S, 180 + p.z * S)); top.stroke();
    const e = enemy.position(); top.fillStyle = '#ef5350'; top.beginPath(); top.arc(180 + e.x * S, 180 + e.z * S, 6, 0, 7); top.fill();
}
function tick() {
    w.step(1 / 60); nav.update(1 / 60); draw(); frames++;
    if (frames < 60 * 12) requestAnimationFrame(tick); else finish();
}
function finish() {
    const e = enemy.position();
    window.__demo = { done: true, topBoxY: w.position(boxes[5])[1], ballY: w.position(ball)[1], pathPoints: path.length,
        enemyDistanceToGoal: Math.hypot(e.x - goal.x, e.z - goal.z) };
    log.textContent = JSON.stringify(window.__demo, null, 1);
}
tick();
}
main();
