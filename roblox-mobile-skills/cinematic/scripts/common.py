"""Shared helpers for the 'Puppy in the Rain' scene (Blender 4.5+/5.x, runs under `blender -b -P` or as the `bpy` module)."""
import math
import bpy
from mathutils import Vector, Matrix, Euler

FPS = 30


def srgb(h):
    """'#rrggbb' -> linear rgba."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]
    return (*lin, 1.0)


def mat(name, color="#808080", rough=0.5, metal=0.0, emit=None, emit_strength=0.0, spec=0.5, coat=0.0, transmission=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = srgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in (("Specular IOR Level", spec), ("Coat Weight", coat), ("Transmission Weight", transmission), ("Alpha", alpha)):
        if k in b.inputs:
            b.inputs[k].default_value = v
    if emit:
        b.inputs["Emission Color"].default_value = srgb(emit) if isinstance(emit, str) else emit
        b.inputs["Emission Strength"].default_value = emit_strength
    return m


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def new_mesh_obj(name, verts, faces, coll=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    return link(o, coll)


def box(name, size, loc=(0, 0, 0), material=None, bevel=0.02, coll=None, taper=None, seg=2):
    """Bevelled box: size = (x, y, z) full extents, centred at loc."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
        if taper:  # (top_scale, bottom_scale) applied on x/y
            t = taper[0] if v.co.z > 0 else taper[1]
            v.co.x *= t
            v.co.y *= t
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, affect="EDGES", profile=0.7)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location = loc
    if material:
        o.data.materials.append(material)
    return link(o, coll)


def sphere(name, radius, loc=(0, 0, 0), scale=(1, 1, 1), material=None, seg=24, coll=None):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=radius)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.scale = scale
    if material:
        o.data.materials.append(material)
    return link(o, coll)


def cylinder(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), material=None, seg=24, coll=None, smooth=True):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=radius, radius2=radius, depth=depth)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    if material:
        o.data.materials.append(material)
    return link(o, coll)


def ease(t):
    return t * t * (3 - 2 * t)


def smoothstep_keys(fc_owner, data_path, index, pairs, interp="BEZIER"):
    """Insert (frame, value) keys on a property and set the interpolation."""
    for f, v in pairs:
        setattr_path(fc_owner, data_path, index, v)
        fc_owner.keyframe_insert(data_path=data_path, index=index, frame=f)


def setattr_path(o, path, index, v):
    cur = getattr(o, path)
    if index >= 0:
        cur[index] = v
    else:
        setattr(o, path, v)
