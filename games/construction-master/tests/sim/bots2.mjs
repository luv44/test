// Bots for the other machines. Like bots.mjs they play ONLY through controls and read public machine/terrain/mission state.
import { STEP } from '../../src/sim/world.js';
import { wrapAngle, fwd } from '../../src/sim/geometry.js';
import { runUntil, run } from './bots.mjs';

const sat = (v) => Math.max(-1, Math.min(1, v));
const D = Math.PI / 180;
export const over = (w) => w.mission.state !== 'running';

/** Drive any wheeled (throttle/steer) or tracked (drive/turn) machine towards a point; forward only. */
export function driveGen(w, m, tx, tz, { radius = 1.0, speed = 1, maxSeconds = 60 } = {}) {
    const tracked = 'drive' in m.controls;
    const ctl = () => {
        const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), err = wrapAngle(Math.atan2(-dz, dx) - m.yaw);
        if (tracked) { m.controls.turn = sat(err * 3); m.controls.drive = Math.abs(err) > 0.5 ? 0 : speed * Math.min(1, 0.3 + d / 4); }
        else {
            m.controls.steer = sat(-err * 2.2);
            const stop = (m.speed * m.speed) / (2 * 6);
            m.controls.throttle = stop > d - radius ? -0.8 : speed * Math.min(1, 0.25 + d / 8);
        }
    };
    const ok = runUntil(w, () => Math.hypot(tx - m.x, tz - m.z) < radius || over(w), maxSeconds, ctl);
    stop(m); return ok;
}
export function stop(m) { for (const k of Object.keys(m.controls)) m.controls[k] = 0; }
export function brakeGen(w, m, seconds = 1.2) { run(w, seconds, () => { if ('throttle' in m.controls) m.controls.throttle = m.speed > 0.2 ? -1 : m.speed < -0.2 ? 1 : 0; else m.controls.drive = 0; }); stop(m); }
/** Rotate in place to a heading (tracked: turn, wheeled: pivot assist). */
export function faceYaw(w, m, yaw, maxSeconds = 12) {
    const tracked = 'drive' in m.controls;
    runUntil(w, () => Math.abs(wrapAngle(yaw - m.yaw)) < 0.04 || over(w), maxSeconds, () => { const e = wrapAngle(yaw - m.yaw); if (tracked) { m.controls.turn = sat(e * 3); m.controls.drive = 0; } else { m.controls.steer = sat(-e * 3); m.controls.throttle = 0; } });
    stop(m);
}
/** Drive straight along the current heading (forward or reverse) for `dist` metres, holding the heading. */
export function straight(w, m, dist, { speed = 1, maxSeconds = 40 } = {}) {
    const sx = m.x, sz = m.z, dir = Math.sign(dist), yaw0 = m.yaw;
    runUntil(w, () => Math.hypot(m.x - sx, m.z - sz) >= Math.abs(dist) || over(w), maxSeconds, () => {
        const ct = Math.sin(yaw0) * (m.x - sx) + Math.cos(yaw0) * (m.z - sz);          // cross-track error (right of the lane line > 0)
        const e = wrapAngle(yaw0 - m.yaw) + Math.max(-0.5, Math.min(0.5, dir * ct * 0.25));
        if ('drive' in m.controls) { m.controls.drive = dir * speed; m.controls.turn = sat(e * 3); } else { m.controls.throttle = dir * speed; m.controls.steer = sat(-e * 3) * dir; }
    });
    stop(m);
}

// ------------------------------------------------------------------ bulldozer
export function setBlade(w, dz, y) { runUntil(w, () => Math.abs(dz.bladeY - y) < 0.03, 6, () => { dz.controls.blade = sat((y - dz.bladeY) * 6); }); dz.controls.blade = 0; }
/** Level a rect zone: blade at the target height, parallel lanes. Reverse (blade raised) back to the start of each lane. */
export function levelZone(w, dz, zone, target, { passes = 4 } = {}) {
    const lane = 2.6;
    for (let p = 0; p < passes && !over(w); p++) {
        const dir = p % 2 ? -1 : 1;           // alternate directions so soil can be carried both ways
        const xs = dir > 0 ? zone.x0 - 3.5 : zone.x1 + 3.5, xe = dir > 0 ? zone.x1 + 1.2 : zone.x0 - 1.2, xin = dir > 0 ? zone.x0 - 0.8 : zone.x1 + 0.8;
        for (let z = zone.z0 + 0.8; z <= zone.z1 + 1.2 && !over(w); z += lane) {
            setBlade(w, dz, 0.9); driveGen(w, dz, xs, z, { radius: 0.5 }); faceYaw(w, dz, dir > 0 ? 0 : Math.PI);
            straight(w, dz, Math.abs(xin - dz.x), { speed: 1 });                       // blade stays raised outside the zone
            setBlade(w, dz, target); straight(w, dz, Math.abs(xe - dz.x), { speed: 0.8 });
            setBlade(w, dz, 0.9); straight(w, dz, -Math.abs(dz.x - xs), { speed: 1 });
        }
        if (w.mission.objectives.every((o) => o.type !== 'levelGround' || o.done)) break;
    }
    setBlade(w, dz, 0.9);
}
/** Push every rock inside the zone out of it (+z side), one lane per rock. */
export function pushRocksOut(w, dz, zone) {
    for (let guard = 0; guard < 24 && !over(w); guard++) {
        const left = w.rocks.map((r) => w.physics.position(r.h)).filter((p) => p[0] >= zone.x0 && p[0] <= zone.x1 && p[2] >= zone.z0 && p[2] <= zone.z1);
        if (!left.length) return;
        const r = left[0];
        setBlade(w, dz, 0.9); driveGen(w, dz, r[0], zone.z0 - 4.5, { radius: 0.7 });
        faceYaw(w, dz, -Math.PI / 2); setBlade(w, dz, 0.6);          // face +z; blade high enough not to graze the terrain
        straight(w, dz, zone.z1 - dz.z + 4.5, { speed: 0.7 }); setBlade(w, dz, 0.9); straight(w, dz, -(dz.z - (zone.z0 - 4.5)), { speed: 1 });
    }
}

