"""FK acting layer.  Reads keyframe specs in the ORIGINAL roblox-animation schema
   {"fps":30,"keyframes":[{"t":sec,"ease":"in|out|inout|linear","bones":{"HEAD":{"rot":[x,y,z],"loc":[x,y,z]}}}]}
and plays them on the procedural rig.  Extensions used here (ignored by the original tools): per-keyframe "world": {"pos":[x,y,z],"yaw":deg}
which moves/turns the whole armature.  Angles are degrees about ARMATURE axes (X = character left/right, Y = front/back, Z = up),
relative to the parent bone, exactly like a Roblox Motor6D; loc is metres in armature axes.
Sign cheatsheet (character faces -Y, right side is -X): arm/thigh swing forward rx<0; torso/head lean forward rx>0; knee flex (shin back) rx>0;
elbow flex rx<0; turn left rz>0; right arm out ry>0, left arm out ry<0."""
import json
import math
import bpy
from mathutils import Euler, Matrix, Vector, Quaternion

FPS = 30
INTERP = {"in": "BEZIER", "out": "BEZIER", "inout": "BEZIER", "linear": "LINEAR", "const": "CONSTANT"}


def rest_rot(pb):
    return pb.bone.matrix_local.to_3x3()


def pose_bone_apply(pb, rot=None, loc=None):
    R = rest_rot(pb)
    if rot is not None:
        Rd = Euler([math.radians(a) for a in rot], "XYZ").to_matrix()
        pb.rotation_quaternion = (R.inverted() @ Rd @ R).to_quaternion()
    if loc is not None:
        pb.location = R.inverted() @ Vector(loc)


def key_pose(rig, frame, bones, ease="inout"):
    """bones: {name: {"rot":[..], "loc":[..]}} - bones not named keep their previous key (we key all bones every time for stability)."""
    for name, pb in rig.pose.bones.items():
        d = bones.get(name, {})
        pose_bone_apply(pb, d.get("rot", (0, 0, 0)), d.get("loc", (0, 0, 0)))
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)


def set_interpolation(rig):
    act = rig.animation_data.action if rig.animation_data else None
    if not act:
        return
    fcs = []
    try:  # Blender 4.4+/5.x layered actions
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fcs += list(cb.fcurves)
    except AttributeError:
        fcs = list(act.fcurves)
    for fc in fcs:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"


def load_spec(path):
    return json.load(open(path))


def play_spec(rig, spec, frame0=0, fps=FPS):
    """Key every keyframe of an original-schema spec onto the rig (cumulative: a bone a keyframe omits is returned to rest, like the original tools)."""
    state = {}
    for k in spec["keyframes"]:
        f = frame0 + round(k["t"] * fps)
        bones = k.get("bones", {})
        key_pose(rig, f, bones, k.get("ease", "inout"))
        w = k.get("world")
        if w:
            rig.location = w["pos"]
            rig.keyframe_insert("location", frame=f)
            rig.rotation_euler = (0, 0, math.radians(w.get("yaw", 90)))
            rig.keyframe_insert("rotation_euler", frame=f)
    return rig


def finish(rig):
    set_interpolation(rig)


# ------------------------------------------------------------------ analytic 2-bone IK (used to put hands on the puppy)
def hand_world(rig, side):
    pb = rig.pose.bones[f"FK_Hand.{side}"]
    return rig.matrix_world @ (pb.head * 0.5 + pb.tail * 0.5)


def solve_arm(rig, side, target_world, start=(-30, 0, -30), iters=60):
    """Find (upper rx, upper ry, elbow rx) that puts the hand centre on target_world, others unchanged. Simple damped coordinate search
    (no scipy needed). Returns degrees."""
    up, lo = rig.pose.bones[f"FK_UpperArm.{side}"], rig.pose.bones[f"FK_LowerArm.{side}"]
    cur = list(start)
    step = 20.0

    def err(c):
        pose_bone_apply(up, (c[0], c[1], 0))
        pose_bone_apply(lo, (c[2], 0, 0))
        bpy.context.view_layer.update()
        pen = 0.01 * max(0.0, c[2] - 3) + 0.01 * max(0.0, -150 - c[2]) + 0.004 * max(0.0, abs(c[1]) - 70)
        return (hand_world(rig, side) - Vector(target_world)).length + pen

    best = err(cur)
    for _ in range(iters):
        improved = False
        for i in range(3):
            for d in (step, -step):
                t = list(cur)
                t[i] += d
                e = err(t)
                if e < best - 1e-5:
                    best, cur, improved = e, t, True
        if not improved:
            step *= 0.5
            if step < 0.05:
                break
    err(cur)
    return cur, best
