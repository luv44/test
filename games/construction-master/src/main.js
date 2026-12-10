// Entry point. Order matters for YouTube Playables: SDK first (index.html) -> splash visible -> firstFrameReady ->
// load cloud save -> menu -> gameReady (only when interactive). The 3D engine + Jolt load lazily when a level starts.
import { platform } from './platform/platform.js';
import { Synth } from './audio/synth.js';
import { UI } from './ui/ui.js';
import { sanitizeSave, applyResult, buy, defaultSave, isUnlocked, mergeSaves } from './sim/economy.js';
import { LEVELS, SANDBOX, levelById } from './sim/levels.js';
import { h } from './ui/dom.js';

const params = new URLSearchParams(location.search);
const TEST = params.get('test') === '1';
const root = document.getElementById('app');
let save = defaultSave(), session = null, ui, current = null, userPaused = false;
const audio = new Synth();

const persist = () => { const s = { ...save }; delete s.lastPayout; platform.save(s); };
const ctx = {
    root, audio, ui: null, manual: TEST && params.get('manual') === '1', timeScale: TEST ? Math.min(8, Math.max(1, Number(params.get('speed')) || 1)) : 1,
    getSave: () => save,
    tutorialDone() { if (!save.tutorialDone) { save.tutorialDone = true; persist(); } },
    updateSettings(patch) {
        save.settings = { ...save.settings, ...patch };
        if ('sfx' in patch) audio.setVolume(save.settings.sfx);
        if ('quality' in patch) session?.renderer.setQuality(save.settings.quality);
        if ('touch' in patch) session?.input.buildTouch(root);
        persist();
    },
    buy(id) { const s = buy(save, id); if (!s) return false; save = s; persist(); return true; },
    resetProgress() { save = defaultSave(); persist(); },
    async startLevel(id) { await launch(levelById(id)); },
    async startSandbox() { await launch(SANDBOX); },
    pause() { if (!session || session.over) return; userPaused = true; session.setPaused(true); ui.showPause(); },
    resume() { userPaused = false; session?.setPaused(false); },
    async restart() { await launch(current); },
    async toLevels() { await teardown(); ui.hideHUD(); ui.showLevels(); },
    async nextLevel() { const n = LEVELS.find((l) => l.id > (current?.id ?? 0) && isUnlocked(save, l.id)); await teardown(); if (n) await launch(n); else ui.showMenu(); },
    switchTo(id) { session?.switchTo(id); },
    onResult(result) {
        let payout = null, isLast = false;
        if (current && !current.sandbox) {
            const next = applyResult(save, current, result); payout = next.lastPayout; delete next.lastPayout; save = next; persist();
            if (result.won) { platform.sendScore(save.bestScore); isLast = !LEVELS.some((l) => l.id > current.id); }
        }
        ui.showResult(result, current, payout, save, isLast);
    },
    onModalClosed() { if (session && session.paused && userPaused && !ui.modal) { /* Esc on pause dialog */ ctx.resume(); } }
};

async function teardown() { if (session) { session.dispose(); session = null; } document.getElementById('hud')?.remove(); }

async function launch(level) {
    if (!level) { ui.toast('That contract is still in development.'); return; }
    await teardown(); ui.clear(); ui.hideHUD(); ui.closeModal(); current = level; userPaused = false;
    const splash = h('div', { class: 'screen solid', id: 'level-loading', style: { alignItems: 'center', justifyContent: 'center' } }, h('h2', { text: `Contract ${level.id || ''} ${level.name}` }), h('p', { text: 'Preparing the site…' }));
    root.append(splash);
    try {
        const { Session } = await import('./game/session.js');
        const canvas = h('canvas', { id: 'game', style: { position: 'absolute', inset: '0', width: '100%', height: '100%', touchAction: 'none' } });
        root.prepend(canvas);
        session = await Session.start(ctx, level, canvas);
    } catch (e) {
        console.error('failed to start level', e); splash.remove(); ui.toast('Could not start the contract.'); ui.showMenu(); return;
    }
    splash.remove();
    if (audio.ctx) audio.setPaused(false);
}

async function main() {
    ui = ctx.ui = new UI(root, ctx);
    // first gesture unlocks audio (browsers require it)
    const unlock = () => { audio.unlock(); audio.setVolume(save.settings.sfx); };
    window.addEventListener('pointerdown', unlock, { once: true }); window.addEventListener('keydown', unlock, { once: true });
    audio.setAllowed(platform.audioAllowed()); platform.onAudioChange((on) => audio.setAllowed(on));
    platform.onPauseResume(
        () => { if (session && !session.over) { session.setPaused(true); } platform.flush(); },
        () => { if (session && !session.over && !userPaused) session.setPaused(false); }
    );
    platform.firstFrameReady();                       // splash is on screen
    platform.onLateLoad = (raw) => { save = mergeSaves(sanitizeSave(raw), save); persist(); ui.showMenuIfIdle?.(); };
    save = sanitizeSave(await platform.load());
    audio.setVolume(save.settings.sfx);
    ui.showMenu();
    document.getElementById('splash')?.remove();
    platform.gameReady();                             // menu is interactive
    if (TEST) {
        Object.defineProperty(window, '__cm', { value: Object.freeze({
            get state() { return session ? { screen: 'play', level: current.id, ...session.world.snapshot(), fps: session.fps(), paused: session.paused, over: session.over, tutorial: session.tutIndex, quality: session.renderer.qIndex } : { screen: 'menu' }; },
            get save() { return structuredClone(save); },
            get target() { return platform.target; },
            /** test-only deterministic clock: advance n fixed steps with the CURRENT real input state */
            step: (n = 1) => session?.stepManual(n),
            /** test-only: jump straight into a level (bypasses unlock gating) */
            start: async (id) => { await teardown(); await launch(id === 0 ? SANDBOX : levelById(id)); },
            heightAt: (x, z) => (session ? session.world.terrain.heightAt(x, z) : 0)
        }) });
    }
}
platform.boot(() => { main().catch((e) => { console.error(e); }); });