// ------------------------------------------------------------------ roller
export function compactZone(w, ro, zone, { passes = 8 } = {}) {
    const lane = 2.0, x0 = zone.x0 - 2.5, x1 = zone.x1 + 2.5; let dir = 1;
    const done = () => w.mission.objectives.every((o) => o.type !== 'compact' || o.done);
    for (let pass = 0; pass < passes && !over(w) && !done(); pass++) for (let z = zone.z0 + 0.6 + (pass % 2) * 0.9; z <= zone.z1 + 1.1 && !over(w) && !done(); z += lane) {
        const xs = dir > 0 ? x0 : x1, xe = dir > 0 ? x1 : x0;
        driveGen(w, ro, xs, z, { radius: 0.6 }); faceYaw(w, ro, dir > 0 ? 0 : Math.PI);
        straight(w, ro, Math.abs(xe - ro.x), { speed: 1 }); dir = -dir;
    }
}

// ------------------------------------------------------------------ tower crane
const bearing = (c, px, pz) => Math.atan2(-(pz - c.z), px - c.x);
export function craneMoveTo(w, c, px, pz, hookY, { maxSeconds = 60 } = {}) {
    const dist = Math.hypot(px - c.x, pz - c.z), wantLen = 14 - hookY, br = bearing(c, px, pz);
    return runUntil(w, () => over(w) || (Math.abs(wrapAngle(br - c.slew)) < 0.012 && Math.abs(dist - c.trolley) < 0.12 && Math.abs(wantLen - c.len) < 0.12), maxSeconds, () => {
        c.controls.slew = sat(wrapAngle(br - c.slew) * 6); c.controls.trolley = sat((dist - c.trolley) * 3); c.controls.hoist = sat(-(wantLen - c.len) * 3);
    });
}
const pulse = (w, c) => { c.controls.grab = 1; run(w, 0.1); c.controls.grab = 0; run(w, 0.3); };
export function placeBlocks(w, c, obj) {
    const P = w.physics, TRAVEL = 6.5;
    for (let si = 0; si < obj.slots.length && !over(w); si++) {
        const s = obj.slots[si];
        const filled = () => w.mission.constructor && 0;
        // pick any block that is not already sitting in a slot
        const idle = w.blocks.map((b, i) => ({ b, i, p: P.position(b.h) })).filter(({ p }) => !obj.slots.some((q) => Math.abs(p[0] - q.x) < 0.7 && Math.abs(p[2] - q.z) < 0.7 && Math.abs(p[1] - q.y) < 0.45));
        if (!idle.length) return false;
        if (obj.slots.slice(0, si).length && obj.slots.some((q, qi) => qi === si && false)) continue;
        const { p } = idle.sort((a, b) => Math.hypot(a.p[0] - c.x, a.p[2] - c.z) - Math.hypot(b.p[0] - c.x, b.p[2] - c.z))[0];
        craneMoveTo(w, c, p[0], p[2], TRAVEL); craneMoveTo(w, c, p[0], p[2], p[1] + 0.5 + 0.5);
        pulse(w, c); if (!c.attached) return false;
        craneMoveTo(w, c, p[0], p[2], TRAVEL); craneMoveTo(w, c, s.x, s.z, TRAVEL); craneMoveTo(w, c, s.x, s.z, s.y + 0.8 + 0.1);
        run(w, 0.4); pulse(w, c); craneMoveTo(w, c, s.x, s.z, TRAVEL);
    }
    return true;
}

