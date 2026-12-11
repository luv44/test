// Input: keyboard, touch sticks/hold buttons and camera gestures. Everything funnels into world.setControls(),
// the same path the Node bots use, so tests exercise the real control mapping.
import { h } from './dom.js';

const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const KEYS = {
    excavator: { drive: ['w', 's'], turn: ['a', 'd'], boom: ['arrowup', 'arrowdown'], swing: ['arrowleft', 'arrowright'], arm: ['e', 'q'], bucket: ['x', 'z'] },
    dumptruck: { throttle: ['w', 's'], steer: ['d', 'a'], tip: ['e', 'q'] },
    loader: { throttle: ['w', 's'], steer: ['d', 'a'], lift: ['arrowup', 'arrowdown'], tilt: ['x', 'z'] },
    bulldozer: { drive: ['w', 's'], turn: ['a', 'd'], blade: ['arrowup', 'arrowdown'] },
    roller: { throttle: ['w', 's'], steer: ['d', 'a'] },
    crane: { slew: ['arrowleft', 'arrowright'], trolley: ['arrowup', 'arrowdown'], hoist: ['e', 'q'], grab: [' ', ''] }
};
// pair = [positive key, negative key]. NB excavator: turn>0 = left turn (A), swing>0 = left (arrow-left), truck steer>0 = right (D).
const HELP = {
    excavator: '<b>W/S</b> drive · <b>A/D</b> turn · <b>←/→</b> swing · <b>↑/↓</b> boom · <b>Q/E</b> arm · <b>Z/X</b> bucket · <b>Tab</b> switch',
    dumptruck: '<b>W/S</b> drive · <b>A/D</b> steer · <b>E/Q</b> bed up/down · <b>Tab</b> switch',
    loader: '<b>W/S</b> drive · <b>A/D</b> steer · <b>↑/↓</b> lift arm · <b>Z/X</b> curl/dump bucket · <b>Tab</b> switch',
    bulldozer: '<b>W/S</b> drive · <b>A/D</b> turn · <b>↑/↓</b> raise/lower blade · <b>Tab</b> switch',
    roller: '<b>W/S</b> drive · <b>A/D</b> steer · <b>Tab</b> switch',
    crane: '<b>←/→</b> swing jib · <b>↑/↓</b> trolley out/in · <b>E/Q</b> hook up/down · <b>Space</b> grab / release'
};
const RSTICK = { excavator: 'SWING / BOOM', loader: 'TILT / LIFT', bulldozer: 'BLADE', crane: 'HOOK' };

