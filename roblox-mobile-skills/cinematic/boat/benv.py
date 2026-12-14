"""Daytime rainy street for 'Milo and the Paper Boat': sidewalk (y>1), curb, gutter river (y 0.3-1.0), drain, pastel houses, end-of-street pond, rainbow, lights."""
import math
import random
import sys
import os
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from common import *
import environment as env
import bstory as S

POND = (19.6, 0.55)


def build_world():
    w = bpy.data.worlds.new("RainyDay")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = srgb("#8d99a8")
    bg.inputs["Strength"].default_value = 0.95
    bpy.context.scene.world = w
    return w


def water_material():
    m = bpy.data.materials.new("Water")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb("#7fa6c4")
    b.inputs["Roughness"].default_value = 0.04
    b.inputs["Alpha"].default_value = 0.5
    for k, v in (("Specular IOR Level", 0.9), ("IOR", 1.33)):
        if k in b.inputs:
            b.inputs[k].default_value = v
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 26
    nz.inputs["Detail"].default_value = 4
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.25
    bp.inputs["Distance"].default_value = 0.02
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    mp.inputs["Location"].default_value = (0, 0, 0)
    mp.inputs["Location"].keyframe_insert("default_value", frame=0)
    mp.inputs["Location"].default_value = (-9.0, 0, 0)    # ripples drift with the current (+x)
    mp.inputs["Location"].keyframe_insert("default_value", frame=S.END)
    return m


