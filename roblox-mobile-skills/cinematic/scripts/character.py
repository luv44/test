"""Procedural Roblox-style R15 character ('Milo'): blocky rigid parts, an FK armature that uses the ORIGINAL pack's bone names
(ROOT, TORSO, UpTorso, HEAD, FK_UpperArm.R/L, FK_LowerArm, FK_Hand, FK_UpperLeg, FK_LowerLeg, FK_Foot), and a face material that
cross-fades the decals produced by roblox-cutscene/scripts/faces.py.  Character faces -Y; its right side is -X."""
import os
import bpy
from mathutils import Vector
from common import *

SKIN, COAT, COAT_DK, JEANS, SHOE, SOLE, HAIR = "#e3b08a", "#f0b300", "#b98500", "#2c4a80", "#24242a", "#d9d6cc", "#3b2416"

# name: (parent, head, tail)   right = -X
BONES = {
    "ROOT": (None, (0, 0, 0.65), (0, 0, 0.72)),
    "TORSO": ("ROOT", (0, 0, 0.65), (0, 0, 0.85)),
    "UpTorso": ("TORSO", (0, 0, 0.85), (0, 0, 1.15)),
    "HEAD": ("UpTorso", (0, 0, 1.15), (0, 0, 1.55)),
}
for side, sx in (("R", -1), ("L", 1)):
    BONES[f"FK_UpperArm.{side}"] = ("UpTorso", (sx * 0.30, 0, 1.10), (sx * 0.30, 0, 0.84))
    BONES[f"FK_LowerArm.{side}"] = (f"FK_UpperArm.{side}", (sx * 0.30, 0, 0.84), (sx * 0.30, 0, 0.60))
    BONES[f"FK_Hand.{side}"] = (f"FK_LowerArm.{side}", (sx * 0.30, 0, 0.60), (sx * 0.30, 0, 0.50))
    BONES[f"FK_UpperLeg.{side}"] = ("ROOT", (sx * 0.11, 0, 0.65), (sx * 0.11, 0, 0.35))
    BONES[f"FK_LowerLeg.{side}"] = (f"FK_UpperLeg.{side}", (sx * 0.11, 0, 0.35), (sx * 0.11, 0, 0.07))
    BONES[f"FK_Foot.{side}"] = (f"FK_LowerLeg.{side}", (sx * 0.11, 0, 0.07), (sx * 0.11, -0.12, 0.07))


def build_armature(name="MiloRig"):
    arm = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, arm)
    link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for n, (par, h, t) in BONES.items():
        b = arm.edit_bones.new(n)
        b.head, b.tail = Vector(h), Vector(t)
        b.roll = 0.0
        eb[n] = b
    for n, (par, h, t) in BONES.items():
        if par:
            eb[n].parent = eb[par]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in ob.pose.bones:
        pb.rotation_mode = "QUATERNION"
    arm.display_type = "STICK"
    ob.show_in_front = False
    return ob


def bind(obj, rig, bone):
    """Rigid skin: whole mesh weighted 1.0 to one bone."""
    vg = obj.vertex_groups.new(name=bone)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    obj.parent = rig
    m = obj.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    m.use_vertex_groups = True


def face_plane(name, size, loc):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    s = size / 2
    vs = [bm.verts.new(v) for v in ((-s, 0, -s), (s, 0, -s), (s, 0, s), (-s, 0, s))]
    f = bm.faces.new(vs)
    uvl = bm.loops.layers.uv.new("UVMap")
    for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):  # seen from -Y the viewer's left is -X, where u=0
        lp[uvl].uv = uv
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    return link(o)


def build_face_material(face_dir, timeline, who="milo", ramp=4):
    """timeline = [(frame, expression)] in chronological order (blinks are just entries). Later layers win."""
    m = bpy.data.materials.new("MiloFace")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    out = nt.nodes["Material Output"]
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.55
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    skin = nt.nodes.new("ShaderNodeRGB")
    skin.outputs[0].default_value = srgb(SKIN)
    cache = {}

    def tex(expr):
        n = nt.nodes.new("ShaderNodeTexImage")
        img = cache.get(expr) or bpy.data.images.load(os.path.join(face_dir, f"{who}_{expr}.png"), check_existing=True)
        cache[expr] = img
        n.image = img
        n.extension = "CLIP"
        n.interpolation = "Linear"
        return n

    def mix(a_out, b_out, fac_out=None, fac_val=None):
        n = nt.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        if fac_out is not None:
            nt.links.new(fac_out, n.inputs[0])
        else:
            n.inputs[0].default_value = fac_val
        nt.links.new(a_out, n.inputs[6])
        nt.links.new(b_out, n.inputs[7])
        return n.outputs[2]

    cur = None
    for i, (frame, expr) in enumerate(timeline):
        t = tex(expr)
        full = mix(skin.outputs[0], t.outputs["Color"], fac_out=t.outputs["Alpha"])  # skin + decal
        if cur is None:
            cur = full
            continue
        w = nt.nodes.new("ShaderNodeValue")
        w.label = f"w_{i}_{expr}"
        d = w.outputs[0]
        d.default_value = 0.0
        w.outputs[0].default_value = 0.0
        # keyframe the node's value
        for f, v in ((frame - ramp, 0.0), (frame, 1.0)):
            w.outputs[0].default_value = v
            w.outputs[0].keyframe_insert("default_value", frame=f)
        cur = mix(cur, full, fac_out=w.outputs[0])
    nt.links.new(cur, bsdf.inputs["Base Color"])
    # make blink/expression pulses: entries named 'blink' are turned off again by the caller via extra timeline entries
    return m


