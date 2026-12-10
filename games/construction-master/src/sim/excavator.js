// Excavator: tracked base, swinging cab, independently controlled boom, arm and bucket (forward kinematics).
import { fwd, clamp, approach, fromLocal } from './geometry.js';
import { Bucket } from './bucket.js';
import { quatYawPitch } from './physics.js';

const D = Math.PI / 180;
export const EXC = {
    pivot: [0.9, 1.7], L1: 5.2, L2: 2.7, L3: 1.35,                          // boom pivot (forward, up) and link lengths (m)
    boom: [-12 * D, 66 * D], arm: [-152 * D, -22 * D], bucket: [-140 * D, 30 * D],
    rates: { swing: 0.75, boom: 0.55, arm: 0.8, bucket: 1.1 }, driveSpeed: 2.6, turnRate: 0.9, hx: 2.4, hz: 1.5
};

export class Excavator {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'excavator'; this.id = 'excavator';
        Object.assign(this, { x, z, yaw });
        this.swing = 0;                                  // cab angle relative to tracks
        this.boomA = 50 * D; this.armA = -70 * D; this.bucketA = -50 * D;
        this.controls = { drive: 0, turn: 0, swing: 0, boom: 0, arm: 0, bucket: 0 };
        this.vel = { swing: 0, boom: 0, arm: 0, bucket: 0 };
        this.speed = 0; this.trackL = 0; this.trackR = 0;
        this.hx = EXC.hx; this.hz = EXC.hz; this.height = 3.1;
        this.bucket = new Bucket({ capacity: 1.4 });
        this.moving = 0;                                  // 0..1 activity for sound
    }

    /** Joint positions in the arm plane (forward, up) relative to the cab origin. */
    joints() {
        const [px, py] = EXC.pivot;
        const a1 = this.boomA, a2 = a1 + this.armA, a3 = a2 + this.bucketA;
        const p1 = [px + EXC.L1 * Math.cos(a1), py + EXC.L1 * Math.sin(a1)];
        const p2 = [p1[0] + EXC.L2 * Math.cos(a2), p1[1] + EXC.L2 * Math.sin(a2)];
        const tip = [p2[0] + EXC.L3 * Math.cos(a3), p2[1] + EXC.L3 * Math.sin(a3)];
        return { pivot: [px, py], p1, p2, tip, a1, a2, a3 };
    }
    cabYaw() { return this.yaw + this.swing; }
    /** World position of the bucket cutting edge. */
    tipWorld() {
        const j = this.joints(), f = fwd(this.cabYaw());
        return [this.x + f[0] * j.tip[0], j.tip[1], this.z + f[1] * j.tip[0]];
    }
    mouthDownCos() { return Math.cos(this.joints().a3); }

    update(dt, world) {
        const c = this.controls, R = EXC.rates;
        const smooth = (name, input, rate) => (this.vel[name] = approach(this.vel[name], clamp(input, -1, 1) * rate, rate * 5 * dt));
        const w = smooth('swing', c.swing, R.swing), b = smooth('boom', c.boom, R.boom), a = smooth('arm', c.arm, R.arm), k = smooth('bucket', c.bucket, R.bucket);
        this.swing += w * dt;
        this.boomA = clamp(this.boomA + b * dt, EXC.boom[0], EXC.boom[1]);
        this.armA = clamp(this.armA + a * dt, EXC.arm[0], EXC.arm[1]);
        this.bucketA = clamp(this.bucketA + k * dt, EXC.bucket[0], EXC.bucket[1]);

        // tracks (tank drive)
        const targetSpeed = clamp(c.drive, -1, 1) * EXC.driveSpeed;
        this.speed = approach(this.speed, targetSpeed, 6 * dt);
        const turn = clamp(c.turn, -1, 1) * EXC.turnRate;
        this.yaw += turn * dt;
        const f = fwd(this.yaw);
        this.x += f[0] * this.speed * dt; this.z += f[1] * this.speed * dt;
        this.trackL += (this.speed - turn * 1.2) * dt; this.trackR += (this.speed + turn * 1.2) * dt;
        this.moving = Math.min(1, Math.abs(this.speed) / EXC.driveSpeed + Math.abs(turn) * 0.5 + (Math.abs(w) + Math.abs(b) + Math.abs(a) + Math.abs(k)) * 0.6);

        // dig / spill (the tool works every tick; effects depend on geometry only)
        const tip = this.tipWorld();
        const tipSpeed = this._lastTip ? Math.hypot(tip[0] - this._lastTip[0], tip[1] - this._lastTip[1], tip[2] - this._lastTip[2]) / dt : 0;
        this._lastTip = tip;
        this.bucket.update(dt, tip, this.mouthDownCos(), world.terrain, (x, y, z, v) => world.spawnClump(x, y, z, v), tipSpeed);
    }
    buildBodies(p) { this.parts = { body: p.addKinematicBox([2.3, 0.7, 1.5], [this.x, 0.9, this.z]), cab: p.addKinematicBox([1.3, 1.0, 1.2], [this.x, 2.2, this.z]) }; }
    syncBodies(p, dt) { p.moveKinematic(this.parts.body, [this.x, 0.9, this.z], quatYawPitch(this.yaw), dt); p.moveKinematic(this.parts.cab, [this.x, 2.2, this.z], quatYawPitch(this.cabYaw()), dt); }
    footprint() { return { x: this.x, z: this.z, yaw: this.yaw, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, yaw: this.yaw, swing: this.swing, boomA: this.boomA, armA: this.armA, bucketA: this.bucketA, fill: this.bucket.fill }; }
}
