// Test bots: they play ONLY through world.setControls (the same path as keyboard/touch) and read public machine state.
import { solveArm } from '../../src/sim/ik.js';
import { STEP } from '../../src/sim/world.js';
import { wrapAngle } from '../../src/sim/geometry.js';

const D = Math.PI / 180;
export const run = (w, seconds, each) => { const n = Math.round(seconds / STEP); for (let i = 0; i < n; i++) { each?.(); w.step(STEP); } };
export function runUntil(w, cond, maxSeconds, each) {
    const n = Math.round(maxSeconds / STEP);
    for (let i = 0; i < n; i++) { if (cond()) return true; each?.(); w.step(STEP); }
    return cond();
}
const sat = (v) => Math.max(-1, Math.min(1, v));

/** Drive excavator joints towards a target pose with P control; returns true when all joints are within `tol`. */
export function armToPose(w, ex, pose, tol = 0.02) {
    const e = { swing: pose.swing !== undefined ? pose.swing - ex.swing : 0, boom: pose.boom - ex.boomA, arm: pose.arm - ex.armA, bucket: pose.bucket - ex.bucketA };
    ex.controls.swing = sat(e.swing * 4);          // positive swing control increases the swing angle
    ex.controls.boom = sat(e.boom * 4); ex.controls.arm = sat(e.arm * 4); ex.controls.bucket = sat(e.bucket * 4);
    return Math.abs(e.boom) < tol && Math.abs(e.arm) < tol && Math.abs(e.bucket) < tol && (pose.swing === undefined || Math.abs(e.swing) < tol);
}
export const stopExcavator = (ex) => Object.assign(ex.controls, { swing: 0, boom: 0, arm: 0, bucket: 0, drive: 0, turn: 0 });
export function goPose(w, ex, pose, maxSeconds = 20) {
    const ok = runUntil(w, () => armToPose(w, ex, pose), maxSeconds, () => armToPose(w, ex, pose));
    stopExcavator(ex); return ok;
}
export const poseAt = (fx, y, a3deg) => { const s = solveArm(fx, y, a3deg * D); if (!s) throw new Error(`unreachable pose ${fx},${y},${a3deg}`); return s; };
/** Like poseAt but nudges height/angle until reachable (a player would adjust the same way). */
export function poseNear(fx, y, a3deg) {
    for (const dy of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) for (const da of [0, -10, 10, -20, 20]) { const s = solveArm(fx, y + dy, (a3deg + da) * D); if (s) return s; }
    throw new Error(`no reachable pose near ${fx},${y},${a3deg}`);
}

/** Drive a truck to a point; returns true when within `radius` of target. Forward only (bots choose layouts that need no reversing). */
export function driveTruckTo(w, truck, tx, tz, { radius = 1.0, speed = 1, maxSeconds = 40 } = {}) {
    const ctl = () => {
        const dx = tx - truck.x, dz = tz - truck.z, d = Math.hypot(dx, dz);
        const want = Math.atan2(-dz, dx);                 // yaw that faces the target (forward = (cos, -sin))
        const err = wrapAngle(want - truck.yaw);
        truck.controls.steer = sat(-err * 2.2);           // steer>0 turns right (yaw decreases)
        const stopDist = (truck.speed * truck.speed) / (2 * 7);   // braking distance at ~7 m/s^2
        truck.controls.throttle = stopDist > d - radius ? -0.8 : speed * Math.min(1, 0.25 + d / 10);
        truck.controls.tip = 0;
    };
    const reached = runUntil(w, () => Math.hypot(tx - truck.x, tz - truck.z) < radius, maxSeconds, ctl);
    Object.assign(truck.controls, { throttle: 0, steer: 0 });
    return reached;
}
export function brake(w, truck, seconds = 2) { run(w, seconds, () => { truck.controls.throttle = truck.speed > 0.2 ? -1 : 0; truck.controls.tip = 0; }); truck.controls.throttle = 0; }
export function tipBed(w, truck, up, seconds = 14) {
    const ok = runUntil(w, () => (up ? truck.tilt >= 0.99 * 58 * D : truck.tilt <= 0.001), seconds, () => { truck.controls.tip = up ? 1 : -1; });
    truck.controls.tip = 0; return ok;
}

