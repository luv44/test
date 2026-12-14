"""Camera plan for 'Milo and the Paper Boat': one camera, keyed moves/lens/f-stop per shot, constant-key cuts, DOF focus empty, hand-held noise."""
import math
import bpy
from mathutils import Vector
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from common import *
import bstory as S


def V(*a):
    return Vector(a)


def shot_keys():
    K = {}
    mx = S.milo
    bx = lambda f: S.boat_xy(f)
    # S1 wide establishing, Milo walks in
    K[0] = [(0, V(-0.2, -3.3, 0.85), V(-2.6, 2.0, 1.0), V(-3.4, 1.6, 1.0), 26, 4.0), (56, V(0.2, -3.0, 0.9), V(-1.6, 1.8, 1.0), V(-1.2, 1.62, 1.1), 28, 4.0)]
    # S2 he makes the paper boat: medium on face + hands from the front
    K[1] = [(57, V(-0.45, -0.25, 1.22), V(-1.2, 1.35, 1.1), V(-1.2, 1.38, 1.05), 50, 2.2), (124, V(-0.62, -0.1, 1.22), V(-1.2, 1.3, 1.05), V(-1.2, 1.36, 1.0), 55, 2.2)]
    # S3 kneel, lowering the boat into the puddle: low side view
    K[2] = [(125, V(0.55, 0.2, 0.55), V(-1.25, 1.2, 0.5), V(-1.2, 1.1, 0.5), 38, 2.4), (180, V(0.25, -0.05, 0.28), V(-1.2, 1.0, 0.25), V(-1.2, 0.8, 0.1), 42, 2.0)]
    # S4 wind pushes the boat away; wider along the gutter
    K[3] = [(181, V(-4.2, -1.5, 0.75), V(0.4, 1.1, 0.5), V(0.0, 0.8, 0.2), 30, 3.2), (242, V(-3.4, -1.7, 0.7), V(1.6, 1.0, 0.4), V(1.3, 0.7, 0.1), 32, 3.2)]
    # S5 the chase: tracking from the road side
    k = []
    for f in range(243, 315, 12):
        x = mx(f)[0]
        k.append((f, V(x + 1.8, -2.2, 0.95), V(x + 1.4, 1.0, 0.8), V(x + 0.8, 1.2, 0.9), 34, 3.0))
    k.append((314, V(mx(314)[0] + 1.8, -2.2, 0.95), V(mx(314)[0] + 1.4, 1.0, 0.8), V(mx(314)[0] + 0.8, 1.2, 0.9), 34, 3.0))
    K[4] = k
    # S6 tiny river: low gutter-level cam ahead of the boat, looking back at it with Milo running behind
    k = []
    for f in range(315, 378, 14):
        b = bx(f)[0]
        k.append((f, V(b + 1.45, 0.3, 0.14), V(b - 0.3, 0.7, 0.25), V(b, 0.62, 0.08), 30, 2.0))
    b = bx(377)[0]
    k.append((377, V(b + 1.45, 0.3, 0.14), V(b - 0.3, 0.7, 0.25), V(b, 0.62, 0.08), 30, 2.0))
    K[5] = k
    # S7 boat stuck at the drain
    K[6] = [(378, V(7.35, -0.55, 0.32), V(8.3, 0.65, 0.1), V(8.3, 0.62, 0.08), 48, 2.0), (442, V(7.5, -0.3, 0.3), V(8.35, 0.7, 0.14), V(8.3, 0.62, 0.1), 52, 2.0)]
    # S8 frog jumps on
    K[7] = [(443, V(9.9, -0.9, 0.42), V(9.1, 0.95, 0.3), V(9.5, 1.3, 0.2), 38, 2.2), (499, V(9.6, -0.7, 0.4), V(8.7, 0.85, 0.3), V(8.4, 0.65, 0.2), 40, 2.2)]
    # S9 boat floats again: front-low tracking
    k = []
    for f in range(500, 574, 12):
        b = bx(f)[0]
        k.append((f, V(b + 1.0, -0.45, 0.24), V(b + 0.1, 0.7, 0.2), V(b, 0.62, 0.15), 40, 2.0))
    b = bx(573)[0]
    k.append((573, V(b + 1.0, -0.45, 0.24), V(b + 0.1, 0.7, 0.2), V(b, 0.62, 0.15), 40, 2.0))
    K[8] = k
    # S10 sailing to the end of the street: wide tracking with Milo jogging alongside
    k = []
    for f in range(574, 649, 15):
        x = (mx(f)[0] + bx(f)[0]) / 2
        k.append((f, V(x + 0.2, -3.3, 1.05), V(x, 1.2, 0.75), V(x, 1.3, 0.9), 28, 3.2))
    x = (mx(648)[0] + bx(648)[0]) / 2
    k.append((648, V(x + 0.2, -3.3, 1.05), V(x, 1.2, 0.75), V(x, 1.3, 0.9), 28, 3.2))
    K[9] = k
    # S11 sun comes out: boat + frog close, then crane up to Milo and the rainbow
    K[10] = [(649, V(19.3, -0.55, 0.42), V(19.1, 0.88, 0.28), V(19.0, 0.86, 0.2), 46, 2.0), (690, V(19.5, -0.7, 0.55), V(19.0, 0.95, 0.4), V(19.0, 0.86, 0.2), 40, 2.0),
             (739, V(16.2, -3.4, 1.0), V(18.4, 1.5, 1.7), V(18.2, 1.62, 1.4), 24, 3.5)]
    # S12 Milo waves to the audience
    K[11] = [(740, V(18.2, -1.7, 1.2), V(18.2, 1.6, 1.15), V(18.2, 1.62, 1.4), 46, 2.0), (879, V(18.2, -1.35, 1.25), V(18.2, 1.6, 1.2), V(18.2, 1.62, 1.4), 50, 2.0)]
    return K


