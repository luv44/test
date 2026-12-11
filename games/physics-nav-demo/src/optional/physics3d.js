// Optional 3D physics (Jolt Physics, MIT). Lazy: nothing loads until createPhysics() is called.
// Uses the embedded-WASM entry ("wasm-compat"): one JS chunk, no separate .wasm request.
const LAYER_STATIC = 0, LAYER_DYNAMIC = 1;

export async function createPhysics({ gravity = [0, -9.81, 0] } = {}) {
    const { default: initJolt } = await import('jolt-physics/wasm-compat');
    const Jolt = await initJolt();

    const settings = new Jolt.JoltSettings();
    const pairFilter = new Jolt.ObjectLayerPairFilterTable(2);
    pairFilter.EnableCollision(LAYER_STATIC, LAYER_DYNAMIC);
    pairFilter.EnableCollision(LAYER_DYNAMIC, LAYER_DYNAMIC);
    const bpStatic = new Jolt.BroadPhaseLayer(0), bpDynamic = new Jolt.BroadPhaseLayer(1);
    const bpInterface = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
    bpInterface.MapObjectToBroadPhaseLayer(LAYER_STATIC, bpStatic);
    bpInterface.MapObjectToBroadPhaseLayer(LAYER_DYNAMIC, bpDynamic);
    settings.mObjectLayerPairFilter = pairFilter;
    settings.mBroadPhaseLayerInterface = bpInterface;
    settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpInterface, 2, pairFilter, 2);
    const jolt = new Jolt.JoltInterface(settings);
    Jolt.destroy(settings);

    const system = jolt.GetPhysicsSystem();
    const bodies = system.GetBodyInterface();
    system.SetGravity(new Jolt.Vec3(...gravity));

    const contactHandlers = [];
    const listener = new Jolt.ContactListenerJS();
    listener.OnContactValidate = () => Jolt.ValidateResult_AcceptAllContactsForThisBodyPair;
    listener.OnContactAdded = (p1, p2) => {
        const a = Jolt.wrapPointer(p1, Jolt.Body), b = Jolt.wrapPointer(p2, Jolt.Body);
        for (const h of contactHandlers) h(a.GetID().GetIndex(), b.GetID().GetIndex());
    };
    listener.OnContactPersisted = () => {};
    listener.OnContactRemoved = () => {};
    system.SetContactListener(listener);

    const make = (shape, [x, y, z], motion, layer, { restitution = 0, friction = 0.5 } = {}) => {
        const cs = new Jolt.BodyCreationSettings(shape, new Jolt.RVec3(x, y, z), new Jolt.Quat(0, 0, 0, 1), motion, layer);
        cs.mRestitution = restitution;
        cs.mFriction = friction;
        const body = bodies.CreateBody(cs);
        Jolt.destroy(cs);
        bodies.AddBody(body.GetID(), motion === Jolt.EMotionType_Static ? Jolt.EActivation_DontActivate : Jolt.EActivation_Activate);
        return body;
    };

    return {
        Jolt,
        gravity: () => { const g = system.GetGravity(); return [g.GetX(), g.GetY(), g.GetZ()]; },
        addStaticBox: (half, pos, opts) => make(new Jolt.BoxShape(new Jolt.Vec3(...half), 0.05, null), pos, Jolt.EMotionType_Static, LAYER_STATIC, opts),
        addBox: (half, pos, opts) => make(new Jolt.BoxShape(new Jolt.Vec3(...half), 0.05, null), pos, Jolt.EMotionType_Dynamic, LAYER_DYNAMIC, opts),
        addSphere: (radius, pos, opts) => make(new Jolt.SphereShape(radius), pos, Jolt.EMotionType_Dynamic, LAYER_DYNAMIC, opts),
        position: (body) => { const p = body.GetPosition(); return [p.GetX(), p.GetY(), p.GetZ()]; },
        velocity: (body) => { const v = body.GetLinearVelocity(); return [v.GetX(), v.GetY(), v.GetZ()]; },
        isActive: (body) => body.IsActive(),
        indexOf: (body) => body.GetID().GetIndex(),
        onContact: (fn) => contactHandlers.push(fn),
        /** Advance the simulation. Fixed sub-steps keep results deterministic. */
        step(seconds, hz = 60) {
            const n = Math.max(1, Math.round(seconds * hz));
            for (let i = 0; i < n; i++) jolt.Step(1 / hz, 1);
        },
        destroy() { Jolt.destroy(listener); Jolt.destroy(jolt); }
    };
}
