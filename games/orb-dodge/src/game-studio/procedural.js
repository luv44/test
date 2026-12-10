// Procedural graphics: every sprite is drawn in code, so there are no image files to license or download.
export function seededRandom(seed = 1) {            // mulberry32: deterministic, tiny
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Draw into a throw-away Graphics object and register it as a texture. draw(g, w, h) */
export function makeTexture(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return key;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    draw(g, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
    return key;
}

export const orbTexture = (scene, key, r, color) => makeTexture(scene, key, r * 2 + 8, r * 2 + 8, (g, w, h) => {
    g.fillStyle(color, 0.18).fillCircle(w / 2, h / 2, r + 4);
    g.fillStyle(color, 1).fillCircle(w / 2, h / 2, r);
    g.fillStyle(0xffffff, 0.55).fillCircle(w / 2 - r * 0.3, h / 2 - r * 0.3, r * 0.3);
});

export const shardTexture = (scene, key, size, color) => makeTexture(scene, key, size, size, (g, w, h) => {
    g.fillStyle(color, 1).fillTriangle(w / 2, 0, w, h, 0, h);
    g.lineStyle(2, 0xffffff, 0.6).strokeTriangle(w / 2, 0, w, h, 0, h);
});

export const starfieldTexture = (scene, key, w, h, seed = 7, count = 120) => makeTexture(scene, key, w, h, (g) => {
    const rnd = seededRandom(seed);
    g.fillStyle(0x0b1026, 1).fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
        g.fillStyle(0xffffff, 0.25 + rnd() * 0.75).fillCircle(rnd() * w, rnd() * h, 0.5 + rnd() * 1.5);
    }
});
