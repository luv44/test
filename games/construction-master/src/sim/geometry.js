// Small 2D helpers. Convention: yaw 0 faces +x; forward = (cos yaw, -sin yaw) in (x, z), matching three.js rotation.y.
export const fwd = (yaw) => [Math.cos(yaw), -Math.sin(yaw)];
export const right = (yaw) => [Math.sin(yaw), Math.cos(yaw)];          // to the machine's right (clockwise from above)
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const approach = (v, target, maxStep) => (Math.abs(target - v) <= maxStep ? target : v + Math.sign(target - v) * maxStep);

/** World -> machine-local (lx forward, lz right). */
export function toLocal(px, pz, ox, oz, yaw) {
    const dx = px - ox, dz = pz - oz, f = fwd(yaw), r = right(yaw);
    return [dx * f[0] + dz * f[1], dx * r[0] + dz * r[1]];
}
export function fromLocal(lx, lz, ox, oz, yaw) {
    const f = fwd(yaw), r = right(yaw);
    return [ox + lx * f[0] + lz * r[0], oz + lx * f[1] + lz * r[1]];
}
export function inRect(px, pz, c) { return px >= c.x0 && px <= c.x1 && pz >= c.z0 && pz <= c.z1; }
export function inCircle(px, pz, c) { return Math.hypot(px - c.x, pz - c.z) <= c.r; }
export function inZone(px, pz, zone) { return zone.r !== undefined ? inCircle(px, pz, zone) : inRect(px, pz, zone); }
export function zoneCenter(z) { return z.r !== undefined ? [z.x, z.z] : [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2]; }

/** Oriented-box overlap push-out (2D SAT). a,b: {x,z,yaw,hx,hz}. Returns [pushX,pushZ] to move `a` out of `b`, or null. */
export function obbPush(a, b) {
    const axes = [fwd(a.yaw), right(a.yaw), fwd(b.yaw), right(b.yaw)];
    let best = Infinity, bestAxis = null;
    const dx = a.x - b.x, dz = a.z - b.z;
    for (const ax of axes) {
        const proj = (o) => {
            const f = fwd(o.yaw), r = right(o.yaw);
            return Math.abs(f[0] * ax[0] + f[1] * ax[1]) * o.hx + Math.abs(r[0] * ax[0] + r[1] * ax[1]) * o.hz;
        };
        const dist = Math.abs(dx * ax[0] + dz * ax[1]), overlap = proj(a) + proj(b) - dist;
        if (overlap <= 0) return null;
        if (overlap < best) { best = overlap; bestAxis = (dx * ax[0] + dz * ax[1]) >= 0 ? ax : [-ax[0], -ax[1]]; }
    }
    return [bestAxis[0] * best, bestAxis[1] * best];
}
