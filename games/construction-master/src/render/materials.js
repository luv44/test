// Shared procedural materials and textures (no image files).
import * as THREE from 'three';

const cache = new Map();
export function mat(color, opts = {}) {
    const key = color + JSON.stringify(opts);
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.12, ...opts }));
    return cache.get(key);
}
export const C = {
    yellow: 0xf2b705, yellowDark: 0xc98f00, orange: 0xe8590c, dark: 0x2b2f36, steel: 0x6c7480, steelLight: 0x9aa4b0, glass: 0x1b2a3a,
    rubber: 0x16181c, red: 0xd0312d, white: 0xf1f3f5, soil: 0x8b5e3c, green: 0x5f8f3a, concrete: 0xb8bcc2, hivis: 0xc6f432, skin: 0xe0ac82
};

export function box(w, h, d, color, opts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
    m.castShadow = true; m.receiveShadow = true; return m;
}
export function cyl(r, h, color, axis = 'z', seg = 16, opts) {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m;
}

/** Hydraulic ram between two points in the local x-y plane: call .set(ax, ay, bx, by). Cylinder body + telescoping rod. */
export function makeRam(color = C.steel) {
    const g = new THREE.Group();
    const body = cyl(0.14, 1, C.steel, 'x', 10), rod = cyl(0.085, 1, 0xdfe5ea, 'x', 8, { metalness: 0.7, roughness: 0.25 });
    body.geometry.translate(0.5, 0, 0); rod.geometry.translate(0.5, 0, 0);
    g.add(body, rod);
    g.set = (ax, ay, bx, by) => {
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
        g.position.set(ax, ay, g.position.z); g.rotation.z = Math.atan2(dy, dx);
        body.scale.x = len * 0.55; rod.scale.x = len * 0.62; rod.position.x = len * 0.4;
    };
    return g;
}

function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
}
export const treadTexture = () => canvasTex(64, 16, (g, w, h) => { g.fillStyle = '#1a1c20'; g.fillRect(0, 0, w, h); g.fillStyle = '#34383f'; for (let x = 0; x < w; x += 8) g.fillRect(x, 1, 5, h - 2); }, [8, 1]);
export const stripeTexture = () => canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f2b705'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1d21'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 16, h); g.lineTo(i * 16 + 8, h); g.lineTo(i * 16 + 8 + h, 0); g.lineTo(i * 16 + h, 0); g.fill(); } }, [6, 1]);
export function windowsTexture(rows = 6, cols = 8, base = '#c9ccd2') {
    return canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        const cw = w / cols, ch = h / rows;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.fillStyle = (r * 7 + c * 3) % 5 === 0 ? '#e9d98a' : '#4b6a86'; g.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6); }
    });
}
export function softCircleTexture() {
    return canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
export function skyTexture() {
    return canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5aa0e0'); gr.addColorStop(0.55, '#a9d2f2'); gr.addColorStop(1, '#f4ead2'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
