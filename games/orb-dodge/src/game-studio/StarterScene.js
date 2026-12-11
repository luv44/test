// "Orb Dodge": a tiny ORIGINAL game with procedural graphics, desktop + touch controls,
// and both targets: localStorage in the browser build, YouTube Playables SDK in the YouTube build.
// Replace gameplay here; keep the platform calls (firstFrameReady, gameReady, pause/resume, save/score).
import Phaser from 'phaser';
import { YouTubePlayables } from '../YouTubePlayables';
import { Controls } from './Controls.js';
import { orbTexture, shardTexture, starfieldTexture, seededRandom } from './procedural.js';

const W = 720, H = 1280;

export class StarterScene extends Phaser.Scene {
    constructor() { super('Starter'); }

    async create() {
        this.controls = null;   // update() runs while the async create() awaits saved data
        const best = await this.loadBest();
        this.best = best;
        starfieldTexture(this, 'stars', W, H);
        orbTexture(this, 'orb', 26, 0x4fc3f7);
        shardTexture(this, 'shard', 44, 0xff7043);
        this.add.image(W / 2, H / 2, 'stars');

        this.controls = new Controls(this);
        if (location.search.includes('debug')) window.__studio = this;   // test hook: lets responsive-test verify input
        this.player = this.add.image(W / 2, H - 220, 'orb');
        this.shards = [];
        this.rnd = seededRandom(Date.now() & 0xffff);
        this.score = 0; this.alive = true; this.spawnIn = 0; this.elapsed = 0;
        this.hud = this.add.text(24, 24, '', { fontFamily: 'sans-serif', fontSize: '40px', color: '#ffffff' });
        this.msg = this.add.text(W / 2, H / 2, 'Drag or use arrows / WASD\nto dodge', { fontFamily: 'sans-serif', fontSize: '44px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
        this.time.delayedCall(2500, () => this.alive && this.msg.setVisible(false));

        this.input.on('pointerdown', () => { if (!this.alive && this.time.now - this.diedAt > 500) this.scene.restart(); });

        YouTubePlayables.setOnPause(() => this.game.pause());
        YouTubePlayables.setOnResume(() => this.game.resume());

        // First frame is drawn: tell YouTube; then the game is interactive: tell it again (order matters).
        this.events.once('postupdate', () => { YouTubePlayables.firstFrameReady(); });
        this.time.delayedCall(50, () => YouTubePlayables.gameReady());
    }

    update(_, delta) {
        if (!this.controls) return;
        const dt = delta / 1000;
        const c = this.controls.read();
        if (!this.alive) { if (c.actionPressed && this.time.now - this.diedAt > 500) this.scene.restart(); return; }

        this.elapsed += dt; this.score = Math.floor(this.elapsed * 10);
        this.player.x = Phaser.Math.Clamp(this.player.x + c.x * 620 * dt, 40, W - 40);
        this.player.y = Phaser.Math.Clamp(this.player.y + c.y * 620 * dt, 200, H - 60);

        this.spawnIn -= dt;
        if (this.spawnIn <= 0) {
            this.spawnIn = Math.max(0.18, 0.7 - this.elapsed * 0.01);
            const s = this.add.image(40 + this.rnd() * (W - 80), -40, 'shard').setRotation((this.rnd() - 0.5) * 1.2);
            s.vy = 320 + this.rnd() * 200 + this.elapsed * 6;
            this.shards.push(s);
        }
        for (const s of this.shards) {
            s.y += s.vy * dt;
            if (Math.hypot(s.x - this.player.x, s.y - this.player.y) < 36) return this.die();
        }
        this.shards = this.shards.filter((s) => (s.y < H + 60 ? true : (s.destroy(), false)));
        this.hud.setText(`Score ${this.score}   Best ${Math.max(this.best, this.score)}`);
    }

    die() {
        this.alive = false;
        this.diedAt = this.time.now;
        this.best = Math.max(this.best, this.score);
        this.saveBest(this.best);
        YouTubePlayables.sendScore(this.score);
        this.msg.setText(`Game over  ${this.score}\nTap or press SPACE`).setVisible(true);
    }

    async loadBest() {
        try {
            if (__TARGET__ === 'youtube') {
                const d = await YouTubePlayables.withTimeout(YouTubePlayables.loadData(), 1000);
                return d?.best ?? 0;
            }
            return Number(localStorage.getItem('best') || 0);
        } catch { return 0; }
    }

    saveBest(best) {
        try {
            if (__TARGET__ === 'youtube') YouTubePlayables.saveData({ best });
            else localStorage.setItem('best', String(best));
        } catch { /* storage unavailable: ignore */ }
    }
}
