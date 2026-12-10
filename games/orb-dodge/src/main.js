import Phaser from 'phaser';
import { StarterScene } from './game-studio/StarterScene.js';
import { YouTubePlayables } from './YouTubePlayables';

// boot() waits for the document and (in the YouTube build) the SDK before creating the game.
YouTubePlayables.boot(() => {
    new Phaser.Game({
        type: Phaser.AUTO,
        parent: 'gameParent',
        width: 720,
        height: 1280,
        backgroundColor: '#0b1026',
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        input: { activePointers: 3 },
        scene: [StarterScene]
    });
});