def build_milo(face_dir, face_timeline):
    rig = build_armature()
    skin = mat("Skin", SKIN, 0.55)
    coat = mat("Raincoat", COAT, 0.32, spec=0.7, coat=0.6)  # glossy wet raincoat
    coat_dk = mat("RaincoatDark", COAT_DK, 0.35, coat=0.5)
    jeans = mat("Jeans", JEANS, 0.8)
    shoe = mat("Shoe", SHOE, 0.45, coat=0.4)
    sole = mat("Sole", SOLE, 0.6)
    hair = mat("Hair", HAIR, 0.5)
    parts = []

    def part(o, bone):
        bind(o, rig, bone)
        parts.append(o)
        return o

    part(box("Head", (0.34, 0.34, 0.34), (0, 0, 1.345), skin, bevel=0.06, seg=3), "HEAD")
    part(box("HairCap", (0.365, 0.37, 0.15), (0, 0.01, 1.50), hair, bevel=0.05, seg=3), "HEAD")
    part(box("HairFringe", (0.35, 0.07, 0.11), (0, -0.165, 1.46), hair, bevel=0.03), "HEAD")
    part(box("HairBack", (0.36, 0.08, 0.26), (0, 0.165, 1.40), hair, bevel=0.04), "HEAD")
    fp = face_plane("Face", 0.31, (0, -0.1745, 1.335))
    fp.data.materials.append(build_face_material(face_dir, face_timeline))
    part(fp, "HEAD")
    part(box("Hood", (0.40, 0.17, 0.20), (0, 0.17, 1.19), coat_dk, bevel=0.05, seg=3), "UpTorso")
    part(box("UpTorso", (0.46, 0.26, 0.30), (0, 0, 1.0), coat, bevel=0.04, seg=3), "UpTorso")
    part(box("Torso", (0.45, 0.27, 0.24), (0, 0, 0.745), coat, bevel=0.04, seg=3), "TORSO")
    part(box("CoatZip", (0.03, 0.012, 0.50), (0, -0.138, 0.90), coat_dk, bevel=0.004, seg=1), "UpTorso")
    for side, sx in (("R", -1), ("L", 1)):
        part(box(f"UpperArm.{side}", (0.13, 0.135, 0.27), (sx * 0.30, 0, 0.97), coat, bevel=0.03, seg=3), f"FK_UpperArm.{side}")
        part(box(f"LowerArm.{side}", (0.125, 0.13, 0.25), (sx * 0.30, 0, 0.72), coat, bevel=0.03, seg=3), f"FK_LowerArm.{side}")
        part(box(f"Hand.{side}", (0.11, 0.115, 0.10), (sx * 0.30, 0, 0.55), skin, bevel=0.025, seg=3), f"FK_Hand.{side}")
        part(box(f"UpperLeg.{side}", (0.155, 0.17, 0.31), (sx * 0.11, 0, 0.50), jeans, bevel=0.03, seg=3), f"FK_UpperLeg.{side}")
        part(box(f"LowerLeg.{side}", (0.145, 0.16, 0.29), (sx * 0.11, 0, 0.215), jeans, bevel=0.03, seg=3), f"FK_LowerLeg.{side}")
        part(box(f"Shoe.{side}", (0.16, 0.26, 0.075), (sx * 0.11, -0.045, 0.043), shoe, bevel=0.025, seg=3), f"FK_Foot.{side}")
        part(box(f"Sole.{side}", (0.165, 0.265, 0.02), (sx * 0.11, -0.045, 0.012), sole, bevel=0.006, seg=1), f"FK_Foot.{side}")
    return rig, parts
