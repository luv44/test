// Wheel loader: steerable wheels (with a low-speed pivot assist), lift arm and tilting bucket that digs and dumps through the shared Bucket.
import { fwd, clamp, approach, fromLocal } from './geometry.js';
import { Bucket } from './bucket.js';
import { quatYawPitch } from './physics.js';

export const LOADER = { wheelbase: 3.2, maxSteer: 0.55, maxFwd: 6.5, maxRev: 4.5, accel: 4, brake: 8, hx: 2.3, hz: 1.4,
    pivot: [1.2, 1.0], armLen: 2.4, bucketLen: 0.85, lift: [-0.3, 1.0], tilt: [-0.9, 1.1], rates: { lift: 0.55, tilt: 1.2 } };

export class WheelLoader {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'loader'; this.id = 'loader';
        Object.assign(this, { x, z, yaw });
        this.controls = { throttle: 0, steer: 0, lift: 0, tilt: 0 };
        this.speed = 0; this.steer = 0; this.wheelRot = 0; this.vel = { lift: 0, tilt: 0 };
        this.liftA = 0.25; this.tiltA = -0.6;                // carrying pose
        this.hx = LOADER.hx; this.hz = LOADER.hz; this.height = 3.0; this.moving = 0;
        this.bucket = new Bucket({ capacity: 2.2, digRate: 4.5, toothRadius: 1.0 });
    }
    /** Arm/bucket geometry in the machine plane (forward, up). */
    joints() {
        const L = LOADER, a = this.liftA, psi = a - this.tiltA;
        const end = [L.pivot[0] + L.armLen * Math.cos(a), L.pivot[1] + L.armLen * Math.sin(a)];
        return { pivot: L.pivot, end, tip: [end[0] + L.bucketLen * Math.cos(psi), end[1] + L.bucketLen * Math.sin(psi)], psi };
    }
    tipWorld() { const j = this.joints(), p = fromLocal(j.tip[0], 0, this.x, this.z, this.yaw); return [p[0], j.tip[1], p[1]]; }
    mouthDownCos() { return Math.sin(this.tiltA); }       // >0.35 = mouth tipped over (spills), <0.25 = can dig
    update(dt, world) {
        const c = this.controls, L = LOADER, R = L.rates;
        const sm = (k, input, rate) => (this.vel[k] = approach(this.vel[k], clamp(input, -1, 1) * rate, rate * 5 * dt));
        this.liftA = clamp(this.liftA + sm('lift', c.lift, R.lift) * dt, L.lift[0], L.lift[1]);
        this.tiltA = clamp(this.tiltA + sm('tilt', c.tilt, R.tilt) * dt, L.tilt[0], L.tilt[1]);
        const want = c.throttle > 0 ? c.throttle * L.maxFwd : c.throttle * L.maxRev;
        const braking = (this.speed > 0 && c.throttle < 0) || (this.speed < 0 && c.throttle > 0);
        this.speed = clamp(approach(this.speed, want, (braking ? L.brake : c.throttle === 0 ? 3.5 : L.accel) * dt), -L.maxRev, L.maxFwd);
        this.steer = approach(this.steer, clamp(c.steer, -1, 1) * L.maxSteer, 1.8 * dt);
        this.yaw -= (this.speed / L.wheelbase) * Math.tan(this.steer) * dt;
        if (Math.abs(this.speed) < 0.6) this.yaw -= clamp(c.steer, -1, 1) * 0.55 * dt;     // low-speed pivot assist (steer>0 = right)
        const f = fwd(this.yaw); this.x += f[0] * this.speed * dt; this.z += f[1] * this.speed * dt;
        this.wheelRot += (this.speed / 0.7) * dt;
        this.moving = Math.min(1, Math.abs(this.speed) / L.maxFwd + Math.abs(c.steer) * 0.2 + (Math.abs(c.lift) + Math.abs(c.tilt)) * 0.4);
        const tip = this.tipWorld(), ts = this._last ? Math.hypot(tip[0] - this._last[0], tip[1] - this._last[1], tip[2] - this._last[2]) / dt : 0; this._last = tip;
        this.bucket.update(dt, tip, this.mouthDownCos(), world.terrain, (x, y, z, v) => world.spawnClump(x, y, z, v), ts);
    }
    buildBodies(p) { this.parts = { body: p.addKinematicBox([2.2, 0.8, 1.2], [this.x, 1.0, this.z]) }; }
    syncBodies(p, dt) { p.moveKinematic(this.parts.body, [this.x, 1.0, this.z], quatYawPitch(this.yaw), dt); }
    footprint() { return { x: this.x, z: this.z, yaw: this.yaw, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, yaw: this.yaw, speed: this.speed, liftA: this.liftA, tiltA: this.tiltA, fill: this.bucket.fill }; }
}
