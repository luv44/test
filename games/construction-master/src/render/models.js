// Procedural machine models. Joints and hydraulic rams are driven directly by the simulation state (functional, not decorative).
import * as THREE from 'three';
import { box, cyl, mat, makeRam, C, treadTexture } from './materials.js';
import { EXC } from '../sim/excavator.js';
import { TRUCK } from '../sim/dumptruck.js';

function bucketMesh() {
    const s = new THREE.Shape();           // profile in the arm plane: pivot at (0,0), cutting edge at (L3,0); the mouth opens toward -y
    s.moveTo(-0.05, 0.1); s.lineTo(0.2, 0.62); s.lineTo(0.85, 0.66); s.lineTo(EXC.L3 + 0.05, 0.08); s.lineTo(EXC.L3 + 0.05, -0.02); s.lineTo(0.9, 0.46); s.lineTo(0.25, 0.44); s.lineTo(0.1, -0.1); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.15, bevelEnabled: false }); g.translate(0, 0, -0.575);
    const m = new THREE.Mesh(g, mat(C.yellowDark)); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m);
    for (let i = -2; i <= 2; i++) { const t = box(0.22, 0.12, 0.13, C.steelLight); t.position.set(EXC.L3 + 0.1, 0.02, i * 0.24); grp.add(t); }
    return grp;
}