def build_street():
    random.seed(21)
    asphalt = mat("WetAsphalt", "#3a3d44", 0.14, spec=0.8)
    env._noise_rough(asphalt, 0.05, 0.5, scale=0.7, bump=0.2)
    side = mat("Sidewalk", "#9a9aa0", 0.3, spec=0.6)
    env._noise_rough(side, 0.12, 0.5, scale=1.1, bump=0.15)
    curbm = mat("Curb", "#b5b5ba", 0.35)
    env.plane("Road", 60, 5.0, (6, -3.0, 0), material=asphalt)
    box("Sidewalk", (80, 3.35, 0.15), (6, 2.825, -0.075), side, bevel=0.004, seg=1)
    box("Curb", (80, 0.16, 0.16), (6, 1.07, -0.02), curbm, bevel=0.012, seg=2)
    paint = mat("RoadPaint", "#d8cf9a", 0.4, spec=0.6)
    for i in range(-8, 14):
        box(f"Dash{i}", (1.4, 0.12, 0.004), (i * 3.0, -3.8, 0.002), paint, bevel=0.0)
    # gutter river + puddle + pond
    wm = water_material()
    env.plane("Gutter", 11.2, 0.36, (6.9, 0.62, 0.012), material=wm)
    puddle = env.plane("Puddle", 1.0, 0.62, (-1.2, 0.8, 0.012), material=wm)
    pond = env.plane("Pond", 2.3, 0.95, (POND[0], POND[1] + 0.05, 0.012), material=wm)
    for o in (puddle, pond):
        o.scale = (1, 1, 1)
        for v in o.data.vertices:
            pass
    # drain grate
    dm = mat("DrainDark", "#07090c", 0.6)
    barm = mat("DrainBar", "#5b6068", 0.35, metal=0.7)
    box("DrainHole", (0.7, 0.5, 0.01), (S.DRAIN_X + 0.35, 0.62, 0.002), dm, bevel=0.0, seg=1)
    for i in range(6):
        box(f"Bar{i}", (0.03, 0.5, 0.02), (S.DRAIN_X + 0.08 + i * 0.12, 0.62, 0.016), barm, bevel=0.004, seg=1)
    box("DrainFrame", (0.78, 0.035, 0.02), (S.DRAIN_X + 0.35, 0.37, 0.014), barm, bevel=0.004, seg=1)
    box("DrainFrame2", (0.78, 0.035, 0.02), (S.DRAIN_X + 0.35, 0.87, 0.014), barm, bevel=0.004, seg=1)
    # houses (pastel, daytime windows)
    pastel = ["#e8a59a", "#9cc7e3", "#f1d78a", "#a9d49a", "#cfb0e0", "#f2b98e", "#8fcfc4"]
    glass = mat("WinGlass", "#3b4c5e", 0.05, spec=0.9)
    frame_m = mat("WinFrame", "#f2f0ea", 0.5)
    x = -16.0
    i = 0
    while x < 46.0:
        wd = random.uniform(3.4, 5.0)
        ht = random.uniform(5.5, 8.2)
        wall = mat(f"Wall{i}", pastel[i % len(pastel)], 0.8)
        roof = mat(f"Roof{i}", random.choice(["#8a4a3a", "#4a5a78", "#5a4a3a"]), 0.8)
        box(f"Bldg{i}", (wd, 3.0, ht), (x + wd / 2, 6.0, ht / 2), wall, bevel=0.03, seg=1)
        box(f"Roof{i}", (wd + 0.2, 3.2, 0.35), (x + wd / 2, 6.0, ht + 0.17), roof, bevel=0.03, seg=1)
        for fl in range(int(ht // 1.5)):
            for k in range(int(wd // 1.2)):
                wx = x + 0.6 + k * 1.2
                wz = 2.4 + fl * 1.5
                if wz > ht - 0.6:
                    continue
                env.plane(f"w{i}_{fl}_{k}", 0.34, 0.5, (wx, 4.49, wz), (90, 0, 0), glass)
                box(f"wf{i}_{fl}_{k}", (0.8, 0.03, 1.12), (wx, 4.48, wz), frame_m, bevel=0.01, seg=1)
        door = mat(f"Door{i}", random.choice(["#6b3f2a", "#2a4a6b", "#6b2a3a"]), 0.5)
        box(f"Door{i}", (0.95, 0.08, 1.9), (x + wd * 0.5, 4.47, 0.95), door, bevel=0.02, seg=1)
        x += wd + 0.12
        i += 1
    # lamp post and bushes / trees by the pond (end of the street)
    pole = mat("LampPole", "#2b2e33", 0.4, metal=0.8)
    cylinder("LampPole", 0.05, 3.6, (3.4, 3.6, 1.8), (0, 0, 0), pole, 16)
    box("LampArm", (0.7, 0.05, 0.05), (3.7, 3.6, 3.6), pole, bevel=0.01)
    sphere("LampBulb", 0.09, (3.98, 3.6, 3.5), (1.2, 1, 0.5), mat("LampBulb", "#fff0d0", 0.2, emit="#fff0d0", emit_strength=3.0), 16)
    leaf = mat("Foliage", "#4f9a43", 0.7)
    leaf2 = mat("Foliage2", "#6bb352", 0.7)
    trunk = mat("Trunk", "#6a4a2a", 0.8)
    for tx in (14.5, 23.5, 27.5):
        cylinder(f"Trunk{tx}", 0.12, 1.8, (tx, 3.3, 0.9), (0, 0, 0), trunk, 12)
        sphere(f"Crown{tx}", 0.95, (tx, 3.3, 2.3), (1, 1, 1.1), leaf, 16)
        sphere(f"CrownB{tx}", 0.65, (tx + 0.5, 3.1, 2.9), (1, 1, 1), leaf2, 16)
    for bx in (11.2, 16.6, 21.8):
        sphere(f"Bush{bx}", 0.5, (bx, 3.9, 0.35), (1.3, 0.9, 0.8), leaf2, 14)
    can = mat("TrashCan", "#3a5a4a", 0.35, metal=0.5)
    cylinder("TrashCan", 0.22, 0.78, (-3.8, 4.0, 0.39), (0, 0, 0), can, 24)
    for j in range(14):
        o = sphere(f"Leaf{j}", 0.04, (random.uniform(-4, 18), random.uniform(1.25, 3.8), 0.012), (1, 0.6, 0.12), mat("LeafLitter", "#8a6a2c", 0.7), 8)
        o.rotation_euler[2] = random.uniform(0, 6)


def build_lights():
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 1.2
    sun.angle = math.radians(9)
    sun.color = (0.8, 0.88, 1.0)
    so = bpy.data.objects.new("Sun", sun)
    link(so)
    so.location = (0, 0, 10)
    so.rotation_euler = (math.radians(48), math.radians(8), math.radians(-35))
    # soft fill from the road side
    f = bpy.data.lights.new("RoadFill", "AREA")
    f.energy = 120
    f.color = (0.7, 0.8, 1.0)
    f.size = 8
    fo = bpy.data.objects.new("RoadFill", f)
    link(fo)
    fo.location = (4, -6, 5)
    fo.rotation_euler = (math.radians(60), 0, 0)
    return so, sun


def animate_weather(scene, world, sun_obj, sun):
    bg = world.node_tree.nodes["Background"]
    # f640-700: clouds part -> blue sky, warm sun
    for fr, col, st, en, scol in ((0, "#8d99a8", 0.95, 1.2, (0.8, 0.88, 1.0)), (640, "#8d99a8", 0.95, 1.2, (0.8, 0.88, 1.0)),
                                  (700, "#6fa6e6", 1.35, 5.0, (1.0, 0.92, 0.75))):
        bg.inputs["Color"].default_value = srgb(col)
        bg.inputs["Strength"].default_value = st
        bg.inputs["Color"].keyframe_insert("default_value", frame=fr)
        bg.inputs["Strength"].keyframe_insert("default_value", frame=fr)
        sun.energy = en
        sun.color = scol
        sun.keyframe_insert("energy", frame=fr)
        sun.keyframe_insert("color", frame=fr)


def build_rainbow():
    cols = ["#ff3b3b", "#ff9a2e", "#ffe14a", "#5fdc5f", "#3aa8ff", "#5a4cff", "#b04cff"]
    objs = []
    for i, c in enumerate(cols):
        cu = bpy.data.curves.new(f"RB{i}", "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = 0.34
        cu.bevel_resolution = 3
        sp = cu.splines.new("POLY")
        n = 48
        sp.points.add(n - 1)
        R = 24.0 - i * 0.68
        for k in range(n):
            a = math.pi * k / (n - 1)
            sp.points[k].co = (19 + R * math.cos(a), 40, R * math.sin(a) - 3, 1)
        o = bpy.data.objects.new(f"RB{i}", cu)
        link(o)
        m = bpy.data.materials.new(f"RBm{i}")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = srgb(c)
        b.inputs["Emission Color"].default_value = srgb(c)
        b.inputs["Emission Strength"].default_value = 0.0
        b.inputs["Alpha"].default_value = 0.7
        b.inputs["Emission Strength"].keyframe_insert("default_value", frame=0)
        b.inputs["Emission Strength"].keyframe_insert("default_value", frame=690)
        b.inputs["Emission Strength"].default_value = 1.6
        b.inputs["Emission Strength"].keyframe_insert("default_value", frame=730)
        cu.materials.append(m)
        o.visible_shadow = False
        objs.append(o)
    return objs


def build_rain_follow(cam, scene):
    follow = bpy.data.objects.new("RainFollow", None)
    link(follow)
    c = follow.constraints.new("COPY_LOCATION")
    c.target = cam
    c.use_z = False
    far = env.build_rain("RainWorld", 4200, (15, 15, 7), (0, 2.0, 0), seed=3, streak=0.55, parent=follow)
    near = env.build_rain("RainCore", 1500, (5, 5, 4.5), (0, 0.8, 0), seed=9, fall_speed=10.5, streak=0.5, parent=follow)
    # the shower tapers off as the sun comes out
    for ob, fr in ((far, 668), (near, 652)):
        ob.hide_render = False
        ob.keyframe_insert("hide_render", frame=fr - 1)
        ob.hide_render = True
        ob.keyframe_insert("hide_render", frame=fr)
        ob.hide_viewport = False
        for fc in _fcs(ob):
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"
    return far, near


def _fcs(ob):
    ad = ob.animation_data
    act = ad.action if ad else None
    out = []
    if not act:
        return out
    try:
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    out += list(cb.fcurves)
    except AttributeError:
        out = list(act.fcurves)
    return out
