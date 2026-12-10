// Unified desktop + mobile controls for a Phaser 3 scene.
//   Desktop: arrow keys / WASD to move, SPACE for action.
//   Touch:   drag anywhere to steer (floating virtual stick); tap with a second finger for action.
// Usage:  this.controls = new Controls(this);   const { x, y, action, actionPressed } = this.controls.read();
import Phaser from 'phaser';
import { stickVector, keyAxis, mergeAxes, deadzone } from './inputMath.js';

export class Controls {
    constructor(scene, { stickRadius = 80, showStick = true } = {}) {
        this.scene = scene;
        this.radius = stickRadius;
        this.stickPointerId = null;
        this.actionPointerId = null;
        this.origin = null;
        this.touch = { x: 0, y: 0 };
        this._tapAction = false;

        const kb = scene.input.keyboard;
        this.keys = kb ? kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE') : null;
        scene.input.addPointer(2);   // allow stick + action finger at the same time

        this.gfx = showStick ? scene.add.graphics().setDepth(1000).setScrollFactor(0) : null;

        this._down = (p) => {
            if (this.stickPointerId === null) { this.stickPointerId = p.id; this.origin = { x: p.x, y: p.y }; }
            else if (this.actionPointerId === null) { this.actionPointerId = p.id; this._tapAction = true; }
        };
        this._move = (p) => {
            if (p.id !== this.stickPointerId) return;
            this.touch = stickVector(p.x - this.origin.x, p.y - this.origin.y, this.radius);
            this._draw(p);
        };
        this._up = (p) => {
            if (p.id === this.actionPointerId) this.actionPointerId = null;
            if (p.id !== this.stickPointerId) return;
            this.stickPointerId = null; this.origin = null; this.touch = { x: 0, y: 0 };
            this.gfx?.clear();
        };
        scene.input.on('pointerdown', this._down);
        scene.input.on('pointermove', this._move);
        scene.input.on('pointerup', this._up);
        scene.input.on('pointerupoutside', this._up);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    }

    _draw(p) {
        if (!this.gfx || !this.origin) return;
        this.gfx.clear();
        this.gfx.lineStyle(3, 0xffffff, 0.35).strokeCircle(this.origin.x, this.origin.y, this.radius);
        const k = stickVector(p.x - this.origin.x, p.y - this.origin.y, this.radius);
        this.gfx.fillStyle(0xffffff, 0.5).fillCircle(this.origin.x + k.x * this.radius, this.origin.y + k.y * this.radius, this.radius * 0.35);
    }

    /** x,y in -1..1 (length <= 1); action = held; actionPressed = true once per press. */
    read() {
        const k = this.keys;
        const kv = k ? keyAxis({
            left: k.LEFT.isDown || k.A.isDown, right: k.RIGHT.isDown || k.D.isDown,
            up: k.UP.isDown || k.W.isDown, down: k.DOWN.isDown || k.S.isDown
        }) : { x: 0, y: 0 };
        const v = mergeAxes(kv, this.touch);
        const spaceDown = !!k?.SPACE.isDown;
        const pressed = this._tapAction || (k ? Phaser.Input.Keyboard.JustDown(k.SPACE) : false);
        this._tapAction = false;
        return { x: deadzone(v.x), y: deadzone(v.y), action: spaceDown || this.actionPointerId !== null, actionPressed: pressed };
    }

    destroy() {
        const i = this.scene.input;
        i.off('pointerdown', this._down); i.off('pointermove', this._move);
        i.off('pointerup', this._up); i.off('pointerupoutside', this._up);
        this.gfx?.destroy();
    }
}
