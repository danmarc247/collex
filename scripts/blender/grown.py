"""Computed shapes for a machine master, such as liquid from a particle run.

The dense files are made from assets-src/machines/shapes (commands: assets-src/machines/shapes/README.md) and wait in
~/.cache/collex/machines/shapes. The master takes them whole, the game model a coarse skin of the same object.
"""
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

SHAPES = Path.home() / ".cache/collex/machines/shapes"


def fetch(name, turn=0.0):
    """One mesh object of the file, y of the file is up. turn: around the upright, in radians."""
    path = SHAPES / name
    if not path.exists():
        raise SystemExit(f"{path} is missing, see assets-src/machines/shapes/README.md")
    read = bpy.ops.wm.stl_import if path.suffix == ".stl" else bpy.ops.wm.obj_import
    read(filepath=str(path), forward_axis="Y", up_axis="Z")
    o = bpy.context.selected_objects[0]
    o.data.transform(Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(1.5707963, 4, "X") @ o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(o.data)
    bm.free()
    return o


def pieces(o, least, most=None):
    """Keeps the loose pieces with at least this many vertices; `most` drops the ones above it (the pool of a run)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    seen, gone = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        seen.add(v)
        part, todo = [], [v]
        while todo:
            u = todo.pop()
            part.append(u)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w not in seen:
                    seen.add(w)
                    todo.append(w)
        if len(part) < least or (most and most(part)):
            gone += part
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    return o


def seat(o, lo, hi):
    """Stretches the object to the box lo..hi."""
    pts = [v.co.copy() for v in o.data.vertices]
    a = Vector(min(p[k] for p in pts) for k in range(3))
    b = Vector(max(p[k] for p in pts) for k in range(3))
    for v, p in zip(o.data.vertices, pts):
        v.co = Vector(lo[k] + (p[k] - a[k]) / (b[k] - a[k]) * (hi[k] - lo[k]) for k in range(3))
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def coarse(kit, o, triangles, voxel):
    """A closed skin of o with about this many triangles, as a part of the game model."""
    c = bpy.context
    low = o.copy()
    low.data = o.data.copy()
    low.modifiers.clear()
    low.data.materials.clear()
    if "machine" in low:
        del low["machine"]
    c.scene.collection.objects.link(low)
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    c.view_layer.objects.active = low
    m = low.modifiers.new("skin", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    bpy.ops.object.modifier_apply(modifier="skin")
    pieces(low, 60)
    m = low.modifiers.new("few", "DECIMATE")
    m.ratio = min(1, triangles / max(1, sum(len(p.vertices) - 2 for p in low.data.polygons)))
    bpy.ops.object.modifier_apply(modifier="few")
    m = low.modifiers.new("lie", "SHRINKWRAP")
    m.target, m.wrap_method = o, "NEAREST_SURFACEPOINT"
    bpy.ops.object.modifier_apply(modifier="lie")
    for f in low.data.polygons:
        f.use_smooth = True
    kit.parts.append(low)
    return low