export function buildExcavator() {
    const root = new THREE.Group(), parts = {};
    // tracks
    parts.tread = [treadTexture(), treadTexture()];
    for (const side of [-1, 1]) {
        const t = box(4.5, 0.9, 0.75, C.rubber); t.material = new THREE.MeshStandardMaterial({ map: parts.tread[side < 0 ? 0 : 1], roughness: 0.9 });
        t.position.set(0, 0.45, side * 1.2); root.add(t);
        for (const x of [-2.05, 2.05]) { const w = cyl(0.5, 0.78, C.steel, 'z', 14); w.position.set(x, 0.5, side * 1.2); root.add(w); }
        const guard = box(4.6, 0.12, 0.9, C.dark); guard.position.set(0, 0.98, side * 1.2); root.add(guard);
    }
    const frame = box(3.4, 0.5, 2.0, C.dark); frame.position.set(0, 0.85, 0); root.add(frame);
    // cab / upper structure swings
    const cab = new THREE.Group(); root.add(cab); parts.cab = cab;
    const deck = box(3.6, 0.35, 2.5, C.yellow); deck.position.set(-0.2, 1.15, 0); cab.add(deck);
    const engine = box(1.9, 0.95, 2.3, C.yellow); engine.position.set(-1.0, 1.82, 0); cab.add(engine);
    const cw = box(0.9, 1.15, 2.3, C.dark); cw.position.set(-2.1, 1.75, 0); cab.add(cw);
    const exhaust = cyl(0.09, 0.8, C.steel, 'y', 8); exhaust.position.set(-1.6, 2.7, 0.7); cab.add(exhaust);
    const cabin = box(1.5, 1.35, 1.15, C.yellow); cabin.position.set(0.55, 1.95, -0.55); cab.add(cabin);
    const glass = box(0.08, 1.0, 0.95, C.glass, { roughness: 0.1, metalness: 0.5 }); glass.position.set(1.33, 2.0, -0.55); cab.add(glass);
    const roof = box(1.7, 0.1, 1.3, C.dark); roof.position.set(0.55, 2.68, -0.55); cab.add(roof);
    const beacon = cyl(0.12, 0.2, 0xff8c00, 'y', 10, { emissive: 0xff6a00, emissiveIntensity: 0.8 }); beacon.position.set(-1.2, 2.4, -0.8); cab.add(beacon); parts.beacon = beacon;
    // boom / arm / bucket chain (arm plane = local x forward, y up)
    const foot = box(0.6, 0.9, 0.7, C.yellowDark); foot.position.set(EXC.pivot[0] - 0.1, EXC.pivot[1] - 0.25, 0); cab.add(foot);
    const boom = new THREE.Group(); boom.position.set(EXC.pivot[0], EXC.pivot[1], 0); cab.add(boom); parts.boom = boom;
    const b1 = box(EXC.L1, 0.62, 0.55, C.yellow); b1.position.set(EXC.L1 / 2, 0.14, 0); boom.add(b1);
    const b2 = box(EXC.L1 * 0.5, 0.12, 0.7, C.yellowDark); b2.position.set(EXC.L1 * 0.62, 0.5, 0); boom.add(b2);
    boom.add(cyl(0.3, 0.8, C.steel, 'z', 14));
    const arm = new THREE.Group(); arm.position.set(EXC.L1, 0, 0); boom.add(arm); parts.arm = arm;
    const a1 = box(EXC.L2, 0.42, 0.34, C.yellow); a1.position.set(EXC.L2 / 2, 0.05, 0); arm.add(a1);
    arm.add(cyl(0.22, 0.7, C.steel, 'z', 12));
    const bucket = new THREE.Group(); bucket.position.set(EXC.L2, 0, 0); arm.add(bucket); parts.bucket = bucket;
    bucket.add(bucketMesh());
    bucket.add(cyl(0.18, 0.9, C.steel, 'z', 12));
    // dirt held in the bucket (scale shows fill)
    const dirt = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat(C.soil)); dirt.scale.set(1, 0.5, 1.0); dirt.position.set(0.85, 0.3, 0); bucket.add(dirt); parts.dirt = dirt;
    // hydraulic rams (anchors recomputed from the joint angles each frame)
    parts.ramBoom = makeRam(); parts.ramArm = makeRam(); parts.ramBucket = makeRam();
    for (const r of [parts.ramBoom, parts.ramArm, parts.ramBucket]) { r.position.z = 0.0; cab.add(r); }
    parts.ramBoom.position.z = 0.28; parts.ramArm.position.z = 0.0; parts.ramBucket.position.z = 0.0;
    parts.ramArm.visible = true;

    const rot = (a, x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    return {
        group: root, parts,
        update(m, dt) {
            root.position.set(m.x, 0, m.z); root.rotation.y = m.yaw;
            cab.rotation.y = m.swing;
            boom.rotation.z = m.boomA; arm.rotation.z = m.armA; bucket.rotation.z = m.bucketA;
            const [px, py] = EXC.pivot, a1 = m.boomA, a2 = a1 + m.armA, a3 = a2 + m.bucketA;
            const p1 = [px + EXC.L1 * Math.cos(a1), py + EXC.L1 * Math.sin(a1)], p2 = [p1[0] + EXC.L2 * Math.cos(a2), p1[1] + EXC.L2 * Math.sin(a2)];
            const add = (o, v) => [o[0] + v[0], o[1] + v[1]];
            parts.ramBoom.set(0.35, 1.15, ...add([px, py], rot(a1, 1.7, -0.15)));
            parts.ramArm.set(...add([px, py], rot(a1, 3.6, 0.35)), ...add(p1, rot(a2, 0.55, 0.3)));
            parts.ramBucket.set(...add(p1, rot(a2, 1.5, 0.28)), ...add(p2, rot(a3, 0.3, 0.38)));
            parts.tread[0].offset.x = -m.trackL * 0.9; parts.tread[1].offset.x = -m.trackR * 0.9;
            const fill = m.bucket.fill; parts.dirt.visible = fill > 0.02; parts.dirt.scale.set(0.9 + 0.2 * fill, 0.15 + 0.5 * fill, 0.95);
            parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 160);
        }
    };
}

