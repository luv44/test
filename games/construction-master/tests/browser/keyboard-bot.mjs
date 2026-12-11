// Plays Mission 1 in a real browser using ONLY keyboard events (no direct sim access). Reads public state from window.__cm (test mode).
import { solveArm } from '../../src/sim/ik.js';

const D = Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const KEY = { boomUp: 'ArrowUp', boomDown: 'ArrowDown', swingL: 'ArrowLeft', swingR: 'ArrowRight', armIn: 'q', armOut: 'e', curl: 'z', dump: 'x', fwd: 'w', back: 's', left: 'a', right: 'd' };

export class KeyboardBot {
    constructor(page, { log = () => {} } = {}) { this.page = page; this.held = new Set(); this.log = log; this.digCount = 0; this.s = null; }
    async refresh() { this.s = await this.page.evaluate(() => window.__cm.state); return this.s; }
    async keys(want) {   // want: array of key names to hold
        const next = new Set(want);
        for (const k of this.held) if (!next.has(k)) { await this.page.keyboard.up(k); this.held.delete(k); }
        for (const k of next) if (!this.held.has(k)) { await this.page.keyboard.down(k); this.held.add(k); }
    }
    async release() { await this.keys([]); }
    async until(cond, maxSimSeconds, each) {
        const t0 = (await this.refresh()).time;
        for (;;) {
            const s = this.s;
            if (s.mission.state !== 'running') return false;
            if (cond(s)) { await this.release(); return true; }
            if (s.time - t0 > maxSimSeconds) { await this.release(); return false; }
            await this.keys(each(s).filter(Boolean)); await this.page.evaluate((n) => window.__cm.step(n), this.stepsPerPoll ?? 3); await this.refresh();
        }
    }
    get ex() { return this.s.machines.excavator; } get tr() { return this.s.machines.dumptruck; }

    poseKeys(pose, tol) {
        const e = this.ex, k = [], d = { boom: pose.boom - e.boomA, arm: pose.arm - e.armA, bucket: pose.bucket - e.bucketA, swing: pose.swing === undefined ? 0 : pose.swing - e.swing };
        if (d.boom > tol) k.push(KEY.boomUp); else if (d.boom < -tol) k.push(KEY.boomDown);
        if (d.arm > tol) k.push(KEY.armOut); else if (d.arm < -tol) k.push(KEY.armIn);
        if (d.bucket > tol) k.push(KEY.dump); else if (d.bucket < -tol) k.push(KEY.curl);
        if (d.swing > tol) k.push(KEY.swingL); else if (d.swing < -tol) k.push(KEY.swingR);
        return k;
    }
    async goPose(pose, maxSeconds = 25) { return this.until(() => this.poseKeys(pose, 0.06).length === 0, maxSeconds, () => this.poseKeys(pose, 0.03)); }
    poseAt(fx, y, a3deg) { const s = solveArm(fx, y, a3deg * D); if (!s) throw new Error(`unreachable ${fx},${y},${a3deg}`); return s; }
    poseNear(fx, y, a3deg) { for (const dy of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) for (const da of [0, -10, 10, -20, 20]) { const s = solveArm(fx, y + dy, (a3deg + da) * D); if (s) return s; } throw new Error('no pose'); }

    async digCycle(terrainHeight) {
        const reaches = [6.4, 5.6, 4.8, 6.0, 5.2, 4.4], lat = [0, 0.18, -0.18, 0.3, -0.3, 0], e = this.ex;
        let pick = null;
        for (let i = 0; i < 12 && !pick; i++) {
            const k = this.digCount++ % reaches.length, r = reaches[k], sw = lat[k];
            const surf = await terrainHeight(e.x + Math.cos(e.yaw + sw) * (r + 0.9), e.z - Math.sin(e.yaw + sw) * (r + 0.9));
            if (surf > 0.9) pick = { r, sw, surf };
        }
        if (!pick) pick = { r: 5.6, sw: 0, surf: 1 };
        const { r, sw, surf } = pick, T = -Math.PI / 2;
        await this.goPose({ ...this.poseNear(r + 0.5, surf + 1.4, -100), swing: sw });
        await this.goPose(this.poseNear(r, Math.max(0.2, surf - 0.5), -100));
        await this.goPose(this.poseNear(Math.max(3.6, r - 2.2), Math.max(0, surf - 1.1), -150));
        await this.goPose(this.poseAt(4.2, 3.6, -150));
        await this.goPose({ ...this.poseAt(6.0, 3.8, -150), swing: T });
        await this.goPose({ ...this.poseAt(7.0, 4.0, -45), swing: T });
        await this.until((s) => s.machines.excavator.fill < 1e-3, 5, (s) => [KEY.dump]);
        await this.until(() => false, 0.7, () => []).catch(() => {});
        await this.goPose({ ...this.poseAt(6.0, 3.8, -150), swing: T });
    }

