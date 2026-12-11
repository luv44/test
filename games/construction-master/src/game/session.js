// A play session: owns the World, Renderer, Input and the frame loop. Loaded lazily (three + Jolt) when a level starts.
import { World } from '../sim/world.js';
import { PhysicsWorld } from '../sim/physics.js';
import { Renderer } from '../render/engine.js';
import { Input } from '../ui/input.js';
import { Blocks } from '../sim/mission.js';
import { h } from '../ui/dom.js';

const TUT = [
    { id: 'look', title: 'Look around: drag to rotate the camera, scroll or pinch to zoom.', keys: 'Drag with the mouse, scroll wheel to zoom.', touch: 'Drag one finger to rotate, pinch to zoom.', done: (s) => s.input.camMoved > 3 },
    { id: 'drive', title: 'Drive the excavator a little closer to the soil pile.', keys: 'W / S to drive, A / D to turn.', touch: 'Use the left stick.', done: (s) => s.moved('excavator') > 1.2 },
    { id: 'dig', title: 'Lower the bucket into the pile, curl it and fill it with soil.', keys: '↓ lowers the boom · Q/E move the arm · Z curls the bucket. Drag the bucket through the soil.', touch: 'Right stick down lowers the boom; ARM and CURL buttons shape the dig.', done: (s) => (s.world.byId.get('excavator')?.bucket.fill ?? 0) > 0.5 },
    { id: 'load', title: 'Swing over the dump truck and empty the bucket into its bed.', keys: '← / → swing the cab, X dumps the bucket. Raise the boom first.', touch: 'Right stick left/right swings. Hold DUMP to empty.', done: (s) => s.truckLoad() > 0.4 },
    { id: 'switch', title: 'Switch to the dump truck.', keys: 'Press Tab or 2.', touch: 'Tap the Dump Truck button at the bottom.', done: (s) => s.world.activeId === 'dumptruck' },
    { id: 'haul', title: 'Drive the truck to the blue dump zone. Back the rear in to unload.', keys: 'W / S drive, A / D steer. Hold E to raise the bed once stopped in the zone.', touch: 'Left stick drives. Stop, then hold BED UP.', done: (s) => s.world.stats.delivered > 0.2 },
    { id: 'finish', title: 'Great! Keep digging and hauling until the contract objective is complete.', keys: 'Tab switches machines.', touch: 'Use the vehicle buttons to switch.', done: () => false }
];

export class Session {
    static async start(ctx, level, canvas) {
        const s = new Session(ctx, level, canvas); await s.init(); return s;
    }
    constructor(ctx, level, canvas) {
        this.ctx = ctx; this.level = level; this.canvas = canvas; this.paused = false; this.over = false; this.raf = 0; this.last = 0; this.acc = 0; this.frames = 0; this.fpsWin = []; this.tutIndex = -1;
        this.moveStart = {}; this.timeScale = ctx.timeScale ?? 1; this.firstFrame = null;
    }
    settings() { return this.ctx.getSave().settings; }
    vibrate(ms) { if (this.settings().haptics && navigator.vibrate) navigator.vibrate(ms); }
    async init() {
        const physics = await PhysicsWorld.create();
        const { createNav } = await import('../sim/nav.js');     // lazy: Recast (web build) is only fetched once a level starts
        const nav = await createNav(this.level);
        this.world = await World.create(this.level, { physics, nav });
        this.renderer = new Renderer(this.canvas, this.world, { quality: this.settings().quality });
        this.input = new Input(this); this.input.type = this.world.active.type ?? this.world.activeId;
        for (const m of this.world.machines) this.moveStart[m.id] = [m.x, m.z];
        this.onResize = () => { this.renderer.resize(); this.input.buildTouch(this.ctx.root); };
        window.addEventListener('resize', this.onResize);
        this.input.buildTouch(this.ctx.root);
        const t = this.level.tutorial && !this.ctx.getSave().tutorialDone && this.settings().tutorialHints; this.tutIndex = t ? 0 : -1;
        this.ctx.ui.showHUD(this.level, this.world.playable.map((m) => ({ id: m.id, type: m.type ?? m.id })));
        this.ctx.ui.setVehicles(this.world.playable.map((m) => ({ id: m.id, type: m.type ?? m.id })), this.world.activeId);
        this.arrow = h('div', { class: 'arrow', id: 'objective-arrow', text: '▼' }); this.ctx.root.append(this.arrow);
        this.touchModeFn = () => this.input.touchWanted(); this.ctx.touchMode = this.touchModeFn;
        this.refreshTutorial(true);
        this.last = performance.now(); this.raf = requestAnimationFrame((t2) => this.loop(t2));
    }
    get type() { const m = this.world.active; return m.type ?? this.world.activeId; }
    moved(id) { const m = this.world.byId.get(id), s = this.moveStart[id]; return m ? Math.hypot(m.x - s[0], m.z - s[1]) : 0; }
    truckLoad() { const t = this.world.byId.get('dumptruck'); return t ? this.world.loadOf(t) : 0; }

