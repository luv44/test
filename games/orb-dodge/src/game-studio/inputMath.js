// Pure input maths (no Phaser) so it can be unit-tested in Node.
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Zero out tiny values so a resting stick does not drift. */
export function deadzone(v, dz = 0.15) {
    return Math.abs(v) < dz ? 0 : v;
}

/** Virtual-stick vector from a drag offset: length is 0..1, reaching 1 at `radius` pixels. */
export function stickVector(dx, dy, radius = 80) {
    const len = Math.hypot(dx, dy);
    if (len === 0 || radius <= 0) return { x: 0, y: 0 };
    const m = Math.min(len, radius) / radius;
    return { x: (dx / len) * m, y: (dy / len) * m };
}

/** Keyboard axes -> unit-length-at-most vector (diagonals are normalised). */
export function keyAxis({ left = false, right = false, up = false, down = false } = {}) {
    const x = (right ? 1 : 0) - (left ? 1 : 0);
    const y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

/** Combine several input sources (keyboard, touch, gamepad); result never exceeds length 1. */
export function mergeAxes(...vectors) {
    let x = 0, y = 0;
    for (const v of vectors) { x += v?.x ?? 0; y += v?.y ?? 0; }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
}
