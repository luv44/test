"""Procedural puppy: soft rounded toy-style body, big head, floppy ears, tail. Animated through a small empty hierarchy."""
import math
import random
import bpy
from common import *

FUR, FUR_LT, FUR_DK, NOSE = "#c98a4b", "#f1d6a8", "#7d4e28", "#17110f"


def build_puppy():
    fur = mat("PuppyFur", FUR, 0.62, spec=0.3)
    nt = fur.node_tree  # subtle fur-like bump
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 260
    noise.inputs["Detail"].default_value = 3
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    fur_lt = mat("PuppyFurLight", FUR_LT, 0.65)
    fur_dk = mat("PuppyEar", FUR_DK, 0.62)
    nose = mat("PuppyNose", NOSE, 0.18, coat=0.8)
    eye = mat("PuppyEye", "#0a0807", 0.05, coat=1.0)
    shine = mat("PuppyEyeShine", "#ffffff", 0.2, emit="#ffffff", emit_strength=6.0)

    def empty(name, parent=None, loc=(0, 0, 0)):
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = "PLAIN_AXES"
        e.empty_display_size = 0.05
        link(e)
        e.parent = parent
        e.location = loc
        return e

    root = empty("PuppyRoot")
    body = empty("PuppyBody", root, (0, 0.02, 0.0))
    head = empty("PuppyHead", body, (0, -0.10, 0.21))
    tail = empty("PuppyTail", body, (0, 0.15, 0.09))
    earL = empty("PuppyEarL", head, (0.075, 0.02, 0.06))
    earR = empty("PuppyEarR", head, (-0.075, 0.02, 0.06))

    def put(o, parent):
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
        return o

    # body + haunches + chest
    put(sphere("Torso", 0.12, (0, 0.02, 0.125), (0.92, 1.15, 0.95), fur, 32), body)
    for s in (-1, 1):
        put(sphere("Haunch", 0.07, (s * 0.085, 0.07, 0.075), (0.9, 1.1, 1.0), fur, 24), body)
        put(sphere("HindPaw", 0.035, (s * 0.075, -0.0, 0.032), (0.9, 1.4, 0.7), fur_lt, 16), body)
        put(cylinder("ForeLeg", 0.03, 0.14, (s * 0.05, -0.085, 0.075), material=fur, seg=16), body)
        put(sphere("ForePaw", 0.034, (s * 0.05, -0.105, 0.03), (0.95, 1.35, 0.7), fur_lt, 16), body)
    put(sphere("Chest", 0.075, (0, -0.075, 0.13), (0.95, 0.6, 1.0), fur_lt, 24), body)
    # head
    put(sphere("Skull", 0.105, (0, -0.10, 0.215), (1.0, 0.98, 0.95), fur, 32), head)
    snout = put(sphere("Snout", 0.052, (0, -0.205, 0.195), (0.95, 1.15, 0.78), fur_lt, 24), head)
    put(sphere("Nose", 0.019, (0, -0.253, 0.21), (1.15, 0.8, 0.8), nose, 16), head)
    for s in (-1, 1):
        put(sphere("Eye", 0.021, (s * 0.043, -0.187, 0.245), (1, 0.8, 1), eye, 20), head)
        put(sphere("EyeShine", 0.0075, (s * 0.048, -0.2, 0.255), (1, 1, 1), shine, 8), head)
        put(sphere("Brow", 0.014, (s * 0.043, -0.185, 0.275), (1.4, 0.6, 0.6), fur_dk, 8), head)
    for ear, s in ((earL, 1), (earR, -1)):
        o = put(sphere("Ear", 0.055, (s * 0.075, -0.075, 0.245), (0.28, 0.6, 1.15), fur_dk, 20), ear)
        o.rotation_euler = (0, math.radians(-s * 20), 0)
    # tail
    t = put(cylinder("Tail", 0.017, 0.12, (0, 0.2, 0.12), (-50, 0, 0), fur, 12), tail)
    # wet towel the puppy sits on, small collar
    put(cylinder("Collar", 0.058, 0.02, (0, -0.095, 0.145), (0, 0, 0), mat("Collar", "#c0392b", 0.4), 24), head)
    root.rotation_euler = (0, 0, math.radians(-75))
    return dict(root=root, body=body, head=head, tail=tail, earL=earL, earR=earR)


def animate_puppy(P, f_look_up=262, f_pick=440, f_end=600):
    """Shivering sit + whimper + look up + tail flick; keyframes are in empties' local space."""
    random.seed(7)
    body, head, tail, eL, eR = P["body"], P["head"], P["tail"], P["earL"], P["earR"]
    for f in range(0, f_end + 1, 2):
        shiver = 1.0 if f < 440 else 0.35
        j = lambda a: random.uniform(-a, a) * shiver
        body.rotation_euler = (math.radians(j(0.8)), math.radians(j(0.6)), math.radians(j(1.0)))
        body.location = (j(0.0015), 0.02 + j(0.0015), 0.0 + abs(j(0.0015)))
        body.keyframe_insert("rotation_euler", frame=f)
        body.keyframe_insert("location", frame=f)
    # head: down and sad, then lifts to look at Milo (towards -X, i.e. local forward after root yaw) at f_look_up
    def hk(f, rx, rz=0, loc=(0, -0.10, 0.21)):
        head.rotation_euler = (math.radians(rx), 0, math.radians(rz))
        head.location = loc
        head.keyframe_insert("rotation_euler", frame=f)
        head.keyframe_insert("location", frame=f)
    hk(0, 18)
    hk(150, 16, 6)
    hk(235, 20, -8)
    hk(f_look_up, -14, 0)        # looks up
    hk(f_look_up + 25, -18, 3)
    hk(330, -10, -5)
    hk(f_pick - 20, -22, 0)
    hk(f_pick + 30, -8, 4)
    hk(f_end, -12, 6)
    # ears: droop, twitch when it hears footsteps
    for e, s in ((eL, 1), (eR, -1)):
        for f, a in ((0, 12), (150, 14), (170, -6), (190, 14), (f_look_up, -16), (f_look_up + 30, 6), (f_end, 8)):
            e.rotation_euler = (0, math.radians(s * -a), 0)
            e.keyframe_insert("rotation_euler", frame=f)
    # tail: weak, then a hopeful wag once picked up
    for f in range(0, f_end + 1, 3):
        amp = 3 if f < f_pick else 24 * min(1, (f - f_pick) / 50)
        tail.rotation_euler = (0, 0, math.radians(amp * math.sin(f * 0.55)))
        tail.keyframe_insert("rotation_euler", frame=f)
