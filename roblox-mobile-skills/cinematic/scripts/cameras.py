"""Seven-shot camera plan: one camera, per-shot keyed move + lens + f-stop, a focus empty (rack focus), hand-held noise, cuts via constant keys."""
import math
import bpy
from mathutils import Vector
from common import *
import story as S

SHOTS = [  # name, first, last
    ("S1 wide establishing", 0, 89), ("S2 tracking medium", 90, 179), ("S3 close-up discovery", 180, 239),
    ("S4 puppy close-up", 240, 299), ("S5 low orbit kneel", 300, 419), ("S6 hands scoop", 420, 499), ("S7 tender push-in", 500, 600),
]


def V(*a):
    return Vector(a)


def shot_keys():
    """Return {shot_index: [(frame, cam_pos, aim_pos, focus_pos, lens_mm, fstop)]}"""
    K = {}
    mx = lambda f: S.milo(f)
    # S1: low wide from the road, slow push-in; Milo enters from the left
    K[0] = [(0, V(-1.0, -1.6, 0.62), V(-1.4, 2.0, 0.95), V(-2.3, 2.4, 1.0), 26, 4.0),
            (89, V(-0.5, -1.2, 0.65), V(-0.4, 2.0, 0.95), V(-1.0, 2.4, 1.0), 30, 4.0)]
    # S2: tracking medium from the street side, follows Milo
    k2 = []
    for f in range(90, 180, 15):
        x = mx(f)[0]
        k2.append((f, V(x + 0.55, -0.35, 1.05), V(x + 0.1, 2.4, 1.0), V(x, 2.4, 1.1), 50, 2.8))
    x = mx(179)[0]
    k2.append((179, V(x + 0.7, -0.3, 1.1), V(x + 0.12, 2.4, 1.05), V(x, 2.4, 1.1), 50, 2.8))
    K[1] = k2
    # S3: close-up of the face as he notices the puppy (3/4 from his front-left)
    x, y = mx(180)[0], mx(180)[1]
    K[2] = [(180, V(x + 1.0, y - 1.45, 1.42), V(x + 0.0, y, 1.36), V(x, y, 1.36), 85, 1.8),
            (239, V(x + 0.85, y - 1.25, 1.40), V(x + 0.0, y, 1.34), V(x, y, 1.35), 85, 1.8)]
    # S4: puppy close-up from its front (it looks toward Milo's approach), rack focus from the foreground rain/box edge to its eyes
    px, py = S.PUPPY
    K[3] = [(240, V(px - 0.95, py - 0.35, 0.3), V(px - 0.02, py, 0.17), V(px - 0.55, py - 0.2, 0.2), 85, 1.6),
            (262, V(px - 0.88, py - 0.31, 0.28), V(px - 0.02, py, 0.18), V(px - 0.12, py - 0.02, 0.19), 85, 1.6),
            (299, V(px - 0.76, py - 0.24, 0.26), V(px - 0.02, py, 0.18), V(px - 0.12, py - 0.02, 0.19), 85, 1.6)]
    # S5: low side orbit around Milo as he steps in and kneels
    k5 = []
    for f, cx, cy, cz in ((300, 3.0, 0.6, 0.45), (360, 2.5, 0.35, 0.42), (419, 2.1, 0.4, 0.4)):
        x, y = mx(f)[0], mx(f)[1]
        k5.append((f, V(cx, cy, cz), V(x + 0.05, y, 0.8 if f < 380 else 0.62), V(x, y, 1.0 if f < 380 else 0.75), 40, 2.4))
    K[4] = k5
    # S6: hands scoop the puppy, camera rises with the lift
    k6 = []
    for f, cz, cx in ((420, 0.42, 2.1), (460, 0.5, 2.05), (499, 0.85, 2.0)):
        _, tgt = S.hold_targets(f)
        tp = tgt if tgt else (px, py, 0.1, 0)
        k6.append((f, V(cx, 0.35, cz), V(tp[0] - 0.02, tp[1] + 0.25, tp[2] + 0.3), V(tp[0], tp[1], tp[2] + 0.12), 50, 2.0))
    K[5] = k6
    # S7: slow push-in on the tender smile; puppy in his arms in the lower frame
    k7 = []
    for f, dist, lens in ((500, 1.95, 50), (560, 1.6, 52), (600, 1.4, 55)):
        x, y, yaw, _ = mx(f)
        fx, fy = S.facing(yaw)
        rx, ry = S.right_vec(yaw)
        cam = V(x + fx * dist - rx * 0.28, y + fy * dist - ry * 0.28, 1.28)
        k7.append((f, cam, V(x + fx * 0.1, y + fy * 0.1, 1.06), V(x + fx * 0.02, y + fy * 0.02, 1.33), lens, 1.8))
    K[6] = k7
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
