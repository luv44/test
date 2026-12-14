"""Rainy night street: wet asphalt + sidewalk, shop buildings with lit windows, a warm street lamp, cardboard box, props, bokeh lights, rain.
Street runs along X.  Road y<1.0, curb at y 1.0-1.15, sidewalk 1.15..4.5, buildings from y=4.5."""
import math
import random
import bpy
from common import *

LAMP = (2.35, 1.45)          # street-lamp base (x, y)
BOX = (1.5, 1.55)           # puppy box centre


def _noise_rough(m, lo, hi, scale=2.0, bump=0.0, detail=8.0):
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.42
    ramp.inputs["From Max"].default_value = 0.62
    ramp.inputs["To Min"].default_value = lo
    ramp.inputs["To Max"].default_value = hi
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs["Result"], b.inputs["Roughness"])
    if bump:
        n2 = nt.nodes.new("ShaderNodeTexNoise")
        n2.inputs["Scale"].default_value = 70
        n2.inputs["Detail"].default_value = 6
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.01
        nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
        nt.links.new(n2.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])


def build_world():
    w = bpy.data.worlds.new("NightRain")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = srgb("#0d1a2e")
    bg.inputs["Strength"].default_value = 0.12
    bpy.context.scene.world = w
    return w


def plane(name, sx, sy, loc, rot=(0, 0, 0), material=None):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in bm.verts:
        v.co.x *= 2 * sx
        v.co.y *= 2 * sy
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    if material:
        o.data.materials.append(material)
    return link(o)


