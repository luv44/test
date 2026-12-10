// Platform layer: persistence, audio permission and pause/resume for both targets.
//   web:     localStorage, standard visibility handling
//   youtube: ONLY YouTube Playables SDK (cloud save, onPause/onResume, audio setting). Certification rules:
//            no other save mechanism, no Page Visibility API, no navigator.language, saveData only after loadData.
import { YouTubePlayables } from './YouTubePlayables.js';

const KEY = 'construction-master-save-v1';
const isYT = () => typeof __TARGET__ !== 'undefined' && __TARGET__ === 'youtube';

export const platform = {
    target: typeof __TARGET__ !== 'undefined' ? __TARGET__ : 'web',
    loaded: false,
    _pauseHandlers: [], _audioHandlers: [], _saveTimer: null, _pending: null,

    boot(cb) { YouTubePlayables.boot(cb); },

    /** Resolves the saved object (or null). Saving stays DISABLED until the real cloud save has arrived: if loadData is slow (>3 s)
     *  we start the game from defaults but keep `loaded` false so defaults can never overwrite the player's cloud save.
     *  When the late save arrives, onLateLoad(raw) lets the game merge it. */
    async load() {
        let data = null;
        try {
            if (isYT()) {
                const p = YouTubePlayables.loadData();
                try { data = (await YouTubePlayables.withTimeout(p, 3000)) ?? null; this.loaded = true; }
                catch (e) {
                    console.warn('loadData slow; saves disabled until it arrives', e);
                    p.then((late) => { this.loaded = true; this.onLateLoad?.(late ?? null); }, () => { /* load failed: keep saving disabled this session */ });
                }
            } else { const raw = localStorage.getItem(KEY); data = raw ? JSON.parse(raw) : null; this.loaded = true; }
        } catch (e) { console.warn('load failed', e); this.loaded = !isYT(); }
        return data;
    },

    /** Debounced save (progress milestones call save(); a flush happens on pause). */
    save(data) {
        if (!this.loaded) return Promise.resolve();   // never save before load completed
        this._pending = data;
        clearTimeout(this._saveTimer);
        return new Promise((resolve) => { this._saveTimer = setTimeout(() => this.flush().then(resolve), 250); });
    },
    async flush() {
        clearTimeout(this._saveTimer);
        const data = this._pending; this._pending = null;
        if (!data || !this.loaded) return;
        try {
            if (isYT()) await YouTubePlayables.saveData(data);
            else localStorage.setItem(KEY, JSON.stringify(data));
        } catch (e) { console.warn('save failed', e); }
    },

    firstFrameReady() { YouTubePlayables.firstFrameReady(); },
    gameReady() { YouTubePlayables.gameReady(); },
    sendScore(n) { YouTubePlayables.sendScore(Math.max(0, Math.floor(n))); },

    /** Is sound allowed by the host? (YouTube mute button / system setting). */
    audioAllowed() { return isYT() ? YouTubePlayables.isAudioEnabled() !== false : true; },
    onAudioChange(fn) {
        this._audioHandlers.push(fn);
        if (isYT() && this._audioHandlers.length === 1) YouTubePlayables.setAudioChangeCallback((enabled) => this._audioHandlers.forEach((h) => h(enabled)));
    },

    /** pause/resume come from the SDK in the YouTube build, and from the Page Visibility API only in the web build. */
    onPauseResume(pause, resume) {
        if (isYT()) { YouTubePlayables.setOnPause(pause); YouTubePlayables.setOnResume(resume); }
        else document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
    }
};
