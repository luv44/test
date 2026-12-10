// Procedural models for the loader, bulldozer, roller, crane and site workers. Joint angles come straight from the simulation state.
import * as THREE from 'three';
import { box, cyl, mat, makeRam, C, treadTexture, stripeTexture } from './materials.js';
import { LOADER } from '../sim/loader.js';
import { DOZER } from '../sim/bulldozer.js';
import { CRANE } from '../sim/crane.js';

const wheel = (r, w) => { const g = new THREE.Group(); const t = cyl(r, w, C.rubber, 'z', 16), hub = cyl(r * 0.5, w + 0.04, C.steelLight, 'z', 10); g.add(t, hub); return g; };
const glassBox = (w, h, d) => { const m = box(w, h, d, C.glass, { roughness: 0.15, metalness: 0.4 }); return m; };
const beacon = () => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshStandardMaterial({ color: C.orange, emissive: C.orange, emissiveIntensity: 0.8 })); return b; };

export function buildLoader() {
    const root = new THREE.Group(), parts = {};
    const body = box(3.6, 0.9, 2.2, C.yellow); body.position.set(-0.3, 1.1, 0); root.add(body);
    const hood = box(1.6, 0.9, 1.9, C.yellow); hood.position.set(-1.7, 1.5, 0); root.add(hood);
    const cab = box(1.5, 1.5, 1.7, C.yellowDark); cab.position.set(0.1, 2.35, 0); root.add(cab);
    const win = glassBox(1.55, 1.0, 1.75); win.position.set(0.2, 2.45, 0); root.add(win);
    const roof = box(1.8, 0.12, 2.0, C.dark); roof.position.set(0.1, 3.15, 0); root.add(roof);
    parts.beacon = beacon(); parts.beacon.position.set(-0.4, 3.3, 0); root.add(parts.beacon);
    parts.wheels = [];
    for (const [x, z] of [[1.4, 1.2], [1.4, -1.2], [-1.5, 1.2], [-1.5, -1.2]]) { const w = wheel(0.85, 0.7); w.position.set(x, 0.85, z); root.add(w); parts.wheels.push(w); }
    // lift arm (two side beams) + bucket
    const arm = new THREE.Group(); arm.position.set(LOADER.pivot[0], LOADER.pivot[1], 0); root.add(arm); parts.arm = arm;
    for (const z of [-1.05, 1.05]) { const b = box(LOADER.armLen, 0.3, 0.22, C.yellowDark); b.position.set(LOADER.armLen / 2, 0, z); arm.add(b); }
    const cross = box(0.2, 0.2, 2.2, C.steel); cross.position.set(LOADER.armLen * 0.55, 0, 0); arm.add(cross);
    const bucket = new THREE.Group(); bucket.position.set(LOADER.armLen, 0, 0); arm.add(bucket); parts.bucket = bucket;
    const bw = 2.7, bl = LOADER.bucketLen;
    const floor = box(bl, 0.12, bw, C.steel); floor.position.set(bl / 2, -0.05, 0); bucket.add(floor);
    const back = box(0.12, 0.85, bw, C.steel); back.position.set(0.05, 0.38, 0); bucket.add(back);
    for (const z of [-bw / 2, bw / 2]) { const s = box(bl, 0.8, 0.1, C.steel); s.position.set(bl / 2, 0.33, z); bucket.add(s); }
    const lip = box(0.12, 0.12, bw, C.steelLight); lip.position.set(bl, -0.05, 0); bucket.add(lip);
    parts.dirt = box(bl * 0.9, 0.7, bw * 0.9, C.soil); parts.dirt.position.set(bl * 0.5, 0.3, 0); bucket.add(parts.dirt);
    parts.ram = makeRam(); parts.ram.position.z = 0.8; root.add(parts.ram);
    return { group: root, parts, update(m, dt) {
        root.position.set(m.x, 0, m.z); root.rotation.y = m.yaw;
        arm.rotation.z = m.liftA; bucket.rotation.z = -m.tiltA;
        for (const w of parts.wheels) w.rotation.z -= (m.speed / 0.85) * dt;
        parts.dirt.visible = m.bucket.fill > 0.02; parts.dirt.scale.set(1, 0.2 + 0.8 * m.bucket.fill, 1);
        const a = m.liftA, e = [LOADER.pivot[0] + 1.3 * Math.cos(a), LOADER.pivot[1] + 1.3 * Math.sin(a) - 0.2];
        parts.ram.set(0.7, 0.9, e[0], e[1]);
        parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    } };
}

