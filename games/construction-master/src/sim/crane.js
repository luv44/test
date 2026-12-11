// Tower crane: fixed mast, slewing jib, trolley that runs along the jib and a hoist cable with a hook.
// "Grab" toggles the hook: it picks the nearest concrete block under the hook (Jolt body, velocity-driven while carried) or releases it to fall and settle.
import { fwd, clamp, approach } from './geometry.js';

export const CRANE = { mast: 14, jibMin: 3.5, jibMax: 19, slewRate: 0.4, trolleyRate: 3.2, hoistRate: 3.0, lenMin: 1.2, lenMax: 12.8, hx: 1.6, hz: 1.6, grabRadius: 1.7 };

export class TowerCrane {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'crane'; this.id = 'crane'; this.fixed = true;
        Object.assign(this, { x, z, yaw });                     // yaw = initial jib direction
        this.slew = yaw; this.trolley = 9; this.len = 6; this.attached = null; this._grabPrev = 0;
        this.controls = { slew: 0, trolley: 0, hoist: 0, grab: 0 };
        this.vel = { slew: 0, trolley: 0, hoist: 0 };
        this.hx = CRANE.hx; this.hz = CRANE.hz; this.height = CRANE.mast; this.moving = 0; this.speed = 0;
    }
    hookPos() { const f = fwd(this.slew); return [this.x + f[0] * this.trolley, CRANE.mast - this.len, this.z + f[1] * this.trolley]; }
    update(dt, world) {
        const c = this.controls, C = CRANE;
        const sm = (k, input, rate) => (this.vel[k] = approach(this.vel[k], clamp(input, -1, 1) * rate, rate * 4 * dt));
        this.slew += sm('slew', c.slew, C.slewRate) * dt;                        // slew>0 = counter-clockwise from above (left)
        this.trolley = clamp(this.trolley + sm('trolley', c.trolley, C.trolleyRate) * dt, C.jibMin, C.jibMax);
        this.len = clamp(this.len + sm('hoist', -c.hoist, C.hoistRate) * dt, C.lenMin, C.lenMax);   // hoist>0 raises the hook (shorter cable)
        this.moving = Math.min(1, (Math.abs(this.vel.slew) / C.slewRate + Math.abs(this.vel.trolley) / C.trolleyRate + Math.abs(this.vel.hoist) / C.hoistRate) * 0.5);
        const hook = this.hookPos();
        if (c.grab && !this._grabPrev) {
            if (this.attached) { this.attached = null; world.events.push({ type: 'release' }); }
            else {
                let best = null, bd = C.grabRadius;
                for (const b of world.blocks) {
                    const p = world.physics.position(b.h), d = Math.hypot(p[0] - hook[0], p[2] - hook[2]);
                    if (d < bd && hook[1] >= p[1] && hook[1] <= p[1] + b.half[1] + 1.6) { best = b; bd = d; }
                }
                if (best) { this.attached = best; world.events.push({ type: 'grab' }); }
            }
        }
        this._grabPrev = c.grab;
        if (this.attached) {
            const P = world.physics, b = this.attached, p = P.position(b.h), target = [hook[0], hook[1] - b.half[1] - 0.3, hook[2]];
            let v = [(target[0] - p[0]) * 8, (target[1] - p[1]) * 8, (target[2] - p[2]) * 8]; const m = Math.hypot(...v);
            if (m > 9) v = v.map((q) => (q * 9) / m);
            P.setVelocity(b.h, v); P.setAngularVelocity(b.h, [0, 0, 0]);
        }
    }
    footprint() { return { x: this.x, z: this.z, yaw: 0, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, slew: this.slew, trolley: this.trolley, len: this.len, hook: this.hookPos(), carrying: !!this.attached }; }
}