export class Input {
    constructor(session) {
        this.s = session; this.keys = new Set(); this.stick = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } }; this.hold = {};
        this.camMoved = 0; this.touchRoot = null; this._ptrs = new Map(); this._bound = [];
        const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); this._bound.push([t, ev, fn, o]); };
        on(window, 'keydown', (e) => this._key(e, true)); on(window, 'keyup', (e) => this._key(e, false));
        on(window, 'blur', () => { this.keys.clear(); });
        const cv = session.canvas;
        on(cv, 'pointerdown', (e) => { cv.setPointerCapture?.(e.pointerId); this._ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this._pinch = null; });
        on(cv, 'pointermove', (e) => this._move(e));
        const up = (e) => { this._ptrs.delete(e.pointerId); this._pinch = null; };
        on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
        on(cv, 'wheel', (e) => { e.preventDefault(); this.s.renderer.zoomCamera(Math.exp(Math.sign(e.deltaY) * 0.12)); this.camMoved += 0.2; }, { passive: false });
        on(cv, 'contextmenu', (e) => e.preventDefault());
    }
    dispose() { for (const [t, ev, fn, o] of this._bound) t.removeEventListener(ev, fn, o); this.touchRoot?.remove(); this.help?.remove(); }

    _key(e, down) {
        if (e.target?.tagName === 'SELECT' || e.target?.tagName === 'INPUT') return;
        const k = e.key.toLowerCase();
        if (k === 'escape') { if (down) this.s.requestPause(); return; }     // never preventDefault Esc
        if (k === 'p' && down) { this.s.requestPause(); return; }
        if (this.s.paused) return;
        if (down && k === 'tab') { e.preventDefault(); this.s.cycle(e.shiftKey ? -1 : 1); return; }
        if (down && /^[1-9]$/.test(k)) { const m = this.s.world.playable[Number(k) - 1]; if (m) this.s.switchTo(m.id); return; }
        const used = new Set(Object.values(KEYS).flatMap((t) => Object.values(t).flat()).filter(Boolean));
        if (used.has(k)) { e.preventDefault(); down ? this.keys.add(k) : this.keys.delete(k); }
    }
    _move(e) {
        const p = this._ptrs.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        const sens = this.s.settings().sensitivity;
        if (this._ptrs.size === 1) { this.s.renderer.rotateCamera(-dx * 0.006 * sens, dy * 0.005 * sens); this.camMoved += Math.hypot(dx, dy) * 0.01; }
        else if (this._ptrs.size === 2) {
            const [a, b] = [...this._ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
            if (this._pinch) { this.s.renderer.zoomCamera(this._pinch / Math.max(20, d)); this.camMoved += 0.2; } this._pinch = d;
        }
    }

    // ---------- touch UI ----------
    touchWanted() { const t = this.s.settings().touch; return t === 'on' || (t === 'auto' && matchMedia('(pointer: coarse)').matches); }
    buildTouch(root) {
        this.touchRoot?.remove(); this.help?.remove(); this.touchRoot = null; this.help = null;
        if (this.touchWanted()) {
            const t = this.touchRoot = h('div', { id: 'touch' }); root.append(t); this.holdEls = {}; this.stickEls = {};
            this._stick(t, 'L', 'DRIVE', { left: 'calc(var(--sal) + 18px)', bottom: 'calc(var(--sab) + 18px)' });
            this._stick(t, 'R', RSTICK[this.type] ?? '', { right: 'calc(var(--sar) + 18px)', bottom: 'calc(var(--sab) + 18px)' });
            const btn = (key, label, pos) => { const b = h('button', { class: 'hold', 'data-hold': key, 'aria-label': label, style: pos, text: label }); this._holdBtn(b, key); t.append(b); this.holdEls[key] = b; };
            this.rebuildButtons = () => {
                for (const b of Object.values(this.holdEls)) b.remove(); this.holdEls = {};
                const R = 'calc(var(--sar) + 18px)', BR = 'calc(var(--sab) + 148px)', BR2 = 'calc(var(--sab) + 198px)';
                if (this.type === 'excavator') {
                    btn('armIn', 'ARM IN', { right: `calc(${R} + 68px)`, bottom: BR }); btn('armOut', 'ARM OUT', { right: R, bottom: BR });
                    btn('curl', 'CURL', { right: `calc(${R} + 68px)`, bottom: BR2 }); btn('dump', 'DUMP', { right: R, bottom: BR2 });
                } else if (this.type === 'crane') {
                    btn('grab', 'GRAB / DROP', { right: R, bottom: BR });
                } else if (this.type === 'dumptruck') {
                    btn('bedUp', 'BED UP', { right: R, bottom: 'calc(var(--sab) + 18px)' }); btn('bedDown', 'BED DOWN', { right: `calc(${R} + 68px)`, bottom: 'calc(var(--sab) + 18px)' });
                }
            };
            this.rebuildButtons();
        } else {
            this.help = h('div', { class: 'kbhelp', id: 'kbhelp' }); root.append(this.help);
        }
        this.refreshType(this.type);
    }
    refreshType(type) {
        this.type = type; this.hold = {}; this.stick.L.x = this.stick.L.y = this.stick.R.x = this.stick.R.y = 0;
        if (this.touchRoot) { this.rebuildButtons?.(); const lab = this.touchRoot.querySelector('[data-stick="R"] .lab'); if (lab) lab.textContent = RSTICK[type] ?? ''; const r = this.touchRoot.querySelector('[data-stick="R"]'); if (r) r.style.display = RSTICK[type] ? '' : 'none'; }
        if (this.help) this.help.innerHTML = HELP[type] ?? '';
    }
    _holdBtn(b, key) {
        const set = (v) => { this.hold[key] = v; b.classList.toggle('down', v); };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); set(true); this.s.vibrate(8); });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => set(false));
    }
    _stick(parent, name, label, pos) {
        const el = h('div', { class: 'stick', 'data-stick': name, style: pos }, h('div', { class: 'lab', text: label }), h('div', { class: 'knob' })); parent.append(el);
        const knob = el.querySelector('.knob'); let id = null;
        const upd = (e) => {
            const r = el.getBoundingClientRect(), R = r.width / 2; let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const len = Math.hypot(dx, dy), m = Math.min(1, len / R);
            if (len > 0) { dx /= len; dy /= len; } const dead = m < 0.12 ? 0 : (m - 0.12) / 0.88;
            this.stick[name].x = dx * dead; this.stick[name].y = -dy * dead; knob.style.transform = `translate(${dx * m * R * 0.62}px,${dy * m * R * 0.62}px)`;
        };
        const end = () => { id = null; this.stick[name].x = this.stick[name].y = 0; knob.style.transform = ''; };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; el.setPointerCapture?.(id); upd(e); });
        el.addEventListener('pointermove', (e) => { if (e.pointerId === id) upd(e); });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, end);
    }

    /** Called every frame: translate raw input into control values for the active machine. */
    controls(type) {
        const k = (p) => (this.keys.has(p[0]) ? 1 : 0) - (this.keys.has(p[1]) ? 1 : 0), h2 = this.hold, L = this.stick.L, R = this.stick.R;
        const hb = (a, b) => (h2[a] ? 1 : 0) - (h2[b] ? 1 : 0);
        if (type === 'excavator') {
            const K = KEYS.excavator;
            return { drive: clamp1(k(K.drive) + L.y), turn: clamp1(k(K.turn) - L.x), swing: clamp1(k(K.swing) - R.x), boom: clamp1(k(K.boom) + R.y), arm: clamp1(k(K.arm) + hb('armOut', 'armIn')), bucket: clamp1(k(K.bucket) + hb('dump', 'curl')) };
        }
        if (type === 'loader') { const K = KEYS.loader; return { throttle: clamp1(k(K.throttle) + L.y), steer: clamp1(k(K.steer) + L.x), lift: clamp1(k(K.lift) + R.y), tilt: clamp1(k(K.tilt) + R.x) }; }
        if (type === 'bulldozer') { const K = KEYS.bulldozer; return { drive: clamp1(k(K.drive) + L.y), turn: clamp1(k(K.turn) - L.x), blade: clamp1(k(K.blade) + R.y) }; }
        if (type === 'roller') { const K = KEYS.roller; return { throttle: clamp1(k(K.throttle) + L.y), steer: clamp1(k(K.steer) + L.x) }; }
        if (type === 'crane') { const K = KEYS.crane; return { slew: clamp1(k(K.slew) - L.x), trolley: clamp1(k(K.trolley) + L.y), hoist: clamp1(k(K.hoist) + R.y), grab: this.keys.has(' ') || h2.grab ? 1 : 0 }; }
        const K = KEYS.dumptruck;
        return { throttle: clamp1(k(K.throttle) + L.y), steer: clamp1(k(K.steer) + L.x), tip: clamp1(k(K.tip) + hb('bedUp', 'bedDown')) };
    }
}