    refreshTutorial(force) {
        if (this.tutIndex < 0) return this.ctx.ui.setTutorial(null);
        // Steps never block: if the player already did something later in the list, skip ahead to it.
        let far = this.tutIndex - 1; for (let j = this.tutIndex; j < TUT.length - 1; j++) if (TUT[j].done(this)) far = j;
        if (far >= this.tutIndex) { this.tutIndex = far + 1; this.ctx.audio.objective(); force = true; if (this.tutIndex === TUT.length - 1) { this.ctx.tutorialDone(); this.tutEnd = this.world.time + 8; } }
        if (this.tutEnd && this.world.time > this.tutEnd) { this.tutIndex = -1; this.tutEnd = 0; this.ctx.ui.setTutorial(null); return; }
        if (force) this.ctx.ui.setTutorial(TUT[this.tutIndex], this.tutIndex, TUT.length);
    }
    requestPause() { if (this.over) return; if (this.paused) { /* Esc closes the pause dialog */ this.ctx.resume(); this.ctx.ui.closeModal(); } else this.ctx.pause(); }
    setPaused(p) { this.paused = p; this.world.paused = p; this.world.clearControls(); this.ctx.audio.setPaused(p); if (p) { this.ctx.audio.silenceEngines(); } this.last = performance.now(); }
    switchTo(id) { if (this.world.switchTo(id)) { this.afterSwitch(); } }
    cycle(d) { this.world.cycleVehicle(d); this.afterSwitch(); }
    afterSwitch() {
        this.world.clearControls(); this.input.refreshType(this.type); this.ctx.audio.switchVehicle();
        this.ctx.ui.setVehicles(this.world.playable.map((m) => ({ id: m.id, type: m.type ?? m.id })), this.world.activeId);
    }

