"""Build the whole 'Puppy in the Rain' scene, save the editable .blend, optionally render frames.
Run:  blender -b -P build_scene.py -- --out ../out --res 1080x1920 --samples 24 [--frames 0-599] [--test-stills 150,200,...]
or:   python build_scene.py (with the `bpy` pip module) with the same arguments."""
import argparse
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
from common import *
import acting
import character
import puppy as puppy_mod
import environment as env
import cameras
import story as S


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "..", "out"))
    ap.add_argument("--faces", default=os.path.join(HERE, "..", "faces", "out"))
    ap.add_argument("--res", default="1080x1920")
    ap.add_argument("--samples", type=int, default=4)
    ap.add_argument("--frames", default="")
    ap.add_argument("--stills", default="")
    ap.add_argument("--blend", default="puppy_in_the_rain.blend")
    ap.add_argument("--no-rain", action="store_true")
    return ap.parse_args(argv)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def configure_render(scene, W, H, samples):
    scene.render.engine = "CYCLES"
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.resolution_percentage = 100
    scene.render.fps = S.FPS
    scene.frame_start, scene.frame_end = 0, S.END - 0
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
        scene.view_settings.view_transform = "Filmic" if "Filmic" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 15


def ik_and_keys(rig, pup):
    """Key the rig from the story generator, solving hands onto the puppy during the scoop."""
    scene = bpy.context.scene
    kf = S.key_frames()
    prev = {"R": (-8.0, 4.0, -20.0), "L": (-8.0, -4.0, -20.0)}
    log = []
    for f in kf:
        bones, world = S.pose_at(f)
        rig.location = world["pos"]
        rig.rotation_euler = (0, 0, math.radians(world["yaw"]))
        if S.IK_START <= f <= S.IK_END:
            for pb in rig.pose.bones:
                d = bones.get(pb.name, {})
                acting.pose_bone_apply(pb, d.get("rot", (0, 0, 0)), d.get("loc", (0, 0, 0)))
            bpy.context.view_layer.update()
            tg, _ = S.hold_targets(f)
            # fade in from the free-hanging hand position so there is no pop
            for side, tw in (("R", tg[0]), ("L", tg[1])):
                free = acting.hand_world(rig, side)
                a = S.sm(S.IK_START, S.IK_START + 20, f)
                tgt = tuple(free[i] * (1 - a) + tw[i] * a for i in range(3))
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


def key_puppy(pup):
    root = pup["root"]
    px, py = S.PUPPY
    for f in S.key_frames():
        _, tgt = S.hold_targets(f)
        if tgt:
            root.location = (tgt[0], tgt[1], tgt[2])
            root.rotation_euler = (0, 0, math.radians(tgt[3]))
        else:
            root.location = (px, py, 0.025)
            root.rotation_euler = (0, 0, math.radians(-75))
        root.keyframe_insert("location", frame=f)
        root.keyframe_insert("rotation_euler", frame=f)


def main():
    a = args()
    W, H = [int(x) for x in a.res.split("x")]
    clear()
    scene = bpy.context.scene
    configure_render(scene, W, H, a.samples)
    env.build_world()
    env.build_street()
    env.build_lights()
    rig, parts = character.build_milo(a.faces, S.expression_timeline())
    pup = puppy_mod.build_puppy()
    puppy_mod.animate_puppy(pup, f_look_up=262, f_pick=452, f_end=S.END)
    # eye/face keys are baked in the material; now body
    log = ik_and_keys(rig, pup)
    key_puppy(pup)
    cam, aim, focus = cameras.build_cameras(scene, W, H)
    if not a.no_rain:
        env.build_rain("RainWorld", 3600, (14, 9, 7), (0.2, 1.6, 0), seed=3, streak=0.55)
        env.build_rain("RainCore", 1500, (4.5, 4.5, 4.5), (1.0, 1.6, 0), seed=9, fall_speed=10.5, streak=0.5)
    dbg = os.environ.get("DBG_CAM")
    if dbg:  # debugging aid: fixed camera "x,y,z,tx,ty,tz,lens"
        v = [float(t) for t in dbg.split(",")]
        cd = bpy.data.cameras.new("Dbg")
        cd.sensor_fit, cd.sensor_width, cd.lens = "HORIZONTAL", 24.0, v[6]
        co = bpy.data.objects.new("Dbg", cd)
        link(co)
        co.location = v[:3]
        d = Vector(v[3:6]) - Vector(v[:3])
        co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        scene.camera = co
    os.makedirs(a.out, exist_ok=True)
    json.dump({"ik_log": log[:6] + log[-6:], "max_err": max([e for *_, e in log] or [0]), "all": log}, open(os.path.join(a.out, "ik_report.json"), "w"))
    blend = os.path.abspath(os.path.join(a.out, a.blend))
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    print("SAVED", blend, "max IK err", max([e for *_, e in log] or [0]))
    if a.stills:
        for f in [int(x) for x in a.stills.split(",")]:
            scene.frame_set(f)
            scene.render.filepath = os.path.join(a.out, f"still_{f:04d}.png")
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print("STILL", f, round(time.time() - t, 1), "s")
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