export function buildBulldozer() {
    const root = new THREE.Group(), parts = { tread: [treadTexture(), treadTexture()] };
    for (const side of [-1, 1]) {
        const t = box(4.8, 1.0, 0.8, C.rubber); t.material = new THREE.MeshStandardMaterial({ map: parts.tread[side < 0 ? 0 : 1], roughness: 0.9 });
        t.position.set(0, 0.5, side * 1.35); root.add(t);
        for (const x of [-2.2, 2.2]) { const w = cyl(0.55, 0.85, C.steel, 'z', 14); w.position.set(x, 0.55, side * 1.35); root.add(w); }
    }
    const frame = box(3.6, 0.8, 2.2, C.yellow); frame.position.set(0, 1.25, 0); root.add(frame);
    const hood = box(2.0, 0.9, 1.9, C.yellow); hood.position.set(1.0, 1.8, 0); root.add(hood);
    const cab = box(1.5, 1.5, 1.8, C.yellowDark); cab.position.set(-0.8, 2.15, 0); root.add(cab);
    const win = glassBox(1.55, 1.0, 1.85); win.position.set(-0.7, 2.25, 0); root.add(win);
    const roof = box(1.8, 0.1, 2.0, C.dark); roof.position.set(-0.8, 2.95, 0); root.add(roof);
    const stack = cyl(0.12, 0.8, C.dark, 'y', 8); stack.position.set(1.5, 2.6, 0.5); root.add(stack);
    parts.beacon = beacon(); parts.beacon.position.set(-0.8, 3.1, 0); root.add(parts.beacon);
    // blade on push arms
    const blade = new THREE.Group(); blade.position.set(DOZER.bladeX, 0, 0); root.add(blade); parts.blade = blade;
    const plate = box(0.35, 1.2, DOZER.bladeHalf * 2, C.yellowDark); plate.position.set(0, 0.6, 0); blade.add(plate);
    const edge = box(0.4, 0.14, DOZER.bladeHalf * 2, C.steelLight); edge.position.set(0.05, 0.05, 0); blade.add(edge);
    parts.arms = []; for (const z of [-1.2, 1.2]) { const a = box(1, 0.2, 0.2, C.steel); parts.arms.push(a); a.position.z = z; root.add(a); }
    parts.load = box(1.2, 1, DOZER.bladeHalf * 1.7, C.soil); parts.load.position.set(0.8, 0.5, 0); blade.add(parts.load);
    return { group: root, parts, update(m) {
        root.position.set(m.x, 0, m.z); root.rotation.y = m.yaw;
        blade.position.y = m.bladeY;
        for (const a of parts.arms) { const len = DOZER.bladeX - 1.0, ay = 1.0, by = m.bladeY + 0.6, dy = by - ay; a.scale.x = Math.hypot(len, dy); a.position.set(1.0 + len / 2, (ay + by) / 2, a.position.z); a.rotation.z = Math.atan2(dy, len); }
        parts.tread[0].offset.x = -m.trackL * 0.9; parts.tread[1].offset.x = -m.trackR * 0.9;
        const c = Math.min(1, m.carry / 3); parts.load.visible = c > 0.03; parts.load.scale.set(0.4 + c, 0.2 + c * 1.0, 1); parts.load.position.y = 0.1 + (0.2 + c) * 0.5;
        parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    } };
}

export function buildRoller() {
    const root = new THREE.Group(), parts = {};
    const stripes = stripeTexture ? stripeTexture() : null;
    const drum = (x) => { const d = cyl(0.95, 2.5, C.steel, 'z', 24); d.position.set(x, 0.95, 0); root.add(d); const rim = cyl(0.99, 0.25, C.dark, 'z', 24); rim.position.set(x, 0.95, 1.18); root.add(rim); const rim2 = rim.clone(); rim2.position.z = -1.18; root.add(rim2); return d; };
    parts.drums = [drum(1.3), drum(-1.5)];
    const body = box(2.8, 0.9, 1.9, C.orange); body.position.set(0, 1.55, 0); root.add(body);
    const engine = box(1.3, 0.9, 1.7, C.orange); engine.position.set(-1.1, 2.1, 0); root.add(engine);
    const seat = box(0.8, 0.2, 0.8, C.dark); seat.position.set(0.3, 2.1, 0); root.add(seat);
    for (const [x, z] of [[1.0, 0.8], [1.0, -0.8], [-0.2, 0.8], [-0.2, -0.8]]) { const p = box(0.12, 1.3, 0.12, C.dark); p.position.set(x, 2.8, z); root.add(p); }
    const roof = box(1.5, 0.1, 1.9, C.yellow); roof.position.set(0.4, 3.45, 0); root.add(roof);
    parts.beacon = beacon(); parts.beacon.position.set(0.4, 3.6, 0); root.add(parts.beacon);
    return { group: root, parts, update(m, dt) {
        root.position.set(m.x, 0, m.z); root.rotation.y = m.yaw;
        for (const d of parts.drums) d.rotation.z -= (m.speed / 0.95) * dt;
        root.children[0].position.y = 0.95 + (m.vibrating ? Math.sin(performance.now() / 22) * 0.012 : 0);
        parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    } };
}