def build_cameras(scene, W, H):
    cd = bpy.data.cameras.new("CineCam")
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 24.0
    cd.dof.use_dof = True
    cam = bpy.data.objects.new("CineCam", cd)
    link(cam)
    scene.camera = cam
    aim = bpy.data.objects.new("CamAim", None)
    link(aim)
    focus = bpy.data.objects.new("FocusPoint", None)
    focus.empty_display_type = "SPHERE"
    focus.empty_display_size = 0.05
    link(focus)
    cd.dof.focus_object = focus
    c = cam.constraints.new("TRACK_TO")
    c.target = aim
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"
    K = shot_keys()
    for si, keys in K.items():
        for f, cp, ap, fp, lens, fs in keys:
            cam.location = cp
            cam.keyframe_insert("location", frame=f)
            aim.location = ap
            aim.keyframe_insert("location", frame=f)
            focus.location = fp
            focus.keyframe_insert("location", frame=f)
            cd.lens = lens
            cd.keyframe_insert("lens", frame=f)
            cd.dof.aperture_fstop = fs
            cd.dof.aperture_fstop = fs
            cd.dof.keyframe_insert("aperture_fstop", frame=f)
    # cuts: hold each shot's last key until the next shot's first key (constant), eases inside shots
    def fcurves(idb):
        ad = idb.animation_data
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

    last = {keys[-1][0] for keys in K.values()}
    first = {keys[0][0] for keys in K.values()}
    for ob in (cam, aim, focus, cd, cd.dof):
        for fc in fcurves(ob if ob not in (cd.dof,) else cd):
            if ob is cd.dof and "aperture" not in fc.data_path:
                continue
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"
            for kp in fc.keyframe_points:
                if int(round(kp.co[0])) in last and int(round(kp.co[0])) != S.END:
                    kp.interpolation = "CONSTANT"
    # hand-held feel: low-frequency noise on camera + aim (deterministic)
    for ob, strength, scale in ((cam, 0.012, 38.0), (aim, 0.014, 26.0)):
        for fc in fcurves(ob):
            if fc.data_path == "location":
                m = fc.modifiers.new("NOISE")
                m.scale, m.strength, m.phase = scale, strength, fc.array_index * 7.3 + (3.1 if ob is aim else 0)
                m.depth = 1
    # soft eye-light parented to the camera: key light that always flatters the subject
    ld = bpy.data.lights.new("EyeLight", "AREA")
    ld.energy = 14
    ld.color = (1.0, 0.86, 0.72)
    ld.size = 1.2
    el = bpy.data.objects.new("EyeLight", ld)
    link(el)
    el.parent = cam
    el.location = (0.15, 0.2, 0.0)
    return cam, aim, focus
