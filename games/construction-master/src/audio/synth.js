// Procedural audio (WebAudio, no files, no paid APIs). Respects the host mute (YouTube) via setAllowed().
export class Synth {
    constructor() { this.ctx = null; this.master = null; this.allowed = true; this.volume = 0.8; this.engines = new Map(); this.paused = false; this._reverseT = 0; this._hydro = new Map(); }
    /** Must be called from a user gesture (autoplay rules). Safe to call repeatedly. */
    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
            this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.allowed ? this.volume : 0; this.master.connect(this.ctx.destination);
            this.noiseBuf = this._noise();
        }
        if (this.ctx.state === 'suspended' && !this.paused && this.allowed) this.ctx.resume();
        return true;
    }
    _noise() { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 1, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
    setAllowed(a) { this.allowed = a; this._applyGain(); if (this.ctx) { if (!a) this.ctx.suspend(); else if (!this.paused) this.ctx.resume(); } }
    setVolume(v) { this.volume = v; this._applyGain(); }
    _applyGain() { if (this.master) this.master.gain.setTargetAtTime(this.allowed ? this.volume : 0, this.ctx.currentTime, 0.02); }
    /** Pause/resume everything (YouTube onPause/onResume): suspend the context entirely. */
    setPaused(p) { this.paused = p; if (!this.ctx) return; if (p) this.ctx.suspend(); else if (this.allowed) this.ctx.resume(); }

    _engine(id) {
        let e = this.engines.get(id); if (e) return e;
        const c = this.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
        o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o1.start(); o2.start();
        e = { o1, o2, f, g }; this.engines.set(id, e); return e;
    }
    /** Per-frame engine update: load 0..1 drives pitch/brightness; active machine is louder. */
    engine(id, load, active) {
        if (!this.ctx || !this.allowed) return; const e = this._engine(id), t = this.ctx.currentTime, base = id.startsWith('dumptruck') ? 46 : 38;
        const rpm = base + load * 52;
        e.o1.frequency.setTargetAtTime(rpm, t, 0.08); e.o2.frequency.setTargetAtTime(rpm * 0.502, t, 0.08);
        e.f.frequency.setTargetAtTime(260 + load * 520, t, 0.1);
        e.g.gain.setTargetAtTime((active ? 0.075 : 0.03) * (0.55 + load * 0.7), t, 0.12);
    }
    silenceEngines() { if (!this.ctx) return; for (const e of this.engines.values()) e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
    /** Hydraulic whine while a joint moves: rate 0..1. */
    hydraulics(key, rate) {
        if (!this.ctx || !this.allowed) return;
        let h = this._hydro.get(key);
        if (!h) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7; const g = this.ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(); h = { f, g }; this._hydro.set(key, h); }
        const t = this.ctx.currentTime; h.f.frequency.setTargetAtTime(500 + rate * 900, t, 0.05); h.g.gain.setTargetAtTime(Math.min(1, rate) * 0.05, t, 0.06);
    }
    /** Truck reversing alert: classic square beeps, 1 Hz. */
    reverseBeep(on, dt) {
        if (!this.ctx || !this.allowed || !on) { this._reverseT = 0; return; }
        this._reverseT += dt; if (this._reverseT >= 1) this._reverseT -= 1; if (this._reverseT < dt) this._tone(1000, 0.22, 'square', 0.05);
    }
    _tone(freq, dur, type = 'sine', vol = 0.1, when = 0) {
        if (!this.ctx || !this.allowed) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when;
        o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
    }
    _burst(dur, freq, vol, q = 1) {
        if (!this.ctx || !this.allowed) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5, dur + 0.05);
    }
    thud(strength = 1) { this._burst(0.18, 220 + strength * 120, 0.25 * Math.min(1, strength), 0.7); this._tone(70, 0.16, 'sine', 0.12 * Math.min(1, strength)); }
    pour() { this._burst(0.12, 900, 0.08); }
    deliver() { this._burst(0.25, 500, 0.12); }
    click() { this._tone(740, 0.06, 'triangle', 0.06); }
    switchVehicle() { this._tone(330, 0.09, 'triangle', 0.08); this._tone(495, 0.12, 'triangle', 0.08, 0.07); }
    objective() { this._tone(660, 0.12, 'triangle', 0.1); this._tone(880, 0.18, 'triangle', 0.1, 0.09); }
    won() { [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.35, 'triangle', 0.12, i * 0.12)); }
    failed() { [392, 330, 262].forEach((f, i) => this._tone(f, 0.4, 'sawtooth', 0.07, i * 0.16)); }
}