// ---- Level-1 style haul bot: excavator loads truck, truck drives to the dump zone, tips, returns. ----
let digCount = 0;
/** One dig-swing-dump cycle. The dig point is chosen from the terrain height the bot can see, like a player would. */
export function digCycle(w, ex, swingToTruck = -Math.PI / 2, pickFn = null) {
    const reaches = [6.4, 5.6, 4.8, 6.0, 5.2, 4.4], lateral = [0, 0.18, -0.18, 0.3, -0.3, 0];
    let pick = null;
    for (let tries = 0; tries < 12 && !pick; tries++) {
        const k = digCount++ % reaches.length, r = reaches[k], sw = lateral[k];
        const f = [Math.cos(ex.yaw + sw), -Math.sin(ex.yaw + sw)];
        const surf = w.terrain.heightAt(ex.x + f[0] * (r + 0.9), ex.z + f[1] * (r + 0.9));
        if (surf > 0.9) pick = { r, sw, surf };
    }
    if (pickFn) pick = pickFn(); else if (!pick) pick = { r: 5.6, sw: 0, surf: 1 };
    if (!pick) return false;
    const { r, sw, surf } = pick;
    goPose(w, ex, { ...poseNear(r + 0.5, surf + 1.4, -100), swing: sw });
    goPose(w, ex, poseNear(r, pick.y2 ?? Math.max(0.2, surf - 0.5), -100));
    goPose(w, ex, poseNear(Math.max(3.6, r - 2.2), pick.y3 ?? Math.max(0.0, surf - 1.1), -150));
    goPose(w, ex, poseAt(4.2, 3.6, -150));
    goPose(w, ex, { ...poseAt(6.0, 3.8, -150), swing: swingToTruck });
    goPose(w, ex, { ...poseAt(7.0, 4.0, -45), swing: swingToTruck });
    runUntil(w, () => ex.bucket.volume < 1e-3, 4);
    run(w, 0.6);
    goPose(w, ex, { ...poseAt(6.0, 3.8, -150), swing: swingToTruck });
    return true;
}
export function haulMission(w, { maxSeconds = 590, loadAt = [-2.0, 7.0] } = {}) {
    const ex = w.byId.get('excavator'), tr = w.byId.get('dumptruck'), dump = w.zones.dump;
    const missionOver = () => w.mission.state !== 'running';
    let trips = 0; const log = (...a) => process.env.BOT_DEBUG && console.log(`[t=${w.time.toFixed(0)}]`, ...a);
    driveTruckTo(w, tr, loadAt[0], loadAt[1], { radius: 0.5 }); brake(w, tr, 1.5);
    while (!missionOver() && w.time < maxSeconds) {
        // load until the bed holds enough (or the mission target is already covered)
        const remaining = w.level.objectives[0].volume - w.stats.delivered;
        const want = Math.min(4.9, remaining + 0.4);
        while (!missionOver() && tr.loadVolume < want && w.time < maxSeconds) digCycle(w, ex);
        goPose(w, ex, { ...poseAt(6.5, 3.2, -100), swing: 0 });
        log('loaded', tr.loadVolume.toFixed(2), 'delivered', w.stats.delivered.toFixed(2));
        if (missionOver()) break;
        // haul
        const cx = dump.x, cz = dump.z;
        const ux = cx - tr.x, uz = cz - tr.z, ul = Math.hypot(ux, uz);          // approach so the REAR (where soil falls) is over the zone
        driveTruckTo(w, tr, cx + (ux / ul) * 3.0, cz + (uz / ul) * 3.0, { radius: 1.0 }); brake(w, tr, 2);
        tipBed(w, tr, true); run(w, 5); tipBed(w, tr, false);
        trips++; log('tipped, delivered', w.stats.delivered.toFixed(2), 'spilled', w.stats.spilledVolume.toFixed(2));
        if (missionOver()) break;
        for (const wp of [[6, 19], [-14, 19], [-15, loadAt[1]]]) driveTruckTo(w, tr, wp[0], wp[1], { radius: 2.0 });
        driveTruckTo(w, tr, loadAt[0], loadAt[1], { radius: 0.5 }); brake(w, tr, 1.5);
        log('returned', tr.x.toFixed(1), tr.z.toFixed(1), 'yaw', tr.yaw.toFixed(2), 'tilt', tr.tilt.toFixed(2), 'terrain mound', w.terrain.heightAt(5, 0).toFixed(2));
    }
    return { trips, state: w.mission.state };
}
