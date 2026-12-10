// DOM user interface: menu, level select, briefing, garage, settings, HUD, pause, results.
import { h, money, clock, starRow } from './dom.js';
import { CSS } from './styles.js';
import { ICONS } from './icons.js';
import { VEHICLES, isUnlocked, stars as totalStars, rentalFee } from '../sim/economy.js';
import { CATALOG, REGIONS, LEVELS } from '../sim/levels.js';
import { objectiveLabel } from '../sim/mission.js';

export class UI {
    constructor(root, ctx) {
        this.root = root; this.ctx = ctx; this.screen = null; this.modal = null; this.hudEl = null;
        const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
        window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.modal && this.modal.dataset.esc) { this.closeModal(); } });   // Esc closes dialogs (never preventDefault)
    }
    save() { return this.ctx.getSave(); }
    clear() { this.screen?.remove(); this.screen = null; }
    mount(el) { this.clear(); this.screen = el; this.root.append(el); el.querySelector('button')?.focus?.({ preventScroll: true }); return el; }
    closeModal() { this.modal?.remove(); this.modal = null; this.ctx.onModalClosed?.(); }
    openModal(card, { esc = true } = {}) {
        this.modal?.remove();
        this.modal = h('div', { class: 'screen modal', role: 'dialog', 'aria-modal': 'true', 'data-esc': esc ? '1' : '' }, h('div', { class: 'card' }, card));
        this.root.append(this.modal); this.modal.querySelector('button')?.focus?.({ preventScroll: true }); return this.modal;
    }
    toast(msg) { const t = h('div', { class: 'toast', role: 'status', text: msg }); this.root.append(t); setTimeout(() => t.remove(), 2500); }
    topBar(title, onBack, backLabel = 'Back') {
        const s = this.save();
        return h('div', { class: 'bar' }, h('div', { class: 'row' }, onBack && h('button', { class: 'btn small', onClick: () => { this.ctx.audio.click(); onBack(); }, text: backLabel }), h('h2', { text: title })),
            h('div', { class: 'row' }, h('span', { class: 'chip money', text: money(s.money) }), h('span', { class: 'chip', text: `★ ${totalStars(s)}/90` })));
    }

    // ---------- main menu ----------
    showMenu() {
        const s = this.save(), next = this.nextLevelId();
        const done = Object.values(s.progress).filter((p) => p.done).length;
        const el = h('div', { class: 'screen menu' }, h('div', { class: 'bg-art' }),
            h('h1', { class: 'logo' }, 'CONSTRUCTION', h('span', { text: 'MASTER' })),
            h('p', { class: 'tag', text: `${done} of ${LEVELS.length} available contracts complete · ${money(s.money)}` }),
            h('div', { class: 'col' },
                h('button', { class: 'btn primary', id: 'btn-play', onClick: () => { this.ctx.audio.click(); this.showBriefing(next); }, text: done ? `Continue · Contract ${next}` : 'Start Career' }),
                h('button', { class: 'btn', id: 'btn-levels', onClick: () => { this.ctx.audio.click(); this.showLevels(); }, text: 'Contracts' }),
                h('button', { class: 'btn', id: 'btn-sandbox', onClick: () => { this.ctx.audio.click(); this.ctx.startSandbox(); }, text: 'Free-Play Sandbox' }),
                h('button', { class: 'btn', id: 'btn-garage', onClick: () => { this.ctx.audio.click(); this.showGarage(); }, text: 'Vehicle Garage' }),
                h('button', { class: 'btn', id: 'btn-settings', onClick: () => { this.ctx.audio.click(); this.showSettings(() => this.showMenu()); }, text: 'Settings' })));
        this.mount(el);
    }
    nextLevelId() {
        const s = this.save();
        for (const l of LEVELS) if (isUnlocked(s, l.id) && !(s.progress[l.id]?.done)) return l.id;
        return LEVELS[LEVELS.length - 1].id;
    }

    // ---------- level select ----------
    showLevels() {
        const s = this.save(), wrap = h('div', { class: 'screen solid' }, this.topBar('Contracts', () => this.showMenu(), 'Menu'));
        REGIONS.forEach((region, r) => {
            wrap.append(h('div', { class: 'region', text: `${r * 5 + 1}–${r * 5 + 5} · ${region}` }));
            const g = h('div', { class: 'grid' });
            for (const c of CATALOG.filter((c) => c.region === region)) {
                const p = s.progress[c.id], open = c.ready && isUnlocked(s, c.id);
                g.append(h('button', { class: 'lvl', id: `lvl-${c.id}`, disabled: !open, onClick: () => { this.ctx.audio.click(); this.showBriefing(c.id); } },
                    h('span', { class: 'n', text: c.id }), h('span', { class: 't', text: c.name }),
                    h('span', {}, starRow(p?.stars ?? 0)),
                    !c.ready ? h('span', { class: 'badge', text: 'In development' }) : !isUnlocked(s, c.id) ? h('span', { class: 'badge', text: 'Locked' }) : p?.done ? h('span', { class: 'badge', text: 'Done' }) : null));
            }
            wrap.append(g);
        });
        this.mount(wrap);
    }

    // ---------- mission briefing ----------
    showBriefing(id) {
        const level = LEVELS.find((l) => l.id === id), s = this.save();
        if (!level) { this.toast('This contract is still in development.'); return; }
        const fee = rentalFee(s, level), types = [...new Set(level.vehicles.map((v) => v.type))];
        const card = h('div', {}, h('div', { class: 'region', text: level.region }), h('h2', { text: `Contract ${level.id}: ${level.name}` }), h('p', { text: level.blurb, style: { color: 'var(--dim)', marginTop: 0 } }),
            h('h3', { text: 'Objectives' }), ...level.objectives.map((o) => h('div', { class: 'kv' }, h('span', { text: objectiveLabel(o) }))),
            h('div', { class: 'kv' }, h('span', { text: 'Time limit' }), h('b', { text: clock(level.timeLimit) })),
            h('div', { class: 'kv' }, h('span', { text: 'Budget' }), h('b', { text: money(level.budget) })),
            h('div', { class: 'kv' }, h('span', { text: 'Reward' }), h('b', { class: 'pos', text: money(level.reward) })),
            h('div', { class: 'kv' }, h('span', { text: 'Machines' }), h('b', { text: types.map((t) => VEHICLES[t].name + (s.owned.includes(t) ? '' : ' (rental)')).join(', ') })),
            fee ? h('div', { class: 'kv' }, h('span', { text: 'Rental fee (deducted)' }), h('b', { class: 'neg', text: '-' + money(fee) })) : null,
            h('div', { class: 'row', style: { marginTop: '14px' } },
                h('button', { class: 'btn primary grow', id: 'btn-start', onClick: () => { this.closeModal(); this.ctx.startLevel(level.id); }, text: 'Start Contract' }),
                h('button', { class: 'btn', onClick: () => this.closeModal(), text: 'Back' })));
        this.openModal(card);
    }

    // ---------- garage ----------
    showGarage() {
        const s = this.save(), wrap = h('div', { class: 'screen solid' }, this.topBar('Vehicle Garage', () => this.showMenu(), 'Menu'));
        wrap.append(h('p', { style: { color: 'var(--dim)' }, text: 'Owned machines are free on every contract. Machines you do not own are rented for a fee taken from the contract reward.' }));
        const cards = h('div', { class: 'cards' });
        for (const [id, v] of Object.entries(VEHICLES)) {
            const owned = s.owned.includes(id), afford = s.money >= v.price;
            cards.append(h('div', { class: 'vcard' + (owned ? ' owned' : ''), id: `veh-${id}` }, h('div', { html: ICONS[id] }), h('h3', { text: v.name }), h('p', { text: v.blurb }),
                owned ? h('span', { class: 'price', text: 'Owned' }) : h('button', { class: 'btn small primary', disabled: !afford, id: `buy-${id}`, onClick: () => { if (this.ctx.buy(id)) { this.ctx.audio.objective(); this.showGarage(); } }, text: `Buy ${money(v.price)}` })));
        }
        wrap.append(cards); this.mount(wrap);
    }

    // ---------- settings ----------
    showSettings(onBack) {
        const s = this.save().settings, set = (k, v) => { this.ctx.updateSettings({ [k]: v }); };
        const sel = (k, opts) => h('select', { onChange: (e) => set(k, e.target.value), 'aria-label': k }, opts.map(([v, l]) => h('option', { value: v, selected: s[k] === v, text: l })));
        const range = (k, min, max, step) => h('input', { type: 'range', min, max, step, value: s[k], onInput: (e) => set(k, Number(e.target.value)), 'aria-label': k });
        const tog = (k) => h('button', { class: 'toggle' + (s[k] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!s[k]), 'aria-label': k, onClick: (e) => { const on = !this.save().settings[k]; set(k, on); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-checked', String(on)); } });
        const card = h('div', {}, h('h2', { text: 'Settings' }),
            h('div', { class: 'setting' }, h('span', { text: 'Graphics quality' }), sel('quality', [['auto', 'Auto (adaptive)'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])),
            h('div', { class: 'setting' }, h('span', { text: 'Sound effects volume' }), range('sfx', 0, 1, 0.05)),
            h('div', { class: 'setting' }, h('span', { text: 'Camera sensitivity' }), range('sensitivity', 0.4, 2.5, 0.1)),
            h('div', { class: 'setting' }, h('span', { text: 'On-screen controls' }), sel('touch', [['auto', 'Auto'], ['on', 'Always show'], ['off', 'Hide']])),
            h('div', { class: 'setting' }, h('span', { text: 'Vibration feedback' }), tog('haptics')),
            h('div', { class: 'setting' }, h('span', { text: 'Tutorial hints' }), tog('tutorialHints')),
            h('div', { class: 'row', style: { marginTop: '14px' } },
                h('button', { class: 'btn primary grow', onClick: () => { this.closeModal(); onBack?.(); }, text: 'Done' }),
                h('button', { class: 'btn small', onClick: () => this.confirmReset(), text: 'Reset progress' })));
        this.openModal(card);
    }
    confirmReset() {
        this.openModal(h('div', {}, h('h2', { text: 'Reset all progress?' }), h('p', { text: 'This clears money, stars and unlocked machines.' }),
            h('div', { class: 'row' }, h('button', { class: 'btn', onClick: () => { this.ctx.resetProgress(); this.closeModal(); this.showMenu(); }, text: 'Reset' }), h('button', { class: 'btn primary grow', onClick: () => this.closeModal(), text: 'Keep progress' }))));
    }

    // ---------- HUD ----------
    showHUD(level, machines) {
        this.clear();
        this.hudEl = h('div', { id: 'hud' },
            h('div', { class: 'hud-tl' },
                h('div', { class: 'row' }, h('button', { class: 'pausebtn', id: 'btn-pause', 'aria-label': 'Pause', onClick: () => this.ctx.pause(), text: 'II' }), h('div', { class: 'obj hud-clock', id: 'hud-clock' })),
                h('div', { class: 'obj', id: 'hud-obj' })),
            h('div', { class: 'hud-tr' }, h('span', { class: 'chip money', id: 'hud-money' }), h('div', { class: 'obj', id: 'hud-budget', style: { minWidth: '150px' } })),
            h('div', { class: 'hint', id: 'hud-hint' }),
            h('div', { class: 'vehicles', id: 'hud-vehicles' }));
        this.root.append(this.hudEl); this.screen = this.hudEl; this.level = level;
        this.setVehicles(machines, machines[0]?.id);
    }
    hideHUD() { this.hudEl?.remove(); this.hudEl = null; document.getElementById('touch')?.remove(); document.querySelectorAll('.arrow,.kbhelp').forEach((e) => e.remove()); }
    setVehicles(machines, activeId) {
        const box = this.hudEl?.querySelector('#hud-vehicles'); if (!box) return; box.replaceChildren();
        machines.forEach((m, i) => box.append(h('button', { class: 'vbtn' + (m.id === activeId ? ' active' : ''), id: `veh-btn-${m.id}`, 'aria-label': `Switch to ${VEHICLES[m.type].name}`, onClick: () => this.ctx.switchTo(m.id) },
            h('div', { html: ICONS[m.type] }), h('span', { text: `${i + 1} ${VEHICLES[m.type].name}` }))));
    }
    updateHUD(snap) {
        if (!this.hudEl) return; const q = (id) => this.hudEl.querySelector(id), ms = snap.mission;
        const clockEl = q('#hud-clock'); clockEl.textContent = this.level?.sandbox ? '⏱ ∞' : `⏱ ${clock(ms.timeLeft)}`; clockEl.classList.toggle('low', ms.timeLeft < 30);
        const rows = ms.objectives.map((o) => `<div class="o${o.done ? ' done' : ''}">${o.done ? '✔ ' : ''}${o.label}<div class="meter"><i style="width:${Math.round(o.progress * 100)}%"></i></div><small>${o.detail}</small></div>`).join('');
        const obj = q('#hud-obj'); const html = `<div class="name">Contract ${this.level?.id ?? ''} · ${this.level?.name ?? ''}</div>${rows}`; if (obj.dataset.h !== html) { obj.innerHTML = html; obj.dataset.h = html; }
        q('#hud-money').textContent = money(this.save().money);
        const frac = ms.budgetLeft / (this.level?.budget ?? 1); q('#hud-budget').innerHTML = this.level?.sandbox ? '<div class="name">Sandbox</div>No limits' : `<div class="name">Budget</div>${money(ms.budgetLeft)}<div class="meter"><i style="width:${Math.round(frac * 100)}%;background:${frac < 0.25 ? 'var(--red)' : ''}"></i></div>`;
        if (this._lastTut !== undefined) this.renderTutorial();
    }
    activeVehicleChanged(machines, id) { this.setVehicles(machines, id); }

    // ---------- tutorial ----------
    setTutorial(step, i, n) { this._tut = step ? { step, i, n } : null; this._lastTut = this._tut ? 1 : undefined; this.renderTutorial(true); }
    renderTutorial(force) {
        const el = this.hudEl?.querySelector('#hud-hint'); if (!el) return;
        const t = this._tut; const key = t ? `${t.i}|${this.ctx.touchMode?.()}` : '';
        if (!force && el.dataset.k === key) return; el.dataset.k = key;
        el.replaceChildren(); if (!t) return;
        const touch = this.ctx.touchMode?.();
        el.append(h('div', { class: 'tutorial', id: 'tutorial-box' }, h('div', { class: 'step', text: `TRAINING ${t.i + 1}/${t.n}` }), t.step.title, h('small', { text: touch ? t.step.touch : t.step.keys })));
    }

    // ---------- pause / results ----------
    showPause() {
        const lvl = this.level;
        this.openModal(h('div', {}, h('h2', { text: 'Paused' }), lvl ? h('p', { text: `Contract ${lvl.id}: ${lvl.name}`, style: { color: 'var(--dim)' } }) : null,
            h('div', { class: 'col', style: { width: '100%' } },
                h('button', { class: 'btn primary', id: 'btn-resume', onClick: () => { this.closeModal(); this.ctx.resume(); }, text: 'Resume' }),
                h('button', { class: 'btn', id: 'btn-restart', onClick: () => { this.closeModal(); this.ctx.restart(); }, text: 'Restart Contract' }),
                h('button', { class: 'btn', onClick: () => this.showSettings(() => this.showPause()), text: 'Settings' }),
                h('button', { class: 'btn', id: 'btn-tolevels', onClick: () => { this.closeModal(); this.ctx.toLevels(); }, text: 'Level Select' }))), { esc: false });
    }
    showResult(result, level, payout, save, isLast) {
        const won = result.state === 'won', rows = [];
        const kv = (k, v, cls) => h('div', { class: 'kv' }, h('span', { text: k }), h('b', { class: cls ?? '', text: v }));
        if (won) rows.push(kv('Contract reward', money(result.reward), 'pos'), kv('Time bonus', money(result.timeBonus), 'pos'), kv('Budget bonus', money(result.budgetBonus), 'pos'));
        if (payout?.fee) rows.push(kv('Machine rental', '-' + money(payout.fee), 'neg'));
        rows.push(kv('Time used', clock(result.time)), kv('Costs', money(result.cost)), kv('Spills / collisions', `${result.spills} / ${result.collisions}`));
        if (won) rows.push(kv('Earned', money(payout?.net ?? result.total), 'pos'));
        const finalMsg = won && isLast ? h('p', { class: 'tag', id: 'final-msg', text: 'You have completed every available contract. There is no more content right now: new contracts are on the way!' }) : null;
        const card = h('div', {}, h('h2', { text: won ? 'Contract Complete!' : result.reason === 'time' ? 'Out of Time' : 'Over Budget' }),
            won ? h('div', { class: 'big-stars' }, starRow(result.stars)) : h('p', { text: result.reason === 'time' ? 'The deadline passed before the work was finished.' : 'Costs exceeded the contract budget.' }),
            ...rows, finalMsg,
            h('div', { class: 'row', style: { marginTop: '14px' } },
                won && !isLast ? h('button', { class: 'btn primary grow', id: 'btn-next', onClick: () => { this.closeModal(); this.ctx.nextLevel(); }, text: 'Next Contract' }) : null,
                h('button', { class: 'btn' + (won ? '' : ' primary grow'), id: 'btn-retry', onClick: () => { this.closeModal(); this.ctx.restart(); }, text: won ? 'Replay' : 'Try Again' }),
                h('button', { class: 'btn', id: 'btn-tolevels2', onClick: () => { this.closeModal(); this.ctx.toLevels(); }, text: 'Level Select' })));
        this.openModal(card, { esc: false });
    }
}
