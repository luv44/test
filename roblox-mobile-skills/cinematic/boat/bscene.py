"""Build 'Milo and the Paper Boat' (Blender, Cycles CPU), save the editable .blend, optionally render stills / frames.
python bscene.py --out ../boat_out --res 720x1280 --samples 4 [--stills 60,200] [--frames 0-879]   (needs the `bpy` pip module or `blender -b -P`)"""
import argparse, json, math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "scripts"))
import bpy
from mathutils import Vector
from common import *
import acting
import character
import bstory as S
import benv
import bcams


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "..", "boat_out"))
    ap.add_argument("--faces", default=os.path.join(HERE, "..", "faces", "out"))
    ap.add_argument("--res", default="720x1280")
    ap.add_argument("--samples", type=int, default=4)
    ap.add_argument("--frames", default="")
    ap.add_argument("--stills", default="")
    ap.add_argument("--blend", default="milo_paper_boat.blend")
    ap.add_argument("--no-rain", action="store_true")
    return ap.parse_args(argv)


def configure_render(scene, W, H, samples):
    scene.render.engine = "CYCLES"
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.resolution_percentage = 100
    scene.render.fps = S.FPS
    scene.frame_start, scene.frame_end = 0, S.END
    cy = scene.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = False
    cy.use_denoising = True
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
        cy.denoising_quality = "FAST"
    except Exception:
        pass
    cy.max_bounces = 5
    cy.diffuse_bounces = 2
    cy.glossy_bounces = 3
    cy.transmission_bounces = 2
    cy.transparent_max_bounces = 6
    cy.sample_clamp_indirect = 8.0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    scene.render.use_motion_blur = False
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 15


def ik_and_keys(rig):
    scene = bpy.context.scene
    prev = {"R": (-8.0, 4.0, -20.0), "L": (-8.0, -4.0, -20.0)}
    log = []
    for f in S.key_frames():
        bones, world = S.pose_at(f)
        rig.location = world["pos"]
        rig.rotation_euler = (0, 0, math.radians(world["yaw"]))
        ht = S.hand_targets(f)
        if ht:
            tr, tl, wgt = ht
            for pb in rig.pose.bones:
                d = bones.get(pb.name, {})
                acting.pose_bone_apply(pb, d.get("rot", (0, 0, 0)), d.get("loc", (0, 0, 0)))
            bpy.context.view_layer.update()
            for side, tw in (("R", tr), ("L", tl)):
                if tw is None:
                    continue
                free = acting.hand_world(rig, side)
                tgt = tuple(free[i] * (1 - wgt) + tw[i] * wgt for i in range(3))
                sol, err = acting.solve_arm(rig, side, tgt, start=prev[side], iters=80)
                prev[side] = tuple(sol)
                bones[f"FK_UpperArm.{side}"] = {"rot": [sol[0], sol[1], 0]}
                bones[f"FK_LowerArm.{side}"] = {"rot": [sol[2], 0, 0]}
                log.append((f, side, round(err, 4)))
        acting.key_pose(rig, f, bones)
        rig.location = world["pos"]
        rig.keyframe_insert("location", frame=f)
        rig.rotation_euler = (0, 0, math.radians(world["yaw"]))
        rig.keyframe_insert("rotation_euler", frame=f)
    acting.finish(rig)
    return log


