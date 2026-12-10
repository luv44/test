// Deformable heightfield. Vertex grid (n+1)^2, each vertex owns a cs x cs patch of soil, so volume is exactly
// sum(height) * cs^2 and every dig/deposit conserves volume (tested). Physics stays cheap on mobile: Jolt never
// sees the heightfield; only discrete bodies (clumps, rocks, blocks) do.
export class Terrain {
    constructor({ size = 48, n = 64 } = {}) {
        this.size = size; this.n = n; this.cs = size / n; this.stride = n + 1;
        this.h = new Float64Array(this.stride * this.stride);
        this.compaction = new Float32Array(this.stride * this.stride);   // 0..1 (roller)
        this.minHeight = -2.2; this.maxHeight = 6;
        this.dirty = false; this.version = 0;
    }
    get half() { return this.size / 2; }
    gx(x) { return (x + this.half) / this.cs; }
    gz(z) { return (z + this.half) / this.cs; }
    idx(i, j) { return j * this.stride + i; }
    inside(x, z) { return Math.abs(x) <= this.half && Math.abs(z) <= this.half; }

    heightAt(x, z) {
        const fx = Math.min(this.n - 1e-6, Math.max(0, this.gx(x))), fz = Math.min(this.n - 1e-6, Math.max(0, this.gz(z)));
        const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, s = this.stride, h = this.h, k = j * s + i;
        return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + s] * (1 - tx) + h[k + s + 1] * tx) * tz;
    }
    totalVolume() { let s = 0; for (let k = 0; k < this.h.length; k++) s += this.h[k]; return s * this.cs * this.cs; }

    _forRadius(x, z, r, fn) {
        const i0 = Math.max(0, Math.floor(this.gx(x - r))), i1 = Math.min(this.n, Math.ceil(this.gx(x + r)));
        const j0 = Math.max(0, Math.floor(this.gz(z - r))), j1 = Math.min(this.n, Math.ceil(this.gz(z + r)));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const dx = i * this.cs - this.half - x, dz = j * this.cs - this.half - z, d2 = dx * dx + dz * dz;
            if (d2 <= r * r) fn(this.idx(i, j), d2 / (r * r));
        }
    }

    /** Raise a smooth dome. Used to build soil piles when generating levels. */
    addMound(cx, cz, radius, height) {
        this._forRadius(cx, cz, radius, (k, d) => { this.h[k] += height * (1 - d) * (1 - d) * 1.0 + height * 0.0; });
        this._touch();
    }
    addRect(x0, z0, x1, z1, height) {
        this._forRadius((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 1, (k) => {
            const i = k % this.stride, j = (k / this.stride) | 0, x = i * this.cs - this.half, z = j * this.cs - this.half;
            if (x >= x0 && x <= x1 && z >= z0 && z <= z1) this.h[k] += height;
        });
        this._touch();
    }
    noise(seed = 1, amp = 0.25) {
        let a = seed >>> 0;
        const rnd = () => ((a = (a + 0x6D2B79F5) >>> 0), ((Math.imul(a ^ (a >>> 15), a | 1) >>> 0) / 4294967296));
        const coarse = Array.from({ length: 81 }, () => (rnd() - 0.5) * 2 * amp);
        for (let j = 0; j <= this.n; j++) for (let i = 0; i <= this.n; i++) {
            const u = (i / this.n) * 8, v = (j / this.n) * 8, iu = Math.min(7, Math.floor(u)), iv = Math.min(7, Math.floor(v)), tu = u - iu, tv = v - iv;
            const a00 = coarse[iv * 9 + iu], a10 = coarse[iv * 9 + iu + 1], a01 = coarse[(iv + 1) * 9 + iu], a11 = coarse[(iv + 1) * 9 + iu + 1];
            this.h[this.idx(i, j)] += (a00 * (1 - tu) + a10 * tu) * (1 - tv) + (a01 * (1 - tu) + a11 * tu) * tv;
        }
        this._touch();
    }

    /** Remove soil above height y around (x,z). Returns removed volume (<= maxVolume). */
    excavate(x, z, y, radius, maxVolume) {
        const cells = []; let want = 0;
        this._forRadius(x, z, radius, (k, d) => { const floor = Math.max(y, this.minHeight); const dh = this.h[k] - floor; if (dh > 1e-4) { cells.push([k, dh]); want += dh; } });
        if (!want) return 0;
        const vol = want * this.cs * this.cs, f = vol > maxVolume ? maxVolume / vol : 1;
        for (const [k, dh] of cells) this.h[k] -= dh * f;
        this._touch();
        return Math.min(vol, maxVolume);
    }

    /** Add soil volume around (x,z), lowest cells first so piles settle naturally. */
    deposit(x, z, radius, volume) {
        const cells = [];
        this._forRadius(x, z, radius, (k) => cells.push(k));
        if (!cells.length) return 0;
        let left = volume / (this.cs * this.cs);   // in "height units" summed over cells
        for (let pass = 0; pass < 6 && left > 1e-6; pass++) {
            cells.sort((a, b) => this.h[a] - this.h[b]);
            const lvl = this.h[cells[0]];
            let count = 1; while (count < cells.length && this.h[cells[count]] <= lvl + 1e-6) count++;
            const next = count < cells.length ? this.h[cells[count]] : lvl + left / count;
            const need = (next - lvl) * count, give = Math.min(need, left);
            for (let c = 0; c < count; c++) this.h[cells[c]] += give / count;
            left -= give;
        }
        if (left > 1e-6) { const per = left / cells.length; for (const k of cells) this.h[k] += per; left = 0; }
        this._touch();
        return volume;
    }

    /** Shave cells above `y` and fill cells below it within a footprint, moving volume between them (bulldozer). */
    cutAndFill(x, z, radius, y, carry) {
        let cut = 0, filled = 0;
        this._forRadius(x, z, radius, (k) => {
            const dh = this.h[k] - y;
            if (dh > 0) { const take = Math.min(dh, 0.35); this.h[k] -= take; cut += take; }
        });
        carry += cut * this.cs * this.cs;
        if (carry > 0) this._forRadius(x, z, radius, (k) => {
            const dh = y - this.h[k];
            if (dh > 0.003 && carry > 0) { const give = Math.min(dh, 0.35, carry / (this.cs * this.cs)); this.h[k] += give; carry -= give * this.cs * this.cs; filled += give; }
        });
        this._touch();
        return carry;
    }

    compact(x, z, radius, amount) {
        this._forRadius(x, z, radius, (k) => { this.compaction[k] = Math.min(1, this.compaction[k] + amount); });
        this.dirty = true; this.version++;
    }

    /** Stats over a rectangle zone {x0,z0,x1,z1}: mean height, max deviation from target, share of cells within tolerance. */
    zoneStats(z, target, tol) {
        let n = 0, ok = 0, sum = 0, comp = 0, maxDev = 0;
        for (let j = 0; j <= this.n; j++) for (let i = 0; i <= this.n; i++) {
            const x = i * this.cs - this.half, zz = j * this.cs - this.half;
            if (x < z.x0 || x > z.x1 || zz < z.z0 || zz > z.z1) continue;
            const k = this.idx(i, j), dev = Math.abs(this.h[k] - target);
            n++; sum += this.h[k]; comp += this.compaction[k]; maxDev = Math.max(maxDev, dev); if (dev <= tol) ok++;
        }
        return { cells: n, mean: n ? sum / n : 0, maxDev, withinTol: n ? ok / n : 0, compaction: n ? comp / n : 0 };
    }

    _cellsIn(z, fn) {
        for (let j = 0; j <= this.n; j++) for (let i = 0; i <= this.n; i++) {
            const x = i * this.cs - this.half, zz = j * this.cs - this.half;
            if (z.r !== undefined ? Math.hypot(x - z.x, zz - z.z) <= z.r : (x >= z.x0 && x <= z.x1 && zz >= z.z0 && zz <= z.z1)) fn(this.idx(i, j));
        }
    }
    /** Share (0..1) of cells in a zone whose height is <= y (excavation depth check). */
    shareBelow(z, y) { let n = 0, k = 0; this._cellsIn(z, (c) => { n++; if (this.h[c] <= y) k++; }); return n ? k / n : 0; }
    /** Share of cells in a zone compacted to at least `thr`. */
    shareCompacted(z, thr) { let n = 0, k = 0; this._cellsIn(z, (c) => { n++; if (this.compaction[c] >= thr) k++; }); return n ? k / n : 0; }

    _touch() { this.dirty = true; this.version++; }
}