// ------------------------------------------------------------------ wheel loader + truck
const setLoader = (w, l, lift, tilt, maxS = 8) => runUntil(w, () => (Math.abs(l.liftA - lift) < 0.04 && Math.abs(l.tiltA - tilt) < 0.05) || over(w), maxS, () => { l.controls.lift = sat((lift - l.liftA) * 5); l.controls.tilt = sat((tilt - l.tiltA) * 5); });
/** One scoop: from the base point drive into the pile with a flat bucket until full, curl, back out. */
export function loaderScoop(w, l, base, maxDrive = 8) {
    faceYaw(w, l, 0); setLoader(w, l, -0.25, 0.1);
    const sx = l.x; runUntil(w, () => l.bucket.fill > 0.92 || l.x - sx > maxDrive || over(w), 12, () => { l.controls.throttle = 0.5; l.controls.steer = sat(-wrapAngle(0 - l.yaw) * 3) * 0; l.controls.lift = 0; });
    stop(l); setLoader(w, l, 0.2, -0.75);
    runUntil(w, () => l.x <= base[0] || over(w), 15, () => { l.controls.throttle = -0.7; });
    stop(l); return l.bucket.volume;
}
/** Carry to the truck side, dump into its bed, return. `bedCentre` is the world point over the bed. */
export function loaderDump(w, l, base, bedCentre) {
    faceYaw(w, l, -Math.PI / 2);                              // face +z (towards the truck)
    setLoader(w, l, 0.55, -0.75);
    runUntil(w, () => l.z >= bedCentre[1] - 4.1 || over(w), 15, () => { l.controls.throttle = 0.45; });
    stop(l); brakeGen(w, l, 0.8);
    setLoader(w, l, 1.0, -0.2); setLoader(w, l, 1.0, 1.1, 6); run(w, 1.5); setLoader(w, l, 1.0, -0.6, 6);
    setLoader(w, l, 0.3, -0.6);
    runUntil(w, () => l.z <= base[1] || over(w), 15, () => { l.controls.throttle = -0.7; });
    stop(l); faceYaw(w, l, 0);
}
/** Truck cycle used by loader levels: haul the load to the dump zone and come back to the loading spot. */
export function truckCycle(w, tr, { dump, route, loadAt }) {
    const ux = dump.x - tr.x, uz = dump.z - tr.z, ul = Math.hypot(ux, uz);
    driveGen(w, tr, dump.x + (ux / ul) * 3.0, dump.z + (uz / ul) * 3.0, { radius: 1.0 }); brakeGen(w, tr, 2);
    runUntil(w, () => tr.tilt >= 0.99 * 58 * D || over(w), 16, () => { tr.controls.tip = 1; }); tr.controls.tip = 0; run(w, 5);
    runUntil(w, () => tr.tilt <= 0.001 || over(w), 16, () => { tr.controls.tip = -1; }); tr.controls.tip = 0;
    for (const wp of route) driveGen(w, tr, wp[0], wp[1], { radius: wp[2] ?? 2.0 });
    driveGen(w, tr, loadAt[0], loadAt[1], { radius: 0.5 }); brakeGen(w, tr, 1.5); faceYaw(w, tr, 0);
}
export function loaderHaulMission(w, { base = [0, 0], loadAt = [0.5, 6], route, want = 4.6 } = {}) {
    const l = w.byId.get('loader'), tr = w.byId.get('dumptruck'), dump = w.zones.dump, bed = [loadAt[0] - 0.5, loadAt[1]];
    driveGen(w, tr, loadAt[0], loadAt[1], { radius: 0.5 }); brakeGen(w, tr, 1.5); faceYaw(w, tr, 0);
    driveGen(w, l, base[0], base[1], { radius: 0.5 }); faceYaw(w, l, 0);
    for (let guard = 0; guard < 30 && !over(w); guard++) {
        while (!over(w) && tr.loadVolume < want) { loaderScoop(w, l, base); loaderDump(w, l, base, bed); }
        if (over(w)) break;
        truckCycle(w, tr, { dump, route, loadAt });
    }
}

// ------------------------------------------------------------------ excavator: dig a pit/trench and heap the spoil
import { digCycle, goPose, poseAt, stopExcavator } from './bots.mjs';
export function digPit(w, ex, zone, depth, { dumpSwing = -Math.PI / 2, maxCycles = 40 } = {}) {
    ex.x0 = ex.x;
    const goal = -depth + 0.15;
    const pick = () => {
        let best = null;
        for (const r of [4.4, 4.8, 5.2, 5.6, 6.0, 6.4]) for (const sw of [-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4]) {
            const a = ex.yaw + sw, px = ex.x + Math.cos(a) * (r + 0.05), pz = ex.z - Math.sin(a) * (r + 0.05);
            if (px < zone.x0 || px > zone.x1 || pz < zone.z0 || pz > zone.z1) continue;
            const surf = w.terrain.heightAt(px, pz), excess = surf - goal;
            if (excess > 0.05 && (!best || excess > best.excess)) best = { r, sw, surf, excess, y2: surf - 0.45, y3: surf - 0.6 };
        }
        return best;
    };
    for (let c = 0; c < maxCycles && !over(w); c++) {
        if (!pick()) {                                     // nothing left within reach: creep forward along the trench
            runUntil(w, () => over(w) || ex.x > ex.x0 + 1.2, 6, () => { ex.controls.drive = 0.6; }); ex.x0 = ex.x; stopExcavator(ex); if (ex.x > zone.x1 + 4) return false; continue;
        }
        digCycle(w, ex, dumpSwing, pick);
    }
    return w.mission.state === 'won';
}