    loop(now) {
        this.raf = requestAnimationFrame((t) => this.loop(t));
        const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
        if (this.paused) { this.renderer.frame(0); return; }
        const w = this.world;
        if (!this.ctx.manual) { w.clearControls(); w.setControls(this.input.controls(this.type)); w.advance(dt * this.timeScale, 0.1 * this.timeScale); }
        this.handleEvents(); this.updateAudio(dt);
        this.renderer.frame(dt);
        this.frames++; this.fpsWin.push(dt); if (this.fpsWin.length > 90) this.fpsWin.shift();
        if (this.frames % 4 === 0) { this.ctx.ui.updateHUD(w.snapshot()); this.refreshTutorial(); this.updateArrow(); }
        if (this.firstFrame === null) { this.firstFrame = now; this.ctx.onFirstFrame?.(); }
    }
    /** Test hook (?test=1&manual=1): advance the sim n fixed steps using the live keyboard/touch state; the clock is the only thing replaced. */
    stepManual(n) {
        const w = this.world;
        for (let i = 0; i < n && !this.paused; i++) { w.clearControls(); w.setControls(this.input.controls(this.type)); w.step(); this.handleEvents(); }
        return w.time;
    }
    /** World point the objective arrow should point at (zone centre, next empty block slot, or the haul sites). */
    targetPoint() {
        const w = this.world, L = this.level.zones ?? {};
        for (const o of w.mission.objectives) {
            if (o.done) continue;
            if (o.type === 'haul') {
                const loaded = this.truckLoad() > 0.8 || (w.activeId.startsWith('dumptruck') && w.stats.delivered > 0), z = (loaded && L.dump) ? L.dump : (L.dig ?? L.dump);
                return z ? { x: z.x ?? (z.x0 + z.x1) / 2, z: z.z ?? (z.z0 + z.z1) / 2, dump: z === L.dump } : null;
            }
            if (o.zone) return { x: o.zone.x ?? (o.zone.x0 + o.zone.x1) / 2, z: o.zone.z ?? (o.zone.z0 + o.zone.z1) / 2 };
            if (o.type === 'placeBlocks') { const f = new Set(Blocks.slotsFilled(o, w)), s = o.slots.find((_, i) => !f.has(i)); if (s) return { x: s.x, z: s.z, dump: true }; }
        }
        return null;
    }
    updateArrow() {
        const a = this.arrow; if (!a) return; const t = this.targetPoint(); if (!t) { a.style.display = 'none'; return; }
        const p = this.renderer.project(t.x, 5, t.z), W = this.canvas.clientWidth, H = this.canvas.clientHeight, m = 38;
        a.style.display = ''; a.style.left = Math.max(m, Math.min(W - m, p.x)) + 'px'; a.style.top = Math.max(m + 60, Math.min(H - 120, p.y)) + 'px';
        a.style.color = t.dump ? 'var(--blue)' : 'var(--yellow)';
    }
    handleEvents() {
        const w = this.world, A = this.ctx.audio;
        for (const e of w.events.splice(0)) {
            if (e.type === 'bump') { A.thud(1); this.renderer.cam.shake = 0.5; this.vibrate(30); }
            else if (e.type === 'pour') A.pour();
            else if (e.type === 'grab' || e.type === 'release') A.thud(0.6);
            else if (e.type === 'deliver') A.deliver();
            else if (e.type === 'spill') A.thud(0.4);
            else if (e.type === 'objective') A.objective();
            else if (e.type === 'won' || e.type === 'failed') this.finish(e.result);
        }
    }
    updateAudio(dt) {
        const A = this.ctx.audio, w = this.world;
        for (const m of w.machines) A.engine(m.id, Math.min(1, (m.moving ?? Math.abs(m.speed ?? 0) / 8)), m.id === w.activeId);
        for (const m of w.machines) {
            const c = m.controls, id = m.id;
            if (m.type === 'excavator') { A.hydraulics(id + 'boom', Math.abs(c.boom)); A.hydraulics(id + 'arm', Math.abs(c.arm)); A.hydraulics(id + 'bucket', Math.abs(c.bucket)); A.hydraulics(id + 'swing', Math.abs(c.swing) * 0.6); }
            else if (m.type === 'loader') { A.hydraulics(id + 'lift', Math.abs(c.lift)); A.hydraulics(id + 'tilt', Math.abs(c.tilt)); }
            else if (m.type === 'bulldozer') A.hydraulics(id + 'blade', Math.abs(c.blade));
            else if (m.type === 'crane') { A.hydraulics(id + 'slew', Math.abs(c.slew) * 0.6); A.hydraulics(id + 'trolley', Math.abs(c.trolley) * 0.5); A.hydraulics(id + 'hoist', Math.abs(c.hoist) * 0.7); }
        }
        const trucks = w.machines.filter((m) => m.type === 'dumptruck'); for (const t of trucks) A.hydraulics(t.id + 'bed', Math.abs(t.controls.tip) * (Math.abs(t.speed) < 1.2 ? 1 : 0)); A.reverseBeep(w.machines.some((m) => m.speed < -0.2 && (m.type === 'dumptruck' || m.type === 'loader')), dt);
    }
    finish(result) {
        if (this.over) return; this.over = true; this.world.clearControls();
        result.won = result.state === 'won'; this.ctx.audio[result.won ? 'won' : 'failed'](); this.ctx.audio.silenceEngines();
        this.ctx.onResult(result);
    }
    fps() { if (!this.fpsWin.length) return 0; const avg = this.fpsWin.reduce((a, b) => a + b, 0) / this.fpsWin.length; return Math.round(1 / avg); }
    dispose() {
        cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.onResize); this.input.dispose(); this.arrow?.remove();
        this.world.dispose(); this.renderer.dispose(); this.canvas.remove(); this.ctx.audio.silenceEngines();
    }
}