    /** Drive the truck (keyboard) towards a point. */
    async driveTo(tx, tz, { radius = 1.2, maxSeconds = 45 } = {}) {
        return this.until((s) => Math.hypot(tx - s.machines.dumptruck.x, tz - s.machines.dumptruck.z) < radius, maxSeconds, (s) => {
            const t = s.machines.dumptruck, dx = tx - t.x, dz = tz - t.z, d = Math.hypot(dx, dz), err = wrap(Math.atan2(-dz, dx) - t.yaw), k = [];
            if (Math.abs(err) > 0.08) k.push(err > 0 ? KEY.left : KEY.right);
            const stop = (t.speed * t.speed) / (2 * 7);
            if (stop > d - radius) k.push(KEY.back); else if (d > radius) k.push(KEY.fwd);
            return k;
        });
    }
    async brake(seconds = 1.5) { await this.until(() => false, seconds, (s) => [s.machines.dumptruck.speed > 0.3 ? KEY.back : s.machines.dumptruck.speed < -0.3 ? KEY.fwd : '']); await this.release(); }
    async tip(up) { return this.until((s) => (up ? s.machines.dumptruck.tilt >= 0.99 * 58 * D : s.machines.dumptruck.tilt <= 0.002), 16, () => [up ? 'e' : 'q']); }
    async switchTo(id) { await this.release(); await this.page.keyboard.press('Tab'); await this.refresh(); if (this.s.active !== id) { await this.page.keyboard.press('Tab'); await this.refresh(); } }
}

/** Full Mission 1 via keyboard. Returns the final state. */
export async function playMission1(bot, { maxSimSeconds = 590 } = {}) {
    const hh = (x, z) => bot.page.evaluate(([a, b]) => window.__cm.heightAt(a, b), [x, z]);
    await bot.refresh();
    const missionOver = () => bot.s.mission.state !== 'running';
    const dump = { x: 15, z: 14 }, loadAt = [-2.0, 7.0];
    await bot.switchTo('dumptruck');
    await bot.driveTo(loadAt[0], loadAt[1], { radius: 0.9 }); await bot.brake(1.5);
    await bot.switchTo('excavator');
    let trips = 0;
    while (!missionOver() && bot.s.time < maxSimSeconds) {
        const remaining = 10 - bot.s.stats.delivered, want = Math.min(4.9, remaining + 0.4);
        while (!missionOver() && bot.tr.load < want && bot.s.time < maxSimSeconds) { await bot.digCycle(hh); bot.log('load', bot.tr.load.toFixed(2)); }
        await bot.goPose({ ...bot.poseAt(6.5, 3.2, -100), swing: 0 });
        if (missionOver()) break;
        await bot.switchTo('dumptruck');
        const t = bot.tr, ux = dump.x - t.x, uz = dump.z - t.z, ul = Math.hypot(ux, uz);
        await bot.driveTo(dump.x + (ux / ul) * 3.0, dump.z + (uz / ul) * 3.0, { radius: 1.4 }); await bot.brake(2);
        await bot.tip(true); await bot.until(() => false, 5, () => []); await bot.tip(false);
        trips++; bot.log('tipped; delivered', bot.s.stats.delivered.toFixed(2));
        if (missionOver()) break;
        for (const wp of [[6, 19], [-14, 19], [-15, loadAt[1]]]) await bot.driveTo(wp[0], wp[1], { radius: 2.2 });
        await bot.driveTo(loadAt[0], loadAt[1], { radius: 0.9 }); await bot.brake(1.5);
        await bot.switchTo('excavator');
    }
    await bot.release(); await bot.refresh();
    return { trips, state: bot.s.mission.state, s: bot.s };
}
