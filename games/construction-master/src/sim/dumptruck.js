// Dump truck: bicycle-model steering, hydraulic tipping bed with a tailgate that opens when tilted.
import { fwd, clamp, approach } from './geometry.js';

export const TRUCK = { wheelbase: 4.4, maxSteer: 0.6, maxFwd: 11, maxRev: 4, accel: 4.5, brake: 9, tiltMax: 58 * Math.PI / 180, tiltRate: 0.42, hx: 3.6, hz: 1.4,
    bed: { len: 5.0, wid: 2.5, wall: 1.0, floorY: 1.45, hingeX: -3.0 }, capacity: 7 };

export class DumpTruck {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'dumptruck'; this.id = 'dumptruck';
        Object.assign(this, { x, z, yaw });
        this.controls = { throttle: 0, steer: 0, tip: 0 };
        this.speed = 0; this.steer = 0; this.tilt = 0; this.wheelRot = 0;
        this.hx = TRUCK.hx; this.hz = TRUCK.hz; this.height = 3.4;
        this.moving = 0; this.reversing = false; this.gate = 0;      // gate: 0 closed .. 1 fully dropped
        this.loadVolume = 0;                      // updated by the world from clumps inside the bed
    }
    update(dt) {
        const c = this.controls, T = TRUCK;
        const bedUp = this.tilt > 0.09;
        const maxF = bedUp ? 1.5 : T.maxFwd, maxR = bedUp ? 1 : T.maxRev;
        const want = c.throttle > 0 ? c.throttle * maxF : c.throttle * maxR;
        const braking = (this.speed > 0 && c.throttle < 0) || (this.speed < 0 && c.throttle > 0);
        this.speed = approach(this.speed, want, (braking ? T.brake : (c.throttle === 0 ? 3.5 : T.accel)) * dt);
        this.speed = clamp(this.speed, -maxR, maxF);
        this.steer = approach(this.steer, clamp(c.steer, -1, 1) * T.maxSteer, 1.6 * dt);
        this.yaw -= (this.speed / T.wheelbase) * Math.tan(this.steer) * dt;        // steer>0 = right turn (clockwise)
        const f = fwd(this.yaw);
        this.x += f[0] * this.speed * dt; this.z += f[1] * this.speed * dt;
        this.wheelRot += (this.speed / 0.55) * dt;
        this.reversing = this.speed < -0.2;
        // hydraulic tipping: only when nearly stopped
        if (Math.abs(this.speed) < 1.2) this.tilt = clamp(this.tilt + clamp(c.tip, -1, 1) * T.tiltRate * dt, 0, T.tiltMax);
        this.moving = Math.min(1, Math.abs(this.speed) / T.maxFwd + Math.abs(c.throttle) * 0.3);
        this.gate = approach(this.gate, this.tailgateOpen() ? 1 : 0, 2.2 * dt);     // slides, never teleports (keeps Jolt velocities sane)
    }
    tailgateOpen() { return this.tilt > 0.2; }
    /** Bed local frame helpers: local point (lx forward, ly up, lz right) after tilt about the rear hinge -> world [x,y,z]. */
    bedToWorld(lx, ly, lz) {
        const hx = TRUCK.bed.hingeX, hy = TRUCK.bed.floorY, c = Math.cos(this.tilt), s = Math.sin(this.tilt);
        const dx = lx - hx, dy = ly - hy;
        const fx = hx + dx * c - dy * s, fy = hy + dx * s + dy * c;
        const f = fwd(this.yaw), r = [Math.sin(this.yaw), Math.cos(this.yaw)];
        return [this.x + f[0] * fx + r[0] * lz, fy, this.z + f[1] * fx + r[1] * lz];
    }
    /** Is a world point inside the (tilted) bed volume? Used to attribute soil clumps to the load. */
    bedContains(px, py, pz, pad = 0) {
        const f = fwd(this.yaw), r = [Math.sin(this.yaw), Math.cos(this.yaw)];
        const dx = px - this.x, dz = pz - this.z;
        const lx = dx * f[0] + dz * f[1], lz = dx * r[0] + dz * r[1];
        const hx = TRUCK.bed.hingeX, hy = TRUCK.bed.floorY, c = Math.cos(-this.tilt), s = Math.sin(-this.tilt);
        const ux = hx + (lx - hx) * c - (py - hy) * s, uy = hy + (lx - hx) * s + (py - hy) * c;
        const B = TRUCK.bed;
        return ux > hx - pad && ux < hx + B.len + pad && Math.abs(lz) < B.wid / 2 + pad && uy > hy - 0.4 && uy < hy + B.wall + 1.6;
    }
    footprint() { return { x: this.x, z: this.z, yaw: this.yaw, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, yaw: this.yaw, tilt: this.tilt, speed: this.speed, load: this.loadVolume }; }
}