def build_boat():
    paper = mat("PaperYellow", "#ffd23a", 0.65, spec=0.3)
    root = bpy.data.objects.new("PaperBoat", None)
    link(root)
    hl, hb, ht, tl, tb = 0.075, 0.035, 0.115, 0.0, 0.055
    v = [(-hl, -hb, 0), (hl, -hb, 0), (hl, hb, 0), (-hl, hb, 0), (-ht, -tb, 0.075), (ht, -tb, 0.075), (ht, tb, 0.075), (-ht, tb, 0.075)]
    f = [(0, 1, 2, 3), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    hull = new_mesh_obj("BoatHull", v, f)
    sv = [(-0.095, 0, 0.074), (0.095, 0, 0.074), (0.0, 0, 0.215)]
    sail = new_mesh_obj("BoatSail", sv, [(0, 1, 2)])
    for o in (hull, sail):
        o.data.materials.append(paper)
        o.parent = root
        sd = o.modifiers.new("Thick", "SOLIDIFY")
        sd.thickness = 0.004
        for p in o.data.polygons:
            p.use_smooth = False
    return root


def key_boat(root):
    hold0, hold1 = 48, 150
    for f in S.key_frames():
        bx, by = S.boat_xy(f)
        if f < hold1:
            pos = S.boat_hold_pos(f)
            yaw = 25 * math.sin(f * 0.25) * (1 - S.sm(110, 125, f))
            sc = S.sm(hold0, hold0 + 8, f)
            rx = ry = 0.0
        else:
            bob = 0.005 * math.sin(f * 0.37)
            dip = 0.02 * S.sm(476, 480, f) * (1 - S.sm(480, 492, f))
            pos = (bx, by, 0.028 + bob - dip + 0.11 * (1 - S.sm(150, 160, f)))
            yaw = 6 * math.sin(f * 0.11) + (0 if f > 300 else 0)
            sc = 1.0
            rx, ry = 0.05 * math.sin(f * 0.31), 0.04 * math.sin(f * 0.27 + 1)
        root.location = pos
        root.rotation_euler = (rx, ry, math.radians(yaw))
        root.scale = (sc, sc, sc)
        for p in ("location", "rotation_euler", "scale"):
            root.keyframe_insert(p, frame=f)


def build_frog():
    skin = mat("FrogSkin", "#4fc23a", 0.35, spec=0.6)
    belly = mat("FrogBelly", "#e4efb0", 0.5)
    white = mat("EyeWhite", "#ffffff", 0.2)
    black = mat("EyeBlack", "#050505", 0.2)
    root = bpy.data.objects.new("Frog", None)
    link(root)
    parts = [sphere("FrogBody", 0.075, (0, 0, 0.07), (1.15, 0.95, 0.8), skin, 20),
             sphere("FrogBelly", 0.06, (0.015, 0, 0.045), (1.1, 0.9, 0.6), belly, 16),
             sphere("FrogHead", 0.052, (0.08, 0, 0.09), (1.0, 1.15, 0.85), skin, 18)]
    for s in (1, -1):
        parts.append(sphere(f"FrogEyeW{s}", 0.026, (0.1, s * 0.035, 0.128), (1, 1, 1), white, 14))
        parts.append(sphere(f"FrogEyeB{s}", 0.014, (0.118, s * 0.037, 0.13), (1, 1, 1), black, 10))
        parts.append(sphere(f"FrogLegB{s}", 0.04, (-0.05, s * 0.07, 0.035), (1.5, 0.7, 0.7), skin, 12))
        parts.append(sphere(f"FrogLegF{s}", 0.022, (0.06, s * 0.055, 0.02), (1.3, 0.7, 0.7), skin, 10))
    smile = box("FrogMouth", (0.012, 0.075, 0.004), (0.128, 0, 0.083), black, bevel=0.0, seg=1)
    parts.append(smile)
    for o in parts:
        o.parent = root
    return root


def key_frog(root):
    for f in S.key_frames():
        x, y, z, rz, sx, sy, sz, vis = S.frog_state(f)
        root.location = (x, y, z)
        root.rotation_euler = (0, 0, math.radians(rz))
        k = 1.0 if vis else 0.0
        root.scale = (sx * k + 1e-4, sy * k + 1e-4, sz * k + 1e-4)
        for p in ("location", "rotation_euler", "scale"):
            root.keyframe_insert(p, frame=f)
    for fc in benv._fcs(root):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR" if S.JUMP[0] - 4 <= kp.co[0] <= S.JUMP[1] + 4 else "BEZIER"


def main():
    a = args()
    W, H = [int(x) for x in a.res.split("x")]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_render(scene, W, H, a.samples)
    world = benv.build_world()
    benv.build_street()
    sun_obj, sun = benv.build_lights()
    benv.animate_weather(scene, world, sun_obj, sun)
    rig, parts = character.build_milo(a.faces, S.expression_timeline())
    log = ik_and_keys(rig)
    key_boat(build_boat())
    key_frog(build_frog())
    benv.build_rainbow()
    cam, aim, focus = bcams.build_cameras(scene, W, H)
    if not a.no_rain:
        benv.build_rain_follow(cam, scene)
    os.makedirs(a.out, exist_ok=True)
    json.dump({"max_err": max([e for *_, e in log] or [0]), "log": log}, open(os.path.join(a.out, "ik_report.json"), "w"))
    blend = os.path.abspath(os.path.join(a.out, a.blend))
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    print("SAVED", blend, "max IK err", max([e for *_, e in log] or [0]), flush=True)
    if a.stills:
        for f in [int(x) for x in a.stills.split(",")]:
            scene.frame_set(f)
            scene.render.filepath = os.path.join(a.out, f"still_{f:04d}.png")
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print("STILL", f, round(time.time() - t, 1), "s", flush=True)
    if a.frames:
        f0, f1 = [int(x) for x in a.frames.split("-")]
        d = os.path.join(a.out, "frames")
        os.makedirs(d, exist_ok=True)
        for f in range(f0, f1 + 1):
            p = os.path.join(d, f"f_{f:04d}.png")
            if os.path.exists(p):
                continue
            scene.frame_set(f)
            scene.render.filepath = p
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print("FRAME", f, round(time.time() - t, 1), flush=True)


main()
