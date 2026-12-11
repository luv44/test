// Shared digging/dumping logic for any bucket tool (excavator, wheel loader).
// A bucket removes soil only while its cutting edge is below the surface and its mouth is not facing down,
// carries it as volume, and spills it as discrete soil clumps (Jolt bodies) when the mouth faces down.
export const CLUMP_VOLUME = 0.25;
export const clumpRadius = (v) => Math.cbrt((3 * v) / (4 * Math.PI)) * 1.05;

export class Bucket {
    constructor({ capacity = 1.4, digRate = 3.2, spillRate = 3.0, toothRadius = 0.85 } = {}) {
        Object.assign(this, { capacity, digRate, spillRate, toothRadius });
        this.volume = 0; this.spillAcc = 0;
        this.digging = false; this.spilling = false;
    }
    get fill() { return this.volume / this.capacity; }

    /**
     * tip: [x,y,z] cutting edge, mouthDownCos: cos of the bucket's world angle (>0.35 = mouth faces down).
     * emit(x,y,z,volume): spawn a soil clump. Returns { dug } volume removed this tick.
     */
    update(dt, tip, mouthDownCos, terrain, emit, tipSpeed = 1) {
        const surface = terrain.inside(tip[0], tip[2]) ? terrain.heightAt(tip[0], tip[2]) : 0;
        this.digging = tip[1] < surface - 0.03 && mouthDownCos < 0.25 && this.volume < this.capacity - 1e-4;
        this.spilling = this.volume > 1e-4 && mouthDownCos > 0.35;
        let dug = 0;
        if (this.digging) {
            dug = terrain.excavate(tip[0], tip[2], tip[1], this.toothRadius, Math.min(this.capacity - this.volume, this.digRate * dt * Math.min(1, tipSpeed / 0.8)));
            this.volume += dug;
        }
        if (this.spilling) {
            this.spillAcc += dt * this.spillRate;
            while (this.volume > 1e-4 && (this.spillAcc >= CLUMP_VOLUME || this.volume < CLUMP_VOLUME)) {
                const v = Math.min(CLUMP_VOLUME, this.volume);
                if (v < CLUMP_VOLUME && this.spillAcc < v) break;
                this.volume -= v; this.spillAcc = Math.max(0, this.spillAcc - v);
                // deterministic low-discrepancy jitter (R2 sequence): same inputs always give the same simulation, so tests are reproducible
                const n = (this._n = (this._n ?? 0) + 1);
                emit(tip[0] + (((n * 0.7548776662466927) % 1) - 0.5) * 0.5, tip[1] + 0.25, tip[2] + (((n * 0.5698402909980532) % 1) - 0.5) * 0.5, v);
            }
            if (this.volume < 1e-4) { this.volume = 0; this.spillAcc = 0; }
        } else this.spillAcc = 0;
        return { dug };
    }
}
