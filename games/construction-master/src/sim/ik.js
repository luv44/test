// Analytic inverse kinematics for the excavator arm plane. Used by bots/tests and the tutorial's "ghost" hints.
import { EXC } from './excavator.js';

/** Joint angles that put the cutting edge at local (fx, y) with the bucket's world angle a3 (radians). null if unreachable. */
export function solveArm(fx, y, a3) {
    const [px, py] = EXC.pivot, wx = fx - EXC.L3 * Math.cos(a3), wy = y - EXC.L3 * Math.sin(a3);
    const dx = wx - px, dy = wy - py, d = Math.hypot(dx, dy), { L1, L2 } = EXC;
    if (d > L1 + L2 - 1e-3 || d < Math.abs(L1 - L2) + 1e-3) return null;
    const phi = Math.atan2(dy, dx), alpha = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const a1 = phi + alpha;                                   // elbow up
    const a2abs = Math.atan2(wy - (py + L1 * Math.sin(a1)), wx - (px + L1 * Math.cos(a1)));
    const sol = { boom: a1, arm: a2abs - a1, bucket: a3 - a2abs };
    const ok = sol.boom >= EXC.boom[0] - 1e-3 && sol.boom <= EXC.boom[1] + 1e-3 && sol.arm >= EXC.arm[0] - 1e-3 && sol.arm <= EXC.arm[1] + 1e-3 && sol.bucket >= EXC.bucket[0] - 1e-3 && sol.bucket <= EXC.bucket[1] + 1e-3;
    return ok ? sol : null;
}
