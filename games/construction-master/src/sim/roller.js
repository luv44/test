// Road roller: steel drum compaction. Driving over terrain raises its compaction value; several passes give a solid surface.
import { fwd, clamp, approach, fromLocal } from './geometry.js';
import { quatYawPitch } from './physics.js';

export const ROLLER = { maxFwd: 3.2, maxRev: 3.2, accel: 3, wheelbase: 3.0, maxSteer: 0.5, hx: 2.3, hz: 1.3, drum: 1.25, rate: 0.4 };

export class Roller {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'roller'; this.id = 'roller';
        Object.assign(this, { x, z, yaw });
        this.controls = { throttle: 0, steer: 0 };
        this.speed = 0; this.steer = 0; this.drumRot = 0; this.vibrating = false;
        this.hx = ROLLER.hx; this.hz = ROLLER.hz; this.height = 2.6; this.moving = 0;
    }
    update(dt, world) {
        const c = this.controls, R = ROLLER;
        const want = clamp(c.throttle, -1, 1) * (c.throttle > 0 ? R.maxFwd : R.maxRev);
        this.speed = approach(this.speed, want, (c.throttle === 0 ? 3.5 : R.accel) * dt);
        this.steer = approach(this.steer, clamp(c.steer, -1, 1) * R.maxSteer, 1.8 * dt);
        this.yaw -= (this.speed / R.wheelbase) * Math.tan(this.steer) * dt;
        if (Math.abs(this.speed) < 0.5) this.yaw -= clamp(c.steer, -1, 1) * 1.1 * dt;     // pivot assist (arcade)
        const f = fwd(this.yaw); this.x += f[0] * this.speed * dt; this.z += f[1] * this.speed * dt;
        this.drumRot += (this.speed / 0.8) * dt; this.moving = Math.min(1, Math.abs(this.speed) / R.maxFwd);
        this.vibrating = Math.abs(this.speed) > 0.3;
        if (this.vibrating && world.terrain) for (const dx of [-1.2, 1.2]) {   // front and rear drums
            const p = fromLocal(dx, 0, this.x, this.z, this.yaw);
            if (world.terrain.inside(p[0], p[1])) world.terrain.compact(p[0], p[1], R.drum, R.rate * dt);
        }
    }
    buildBodies(p) { this.parts = { body: p.addKinematicBox([2.1, 0.8, 1.2], [this.x, 1.0, this.z]) }; }
    syncBodies(p, dt) { p.moveKinematic(this.parts.body, [this.x, 1.0, this.z], quatYawPitch(this.yaw), dt); }
    footprint() { return { x: this.x, z: this.z, yaw: this.yaw, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, yaw: this.yaw, speed: this.speed }; }
}