def build_street():
    random.seed(11)
    asphalt = mat("WetAsphalt", "#1b1d22", 0.15, spec=0.7)
    _noise_rough(asphalt, 0.05, 0.55, scale=0.7, bump=0.25)
    side = mat("Sidewalk", "#4a4a4f", 0.3, spec=0.6)
    _noise_rough(side, 0.12, 0.5, scale=1.1, bump=0.15)
    curbm = mat("Curb", "#6b6b70", 0.35)
    # ground
    plane("Road", 40, 4.0, (0, -3.0, 0), material=asphalt)
    box("Sidewalk", (40, 3.35, 0.15), (0, 2.825, -0.075), side, bevel=0.004, seg=1)
    box("Curb", (40, 0.16, 0.16), (0, 1.07, -0.02), curbm, bevel=0.012, seg=2)
    # a stripe of road paint
    paint = mat("RoadPaint", "#b9b08a", 0.4, spec=0.6)
    for i in range(-8, 9):
        box(f"Dash{i}", (1.4, 0.12, 0.004), (i * 3.0, -3.8, 0.002), paint, bevel=0.0)
    # buildings
    wall_cols = ["#2b2530", "#2d2a33", "#31293a", "#262b33", "#3a2c2c"]
    win_cols = [("#ff9a2e", 1.1), ("#ffc04a", 1.0), ("#3fa8ff", 0.7), ("#ff6a3d", 0.9), ("#ffe2a0", 1.0)]
    x = -14.0
    wins = {c: mat(f"Win_{c[1:]}", "#111111", 0.2, emit=c, emit_strength=s) for c, s in win_cols}
    frame_m = mat("WinFrame", "#0c0c10", 0.5)
    dark_win = mat("WinDark", "#08101a", 0.08, spec=0.8)
    i = 0
    while x < 14.0:
        wd = random.uniform(3.2, 5.0)
        ht = random.uniform(5.5, 8.5)
        wall = mat(f"Wall{i}", random.choice(wall_cols), 0.75)
        box(f"Bldg{i}", (wd, 3.0, ht), (x + wd / 2, 6.0, ht / 2), wall, bevel=0.03, seg=1)
        # shopfront band + windows
        for fl in range(int(ht // 1.4)):
            for k in range(int(wd // 1.1)):
                wx = x + 0.55 + k * 1.1
                wz = 1.9 + fl * 1.4
                if wz > ht - 0.5:
                    continue
                m = random.choice(list(wins.values())) if random.random() < 0.55 else dark_win
                plane(f"w{i}_{fl}_{k}", 0.38, 0.5, (wx, 4.49, wz), (90, 0, 0), m)
                box(f"mv{i}_{fl}_{k}", (0.03, 0.02, 1.0), (wx, 4.47, wz), frame_m, bevel=0, seg=1)
                box(f"mh{i}_{fl}_{k}", (0.76, 0.02, 0.03), (wx, 4.47, wz), frame_m, bevel=0, seg=1)
        # ground-floor shop window + awning
        if random.random() < 0.8:
            sm = random.choice(list(wins.values()))
            plane(f"shop{i}", min(1.3, wd * 0.32), 0.7, (x + wd * 0.5, 4.485, 1.2), (90, 0, 0), sm)
            box(f"awn{i}", (min(2.8, wd * 0.8), 0.9, 0.06), (x + wd * 0.5, 4.1, 2.35), mat(f"Awn{i}", random.choice(["#8e2a2a", "#2a4a8e", "#2a7a5a"]), 0.6), bevel=0.01, seg=1)
        x += wd + 0.15
        i += 1
    # distant bokeh sources: tiny emissive discs far behind the road for DOF highlights
    cols = ["#ff5a3c", "#ffb347", "#59d1ff", "#ffe08a", "#ff77c2", "#8dffb0"]
    far = {c: mat(f"Bk_{c[1:]}", "#111111", 0.2, emit=c, emit_strength=6.0) for c in cols}
    for j in range(46):
        bx = random.uniform(-16, 16)
        by = random.uniform(-14, -22) if random.random() < 0.5 else random.uniform(12, 20)
        bz = random.uniform(0.6, 5.0)
        r = random.uniform(0.15, 0.4)
        o = sphere(f"Bokeh{j}", r, (bx, by, bz), (1, 1, 1), far[random.choice(cols)], 8)
    # lamp
    lx, ly = LAMP
    pole = mat("LampPole", "#1b1d21", 0.4, metal=0.8)
    cylinder("LampPole", 0.045, 3.4, (lx, ly, 1.7), (0, 0, 0), pole, 16)
    cylinder("LampBase", 0.085, 0.5, (lx, ly, 0.25), (0, 0, 0), pole, 16)
    box("LampArm", (0.7, 0.05, 0.05), (lx + 0.3, ly, 3.4), pole, bevel=0.01)
    hood = box("LampHood", (0.42, 0.26, 0.09), (lx + 0.56, ly, 3.45), pole, bevel=0.02)
    bulb = mat("LampBulb", "#fff0d0", 0.2, emit="#ffb866", emit_strength=60.0)
    sphere("LampBulb", 0.08, (lx + 0.56, ly, 3.37), (1.2, 1, 0.5), bulb, 16)
    # trash can, crate, bus-stop sign
    can = mat("TrashCan", "#3a4a42", 0.35, metal=0.6)
    cylinder("TrashCan", 0.22, 0.78, (-0.4, 4.0, 0.39), (0, 0, 0), can, 24)
    cylinder("TrashLid", 0.235, 0.05, (-0.4, 4.0, 0.80), (0, 0, 0), mat("TrashLid", "#2b3731", 0.3, metal=0.6), 24)
    # cardboard box (open, around the puppy)
    cb = mat("Cardboard", "#9c7448", 0.85)
    bx, by = BOX
    t = 0.012
    L, Wd, H = 0.46, 0.34, 0.20
    box("BoxFloor", (L, Wd, t), (bx, by, t / 2), cb, bevel=0.003, seg=1)
    box("BoxFront", (L, t, H), (bx, by - Wd / 2, H / 2), cb, bevel=0.003, seg=1)
    box("BoxBack", (L, t, H), (bx, by + Wd / 2, H / 2), cb, bevel=0.003, seg=1)
    box("BoxL", (t, Wd, H), (bx - L / 2, by, H / 2), cb, bevel=0.003, seg=1)
    box("BoxR", (t, Wd, H), (bx + L / 2, by, H / 2), cb, bevel=0.003, seg=1)
    towel = mat("Towel", "#b8c4d6", 0.9)
    box("Towel", (L - 0.04, Wd - 0.04, 0.03), (bx, by, 0.03), towel, bevel=0.01)
    # litter / puddle highlights on the ground
    for j in range(12):
        o = sphere(f"Leaf{j}", 0.04, (random.uniform(-3, 4), random.uniform(1.2, 3.8), 0.012), (1, 0.6, 0.12), mat("Leaf", "#6a4a1c", 0.7), 8)
        o.rotation_euler[2] = random.uniform(0, 6)


def build_lights():
    lx, ly = LAMP
    # warm street-lamp spot aimed at box/puppy
    sp = bpy.data.lights.new("LampSpot", "SPOT")
    sp.energy = 1100
    sp.color = (1.0, 0.68, 0.38)
    sp.spot_size = math.radians(115)
    sp.spot_blend = 0.85
    sp.shadow_soft_size = 0.12
    o = bpy.data.objects.new("LampSpot", sp)
    link(o)
    o.location = (lx + 0.56, ly, 3.35)
    from mathutils import Vector
    d = Vector((BOX[0] + 0.2, BOX[1] + 0.3, 0.3)) - o.location
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    # warm shop-window spill from the left side, low
    a = bpy.data.lights.new("ShopSpill", "AREA")
    a.energy = 90
    a.color = (1.0, 0.62, 0.3)
    a.size = 5
    a.size_y = 2
    o = bpy.data.objects.new("ShopSpill", a)
    link(o)
    o.location = (-2.0, 4.4, 1.3)
    o.rotation_euler = (math.radians(100), 0, 0)
    # teal rim from behind/high (buildings side), reads on Milo's shoulders and puppy fur
    r = bpy.data.lights.new("TealRim", "AREA")
    r.energy = 520
    r.color = (0.25, 0.75, 0.85)
    r.size = 3
    r.size_y = 1.5
    o = bpy.data.objects.new("TealRim", r)
    link(o)
    o.location = (-0.5, 5.2, 3.0)
    o.rotation_euler = (math.radians(65), 0, math.radians(8))
    # cool sky fill from the road side
    f = bpy.data.lights.new("RoadFill", "AREA")
    f.energy = 70
    f.color = (0.45, 0.6, 0.95)
    f.size = 7
    o = bpy.data.objects.new("RoadFill", f)
    link(o)
    o.location = (0, -5, 4)
    o.rotation_euler = (math.radians(65), 0, 0)
    # light-cone card around the lamp (cheap volumetric look)
    cone = mat("LampCone", "#ffb866", 1.0, emit="#ffb066", emit_strength=0.5, alpha=0.05)
    cone.blend_method = "BLEND" if hasattr(cone, "blend_method") else None
    import bmesh
    me = bpy.data.meshes.new("LampCone")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=0.12, radius2=1.9, depth=3.3)
    bm.to_mesh(me)
    bm.free()
    c = bpy.data.objects.new("LampCone", me)
    c.data.materials.append(cone)
    c.location = (lx + 0.56, ly, 1.7)
    c.visible_shadow = False
    # (cone card disabled: it washed out close-ups)


# ----------------------------------------------------------------------------------------------- rain
def _rain_mesh(name, n, size, seed):
    rnd = random.Random(seed)
    me = bpy.data.meshes.new(name)
    sx, sy, sz = size
    verts = [(rnd.uniform(-sx / 2, sx / 2), rnd.uniform(-sy / 2, sy / 2), 0.0) for _ in range(n)]
    me.from_pydata(verts, [], [])
    me.update()
    ph = me.attributes.new("phase", "FLOAT", "POINT")
    ph.data.foreach_set("value", [rnd.random() for _ in range(n)])
    sp = me.attributes.new("spd", "FLOAT", "POINT")
    sp.data.foreach_set("value", [rnd.uniform(0.9, 1.25) for _ in range(n)])
    return me


def build_rain(name, count, size, loc, fall_speed=11.0, streak=0.5, width=0.0022, seed=1, parent=None):
    """Deterministic rain: every point's height = top - ((phase*H + t*speed) mod H).  No simulation -> any frame renders identically."""
    me = _rain_mesh(name, count, size, seed)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    link(ob)
    if parent:
        ob.parent = parent
    ob.visible_shadow = False
    sx, sy, H = size
    # streak instance (thin, slightly slanted)
    sm = bpy.data.meshes.new(name + "_streak")
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= width
        v.co.y *= width
        v.co.z *= streak
    bm.to_mesh(sm)
    bm.free()
    mm = bpy.data.materials.new(name + "_mat")
    mm.use_nodes = True
    b = mm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.85, 0.92, 1.0, 1)
    b.inputs["Roughness"].default_value = 0.2
    b.inputs["Alpha"].default_value = 0.14
    b.inputs["Emission Color"].default_value = (0.7, 0.85, 1.0, 1)
    b.inputs["Emission Strength"].default_value = 0.35
    sm.materials.append(mm)
    so = bpy.data.objects.new(name + "_streakobj", sm)
    link(so)
    so.hide_render = True
    so.hide_viewport = True
    so.rotation_euler = (0, 0, 0)
    ng = bpy.data.node_groups.new(name + "_GN", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes
    L = ng.links
    gi = N.new("NodeGroupInput")
    go = N.new("NodeGroupOutput")

    def na(attr):
        n = N.new("GeometryNodeInputNamedAttribute")
        n.data_type = "FLOAT"
        n.inputs["Name"].default_value = attr
        return n.outputs[0]

    def math_(op, a=None, b=None, c=None):
        n = N.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    t = N.new("GeometryNodeInputSceneTime")
    seconds = t.outputs["Seconds"]
    phase, spd = na("phase"), na("spd")
    travel = math_("MULTIPLY", seconds, math_("MULTIPLY", spd, fall_speed))
    pos = math_("MODULO", math_("ADD", math_("MULTIPLY", phase, H), travel), H)
    z = math_("SUBTRACT", H, pos)
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(z, comb.inputs["Z"])
    # slight wind drift along +X following the fall (keeps streaks parallel to their slant)
    L.new(math_("MULTIPLY", z, -0.12), comb.inputs["X"])
    sp_ = N.new("GeometryNodeSetPosition")
    L.new(gi.outputs[0], sp_.inputs["Geometry"])
    L.new(comb.outputs[0], sp_.inputs["Offset"])
    oi = N.new("GeometryNodeObjectInfo")
    oi.inputs["Object"].default_value = so
    oi.transform_space = "RELATIVE"
    iop = N.new("GeometryNodeInstanceOnPoints")
    L.new(sp_.outputs[0], iop.inputs["Points"])
    L.new(oi.outputs["Geometry"], iop.inputs["Instance"])
    rot = N.new("ShaderNodeCombineXYZ")
    rot.inputs["Y"].default_value = math.radians(-6.8)   # slant matches the wind drift (0.12 rad ~ 6.8 deg)
    L.new(rot.outputs[0], iop.inputs["Rotation"])
    L.new(iop.outputs[0], go.inputs[0])
    m = ob.modifiers.new("Rain", "NODES")
    m.node_group = ng
    return ob
