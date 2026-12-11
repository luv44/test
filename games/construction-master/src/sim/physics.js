// Lazy Jolt Physics wrapper. Nothing loads until PhysicsWorld.create() is called (when a level starts).
//  web target:     jolt-physics/wasm-compat (WASM embedded in the JS chunk)
//  youtube target: jolt-physics/asm         (pure asm.js: no WebAssembly, eval or workers, per YouTube review rules)
const LAYER_STATIC = 0, LAYER_DYNAMIC = 1;

async function loadJolt() {
    if (typeof __TARGET__ !== 'undefined' && __TARGET__ === 'youtube') return (await import('jolt-physics/asm')).default;
    return (await import('jolt-physics/wasm-compat')).default;
}

export class PhysicsWorld {
    static async create(opts = {}) {
        const Jolt = await (await loadJolt())();
        return new PhysicsWorld(Jolt, opts);
    }

    constructor(Jolt, { gravity = -9.81 } = {}) {
        this.Jolt = Jolt;
        const settings = new Jolt.JoltSettings();
        const pairFilter = new Jolt.ObjectLayerPairFilterTable(2);
        pairFilter.EnableCollision(LAYER_STATIC, LAYER_DYNAMIC);
        pairFilter.EnableCollision(LAYER_DYNAMIC, LAYER_DYNAMIC);
        const bpS = new Jolt.BroadPhaseLayer(0), bpD = new Jolt.BroadPhaseLayer(1);
        const bpI = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
        bpI.MapObjectToBroadPhaseLayer(LAYER_STATIC, bpS);
        bpI.MapObjectToBroadPhaseLayer(LAYER_DYNAMIC, bpD);
        settings.mObjectLayerPairFilter = pairFilter;
        settings.mBroadPhaseLayerInterface = bpI;
        settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpI, 2, pairFilter, 2);
        this.jolt = new Jolt.JoltInterface(settings);
        Jolt.destroy(settings);
        this.system = this.jolt.GetPhysicsSystem();
        this.bodies = this.system.GetBodyInterface();
        this.system.SetGravity(new Jolt.Vec3(0, gravity, 0));
        this._v = new Jolt.RVec3(0, 0, 0); this._q = new Jolt.Quat(0, 0, 0, 1); this._vel = new Jolt.Vec3(0, 0, 0);
        this.handles = new Set();
        this.pool = [];                       // parked standard clumps (object pooling)
        this.impactListeners = [];
        this._installContactListener();
    }

    _installContactListener() {
        const { Jolt } = this;
        const l = new Jolt.ContactListenerJS();
        l.OnContactValidate = () => Jolt.ValidateResult_AcceptAllContactsForThisBodyPair;
        l.OnContactAdded = (p1, p2) => {
            if (!this.impactListeners.length) return;
            const a = Jolt.wrapPointer(p1, Jolt.Body), b = Jolt.wrapPointer(p2, Jolt.Body);
            const va = a.GetLinearVelocity(), vb = b.GetLinearVelocity();
            const dx = va.GetX() - vb.GetX(), dy = va.GetY() - vb.GetY(), dz = va.GetZ() - vb.GetZ();
            const speed = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (speed > 1.2) for (const f of this.impactListeners) f(speed, a.GetPosition().GetX(), a.GetPosition().GetY(), a.GetPosition().GetZ());
        };
        l.OnContactPersisted = () => {}; l.OnContactRemoved = () => {};
        this.system.SetContactListener(l);
        this._listener = l;
    }

    _make(shape, pos, quat, motion, layer, { restitution = 0.05, friction = 0.6, linearDamping = 0.05, angularDamping = 0.2 } = {}) {
        const { Jolt } = this;
        const cs = new Jolt.BodyCreationSettings(shape, new Jolt.RVec3(pos[0], pos[1], pos[2]), new Jolt.Quat(quat[0], quat[1], quat[2], quat[3]), motion, layer);
        cs.mRestitution = restitution; cs.mFriction = friction; cs.mLinearDamping = linearDamping; cs.mAngularDamping = angularDamping;
        const body = this.bodies.CreateBody(cs);
        Jolt.destroy(cs);
        this.bodies.AddBody(body.GetID(), motion === Jolt.EMotionType_Static ? Jolt.EActivation_DontActivate : Jolt.EActivation_Activate);
        const h = { body, id: body.GetID(), kind: motion === Jolt.EMotionType_Kinematic ? 'kinematic' : motion === Jolt.EMotionType_Static ? 'static' : 'dynamic', added: true };
        this.handles.add(h);
        return h;
    }

    addStaticBox(half, pos) { return this._make(new this.Jolt.BoxShape(new this.Jolt.Vec3(half[0], half[1], half[2]), 0.02, null), pos, [0, 0, 0, 1], this.Jolt.EMotionType_Static, LAYER_STATIC, { friction: 0.9 }); }
    addKinematicBox(half, pos, quat = [0, 0, 0, 1]) { return this._make(new this.Jolt.BoxShape(new this.Jolt.Vec3(half[0], half[1], half[2]), 0.02, null), pos, quat, this.Jolt.EMotionType_Kinematic, LAYER_DYNAMIC, { friction: 0.7 }); }
    addDynamicBox(half, pos, quat = [0, 0, 0, 1], opts) { return this._make(new this.Jolt.BoxShape(new this.Jolt.Vec3(half[0], half[1], half[2]), 0.02, null), pos, quat, this.Jolt.EMotionType_Dynamic, LAYER_DYNAMIC, { friction: 0.8, ...opts }); }

    /** Soil clump: pooled sphere. radius is quantised so bodies can be reused. */
    addClump(pos, radius = 0.39) {
        const key = Math.round(radius * 100);
        const i = this.pool.findIndex((p) => p.key === key);
        if (i >= 0) {
            const h = this.pool.splice(i, 1)[0].h;
            this._v.Set(pos[0], pos[1], pos[2]); this._q.Set(0, 0, 0, 1);
            this.bodies.SetPositionAndRotation(h.id, this._v, this._q, this.Jolt.EActivation_Activate);
            this._vel.Set(0, 0, 0); this.bodies.SetLinearAndAngularVelocity(h.id, this._vel, this._vel);
            this.bodies.AddBody(h.id, this.Jolt.EActivation_Activate); h.added = true;
            return h;
        }
        const h = this._make(new this.Jolt.SphereShape(radius), pos, [0, 0, 0, 1], this.Jolt.EMotionType_Dynamic, LAYER_DYNAMIC, { friction: 0.8, restitution: 0.0, linearDamping: 0.35, angularDamping: 5 });
        h.key = key;
        return h;
    }
    /** Return a clump to the pool (removed from the simulation, memory kept). */
    releaseClump(h) {
        if (!h.added) return;
        this.bodies.RemoveBody(h.id); h.added = false;
        if (this.pool.length < 160 && h.key) this.pool.push({ key: h.key, h });
        else { this.bodies.DestroyBody(h.id); this.handles.delete(h); }
    }
    remove(h) { if (h.added) this.bodies.RemoveBody(h.id); this.bodies.DestroyBody(h.id); this.handles.delete(h); h.added = false; }

    moveKinematic(h, pos, quat, dt) {
        this._v.Set(pos[0], pos[1], pos[2]); this._q.Set(quat[0], quat[1], quat[2], quat[3]);
        this.bodies.MoveKinematic(h.id, this._v, this._q, dt);
    }
    teleport(h, pos, quat = [0, 0, 0, 1]) {
        this._v.Set(pos[0], pos[1], pos[2]); this._q.Set(quat[0], quat[1], quat[2], quat[3]);
        this.bodies.SetPositionAndRotation(h.id, this._v, this._q, this.Jolt.EActivation_Activate);
    }
    setVelocity(h, v) { this._vel.Set(v[0], v[1], v[2]); this.bodies.SetLinearVelocity(h.id, this._vel); }
    setAngularVelocity(h, v) { this._vel.Set(v[0], v[1], v[2]); this.bodies.SetAngularVelocity(h.id, this._vel); }
    activate(h) { this.bodies.ActivateBody(h.id); }

    position(h) { const p = h.body.GetPosition(); return [p.GetX(), p.GetY(), p.GetZ()]; }
    quat(h) { const q = h.body.GetRotation(); return [q.GetX(), q.GetY(), q.GetZ(), q.GetW()]; }
    speed(h) { const v = h.body.GetLinearVelocity(); return Math.hypot(v.GetX(), v.GetY(), v.GetZ()); }
    isActive(h) { return h.body.IsActive(); }

    /** Remove every body (used between sequential test worlds that share one Jolt instance). */
    clearAll() {
        for (const h of [...this.handles]) { if (h.added) this.bodies.RemoveBody(h.id); this.bodies.DestroyBody(h.id); h.added = false; }
        this.handles.clear(); this.pool.length = 0;
    }

    step(dt) { this.jolt.Step(dt, dt > 1 / 45 ? 2 : 1); }

    destroy() { this.Jolt.destroy(this._listener); this.Jolt.destroy(this.jolt); }
}

/** Quaternion [x,y,z,w] for yaw about +Y followed by a rotation about the local Z axis (bed tilt, boom pitch). */
export function quatYawPitch(yaw, tiltZ = 0) {
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(tiltZ / 2), sp = Math.sin(tiltZ / 2);
    return [sy * sp, sy * cp, cy * sp, cy * cp];
}