export function buildDumpTruck() {
    const root = new THREE.Group(), parts = {};
    const frame = box(7.4, 0.42, 1.5, C.dark); frame.position.set(-0.2, 0.95, 0); root.add(frame);
    // cab
    const cab = box(1.9, 1.85, 2.4, C.orange); cab.position.set(2.7, 2.05, 0); root.add(cab);
    const hood = box(1.3, 1.0, 2.2, C.orange); hood.position.set(4.05, 1.6, 0); root.add(hood);
    const glass = box(0.08, 0.95, 2.1, C.glass, { roughness: 0.1, metalness: 0.5 }); glass.position.set(3.67, 2.45, 0); root.add(glass);
    const bumper = box(0.35, 0.5, 2.5, C.dark); bumper.position.set(4.8, 1.0, 0); root.add(bumper);
    const grille = box(0.06, 0.7, 1.7, C.steelLight); grille.position.set(4.72, 1.6, 0); root.add(grille);
    for (const s of [-1, 1]) { const hl = box(0.08, 0.22, 0.4, 0xfff3b0, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }); hl.position.set(4.74, 1.25, s * 0.85); root.add(hl); }
    const tank = cyl(0.4, 1.4, C.steel, 'z', 12); tank.position.set(1.1, 0.95, 1.15); tank.rotation.set(0, 0, 0); root.add(tank);
    const stack = cyl(0.1, 1.6, C.steel, 'y', 8); stack.position.set(3.2, 3.4, 1.05); root.add(stack);
    const beacon = cyl(0.13, 0.22, 0xff8c00, 'y', 10, { emissive: 0xff6a00, emissiveIntensity: 0.8 }); beacon.position.set(2.7, 3.1, 0); root.add(beacon); parts.beacon = beacon;
    // wheels
    parts.wheels = []; parts.frontWheels = [];
    const addWheel = (x, z, front, dual) => {
        const g = new THREE.Group(); g.position.set(x, 0.62, z);
        const tire = cyl(0.66, 0.5, C.rubber, 'z', 16), hub = cyl(0.3, 0.52, C.steelLight, 'z', 10), lug = box(0.12, 0.62, 0.54, C.dark);
        tire.rotation.set(0, 0, 0); g.add(tire, hub);
        const spin = new THREE.Group(); spin.add(tire, hub, lug); g.add(spin);
        root.add(g); parts.wheels.push(spin); if (front) parts.frontWheels.push(g);
    };
    for (const s of [-1, 1]) { addWheel(3.0, s * 1.25, true); addWheel(-1.7, s * 1.3); addWheel(-3.0, s * 1.3); }
    // bed (hinged at rear)
    const B = TRUCK.bed, bed = new THREE.Group(); bed.position.set(B.hingeX, B.floorY, 0); root.add(bed); parts.bed = bed;
    const floor = box(B.len, 0.24, B.wid, C.steel); floor.position.set(B.len / 2, 0, 0); bed.add(floor);
    for (const s of [-1, 1]) { const w = box(B.len, B.wall, 0.2, C.yellowDark); w.position.set(B.len / 2, B.wall / 2, s * (B.wid / 2)); bed.add(w); }
    const fw = box(0.22, B.wall + 0.6, B.wid, C.yellowDark); fw.position.set(B.len, (B.wall + 0.6) / 2, 0); bed.add(fw);
    const gate = box(0.18, B.wall, B.wid, C.yellow); gate.position.set(0, B.wall / 2, 0); bed.add(gate); parts.gate = gate;
    const dirt = new THREE.Group(); bed.add(dirt); parts.dirt = dirt;
    parts.ram = makeRam(); root.add(parts.ram);

    return {
        group: root, parts,
        update(m, dt) {
            root.position.set(m.x, 0, m.z); root.rotation.y = m.yaw;
            parts.bed.rotation.z = m.tilt;
            parts.gate.position.y = B.wall / 2 - m.gate * (B.wall + 0.3);
            for (const w of parts.wheels) w.rotation.z -= (m.speed / 0.66) * dt;
            for (const f of parts.frontWheels) f.rotation.y = -m.steer;
            // lift ram: from chassis to underside of the bed's front third (in local x,y)
            const c = Math.cos(m.tilt), s = Math.sin(m.tilt), lx = 3.0, ly = -0.15;
            const bx = B.hingeX + lx * c - ly * s, by = B.floorY + lx * s + ly * c;
            parts.ram.set(-0.3, 1.0, bx, by);
            parts.beacon.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(performance.now() / 160);
        }
    };
}
