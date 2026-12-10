// Bulldozer: tracked drive and an adjustable blade. While the blade is lowered and the machine moves forward it shaves terrain above
// the blade height into a carried load and fills hollows below it, so driving across uneven ground levels it. Rocks are pushed by a kinematic blade body.
import { fwd, clamp, approach, fromLocal } from './geometry.js';
import { quatYawPitch } from './physics.js';

export const DOZER = { driveSpeed: 2.4, turnRate: 0.85, hx: 2.6, hz: 1.6, bladeX: 3.0, bladeHalf: 1.9, bladeMin: -0.25, bladeMax: 0.95, bladeRate: 0.7 };

export class Bulldozer {
    constructor({ x = 0, z = 0, yaw = 0 } = {}) {
        this.type = 'bulldozer'; this.id = 'bulldozer';
        Object.assign(this, { x, z, yaw });
        this.controls = { drive: 0, turn: 0, blade: 0 };
        this.speed = 0; this.trackL = 0; this.trackR = 0; this.bladeY = 0.3; this.vblade = 0; this.carry = 0;
        this.hx = DOZER.hx; this.hz = DOZER.hz; this.height = 3.0; this.moving = 0;
    }
    update(dt, world) {
        const c = this.controls, D = DOZER;
        this.vblade = approach(this.vblade, clamp(c.blade, -1, 1) * D.bladeRate, D.bladeRate * 5 * dt);
        this.bladeY = clamp(this.bladeY + this.vblade * dt, D.bladeMin, D.bladeMax);
        this.speed = approach(this.speed, clamp(c.drive, -1, 1) * D.driveSpeed, 5 * dt);
        const turn = clamp(c.turn, -1, 1) * D.turnRate; this.yaw += turn * dt;      // turn>0 = left, like the excavator
        const f = fwd(this.yaw); this.x += f[0] * this.speed * dt; this.z += f[1] * this.speed * dt;
        this.trackL += (this.speed - turn * 1.2) * dt; this.trackR += (this.speed + turn * 1.2) * dt;
        this.moving = Math.min(1, Math.abs(this.speed) / D.driveSpeed + Math.abs(turn) * 0.5 + Math.abs(c.blade) * 0.3);
        // blade works the terrain while moving forward (cut high spots, fill hollows) at three points across its width
        if (this.speed > 0.15 && world.terrain) for (const lz of [-1.2, 0, 1.2]) {
            const p = fromLocal(D.bladeX + 0.2, lz, this.x, this.z, this.yaw);
            if (world.terrain.inside(p[0], p[1]) && this.bladeY < world.terrain.heightAt(p[0], p[1]) + 0.35) this.carry = world.terrain.cutAndFill(p[0], p[1], 0.85, this.bladeY, this.carry);
        }
    }
    buildBodies(p) { this.parts = { body: p.addKinematicBox([2.2, 0.75, 1.5], [this.x, 0.9, this.z]), blade: p.addKinematicBox([0.3, 0.6, DOZER.bladeHalf], [this.x, this.bladeY + 0.6, this.z]) }; }
    syncBodies(p, dt) {
        const q = quatYawPitch(this.yaw), bp = fromLocal(DOZER.bladeX, 0, this.x, this.z, this.yaw);
        p.moveKinematic(this.parts.body, [this.x, 0.9, this.z], q, dt); p.moveKinematic(this.parts.blade, [bp[0], this.bladeY + 0.6, bp[1]], q, dt);
    }
    footprint() { return { x: this.x, z: this.z, yaw: this.yaw, hx: this.hx, hz: this.hz }; }
    toJSON() { return { x: this.x, z: this.z, yaw: this.yaw, speed: this.speed, bladeY: this.bladeY, carry: this.carry }; }
}