export function buildCrane() {
    const root = new THREE.Group(), parts = {}, H = CRANE.mast;
    const base = box(4.2, 0.6, 4.2, C.concrete); base.position.y = 0.3; root.add(base);
    const mast = new THREE.Group(); root.add(mast);
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = box(0.12, H, 0.12, C.yellow); l.position.set(x, H / 2, z); mast.add(l); }
    for (let y = 0.8; y < H; y += 1.6) { for (const [x1, z1, x2, z2] of [[-0.6, -0.6, 0.6, -0.6], [-0.6, 0.6, 0.6, 0.6], [-0.6, -0.6, -0.6, 0.6], [0.6, -0.6, 0.6, 0.6]]) { const b = box(Math.hypot(x2 - x1, z2 - z1) || 1.2, 0.07, 0.07, C.yellowDark); b.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); if (x1 === x2) b.rotation.y = Math.PI / 2; mast.add(b); } }
    const slew = new THREE.Group(); slew.position.y = H; root.add(slew); parts.slew = slew;
    const turn = box(1.8, 0.5, 1.8, C.dark); turn.position.y = 0.25; slew.add(turn);
    const jib = box(CRANE.jibMax + 3, 0.5, 0.5, C.yellow); jib.position.set((CRANE.jibMax + 3) / 2 - 3.5, 0.9, 0); slew.add(jib);
    const topBar = box(CRANE.jibMax + 3, 0.12, 0.12, C.yellowDark); topBar.position.set((CRANE.jibMax + 3) / 2 - 3.5, 1.6, 0); slew.add(topBar);
    const tower = box(0.18, 1.8, 0.18, C.yellowDark); tower.position.set(0, 1.5, 0); slew.add(tower);
    const cw = box(2.2, 1.4, 1.6, C.concrete); cw.position.set(-5.0, 0.4, 0); slew.add(cw);
    const cab = box(1.2, 1.2, 1.2, C.white); cab.position.set(1.2, 0.2, 0.95); slew.add(cab); const cwin = glassBox(0.7, 0.6, 1.25); cwin.position.set(1.4, 0.35, 0.95); slew.add(cwin);
    parts.beacon = beacon(); parts.beacon.position.set(0, 2.5, 0); slew.add(parts.beacon);
    const trolley = new THREE.Group(); trolley.position.y = 0.5; slew.add(trolley); parts.trolley = trolley;
    const tb = box(0.9, 0.35, 0.9, C.dark); trolley.add(tb);
    parts.cable = box(0.05, 1, 0.05, C.dark); trolley.add(parts.cable);
    parts.hook = new THREE.Group(); trolley.add(parts.hook);
    const hb = box(0.45, 0.35, 0.45, C.red); parts.hook.add(hb); const hk = box(0.1, 0.45, 0.1, C.steelLight); hk.position.y = -0.38; parts.hook.add(hk);
    return { group: root, parts, update(m) {
        root.position.set(m.x, 0, m.z); slew.rotation.y = m.slew; trolley.position.x = m.trolley;
        const cableLen = m.len - 0.5; parts.cable.scale.y = Math.max(0.1, cableLen); parts.cable.position.y = -cableLen / 2; parts.hook.position.y = -m.len + 0.1;
        parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 200);
    } };
}

/** Construction worker: hi-vis vest, hard hat; legs swing while walking. */
export function buildWorker(color = C.hivis) {
    const g = new THREE.Group(), parts = {};
    const body = cyl(0.26, 0.8, color, 'y', 10); body.position.y = 1.0; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(C.skin)); head.position.y = 1.6; head.castShadow = true; g.add(head);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.yellow)); hat.position.y = 1.64; hat.castShadow = true; g.add(hat);
    parts.legs = [-1, 1].map((s) => { const l = cyl(0.1, 0.65, C.dark, 'y', 6); l.geometry.translate(0, -0.3, 0); l.position.set(0, 0.65, s * 0.12); g.add(l); return l; });
    parts.arms = [-1, 1].map((s) => { const a = cyl(0.07, 0.6, color, 'y', 6); a.geometry.translate(0, -0.25, 0); a.position.set(0, 1.3, s * 0.32); g.add(a); return a; });
    return { group: g, parts, update(w) { g.position.set(w.x, 0, w.z); g.rotation.y = w.yaw; const s = Math.sin(w.phase) * (w.walking ? 0.7 : 0); parts.legs[0].rotation.z = s; parts.legs[1].rotation.z = -s; parts.arms[0].rotation.z = -s * 0.7; parts.arms[1].rotation.z = s * 0.7; } };
}
