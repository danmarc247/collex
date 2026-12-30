"""Builds one impossible weapon or armour part, bakes the master onto the model the game draws, and writes both.

    blender -b -t 8 --factory-startup --python-exit-code 1 -P scripts/blender/impossible/forge.py -- <id> [size]

Writes to ~/.cache/collex/impossible/<id>/: master.blend (editable), mesh.json, colour.png, mask.png (roughness, metal,
light), relief.png, shade.png. pack.mjs makes the file of the game from them. Processor only.
Each moving part is baked on its own, so that nothing casts a baked shadow on what will have moved away.
"""
import importlib
import json
import subprocess
import sys
import time
from math import ceil, cos, radians, sin
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import MODELS, Kit
from paint import surface

ident, size, only = (sys.argv[sys.argv.index("--") + 1:] + ["", ""])[:3]
SIZE = int(size or 2048)
OUT = Path.home() / ".cache/collex/impossible" / ident
OUT.mkdir(parents=True, exist_ok=True)
CAGE, REACH = .005, .022  # metres outwards from the game mesh, and how far a ray looks for the master
GAME = Matrix.Scale(.001, 4) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
PASSES = {"colour": ("EMIT", 5), "mask": ("EMIT", 5), "relief": ("NORMAL", 5), "shade": ("AO", 12)}
began = time.time()


def say(*a):
    print(f"[{time.time() - began:5.1f}] {ident}", *a, flush=True)


def lay(what):
    """One pass of the master onto the game mesh, in a process of its own."""
    bpy.ops.wm.open_mainfile(filepath=str(OUT / "bake.blend"))
    S, (kind, samples) = bpy.context.scene, PASSES[what]
    S.render.engine, S.cycles.device, S.cycles.use_denoising, S.cycles.samples = "CYCLES", "CPU", False, samples
    S.world = bpy.data.worlds.new("sky")
    S.world.light_settings.distance = .12
    for m in bpy.data.materials:
        t = m.node_tree
        if t and what in t.nodes:
            t.links.new(t.nodes[what].outputs[0], t.nodes["out"].inputs[0])
    target = bpy.data.materials.new("target")
    target.use_nodes = True
    node = target.node_tree.nodes.new("ShaderNodeTexImage")
    target.node_tree.nodes.active = node
    side = SIZE // 2 if what == "shade" else SIZE
    img = node.image = bpy.data.images.new(what, side, side, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    bake = S.render.bake
    bake.use_selected_to_active, bake.cage_extrusion, bake.max_ray_distance, bake.margin, bake.use_clear = True, CAGE, REACH, 8, False
    parts = [o for o in S.objects if o.name.startswith("low")]
    for low in parts:
        high = bpy.data.objects["high" + low.name[3:]]
        for o in S.objects:
            o.hide_render = o not in (low, high)
        low.data.materials.clear()
        low.data.materials.append(target)
        bpy.ops.object.select_all(action="DESELECT")
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind)
    img.filepath_raw, img.file_format = str(OUT / f"{what}.png"), "PNG"
    img.save()


if only:
    lay(only)
    sys.exit()

for m in ("halberds", "batons", "shotguns", "rifles", "lamps", "armour", "cast_body"):
    importlib.import_module(m)
info = MODELS[ident]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def hidden_gone(bm):
    """Removes what no eye can reach: triangles inside other pieces of the same part."""
    tree = BVHTree.FromBMesh(bm)
    rays = [Vector((cos(j * 2.4) * (1 - z * z) ** .5, sin(j * 2.4) * (1 - z * z) ** .5, z)) for j in range(44) for z in [1 - (2 * j + 1) / 44]]
    gone = []
    for f in bm.faces:
        mid, n = f.calc_center_median(), min(9, max(3, ceil(max(e.calc_length() for e in f.edges) / .014)))
        a, b, c = (v.co for v in f.verts)
        spots = [mid, *[mid.lerp((a * i + b * j + c * (n - i - j)) / n, .94) for i in range(n + 1) for j in range(n + 1 - i)]]
        if not any(r.dot(f.normal) > .08 and tree.ray_cast(p + f.normal * 2e-4, r, 3)[0] is None for p in spots for r in rays):
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    return len(gone)


# --- master ------------------------------------------------------------------------------------------------------
b = Kit(True, info["light"])
info["make"](b)
moves, paints = b.moves, {}
for o in S.objects:
    if o.type == "MESH":
        o.matrix_world = GAME
b.settle()
for o in b.parts:
    key = o["paint"]
    paints[key] = paints.get(key) or surface(key)
    o.data.materials.clear()
    o.data.materials.append(paints[key])
high = {}
for o in b.parts:
    high.setdefault(o["part"], []).append(o)
say("master built")

# --- game mesh, one object per part ------------------------------------------------------------------------------
b = Kit(False, info["light"])
info["make"](b)
lows, total, drawn = {}, 0, {}
for o in b.parts:
    drawn.setdefault(o["part"], []).append(o)
for part, pieces in sorted(drawn.items()):
    bm = bmesh.new()
    for o in pieces:
        o.data.set_sharp_from_angle(angle=radians(38))
        bm.from_mesh(o.data)
        bpy.data.objects.remove(o, do_unlink=True)
    bm.transform(GAME)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.triangulate(bm, faces=bm.faces, ngon_method="EAR_CLIP")
    bm.normal_update()
    hidden_gone(bm)
    total += len(bm.faces)
    me = bpy.data.meshes.new(f"low{part}")
    bm.to_mesh(me)
    bm.free()
    low = lows[part] = bpy.data.objects.new(f"low{part}", me)
    S.collection.objects.link(low)
    low.modifiers.new("split", "EDGE_SPLIT").use_edge_angle = False
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.modifier_apply(modifier="split")
say(total, "triangles in", len(lows), "parts")
bpy.ops.object.select_all(action="DESELECT")
for low in lows.values():
    low.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=0, area_weight=.2)
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=.004, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "master.blend"), compress=True)

# --- bake: one mesh per part, or Blender asks every piece for every texel -----------------------------------------
graph = bpy.context.evaluated_depsgraph_get()
for part, pieces in high.items():
    whole = []
    for o in pieces:
        n = bpy.data.objects.new("piece", bpy.data.meshes.new_from_object(o.evaluated_get(graph), depsgraph=graph))
        n.matrix_world = GAME
        whole.append(n)
    high[part] = whole
keep = set(lows.values()) | {o for w in high.values() for o in w}
for o in list(S.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)
fine = 0
for part, whole in high.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in whole:
        S.collection.objects.link(o)
        o.select_set(True)
    bpy.context.view_layer.objects.active = whole[0]
    if len(whole) > 1:
        bpy.ops.object.join()
    whole[0].name = f"high{part}"
    fine += sum(len(p.vertices) - 2 for p in whole[0].data.polygons)
say("master", fine, "triangles")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "bake.blend"), copy=True)
threads = max(1, S.render.threads // 2)  # two passes at a time
for pair in (("colour", "relief"), ("mask", "shade")):
    runs = [(p, subprocess.Popen([bpy.app.binary_path, "-b", "-t", str(threads), "--factory-startup", "--python-exit-code", "1", "-P", __file__, "--", ident, str(SIZE), p], stdout=subprocess.DEVNULL)) for p in pair]
    for p, run in runs:
        if run.wait():
            raise SystemExit(f"pass {p} failed")
say("baked")

# --- mesh in metres, axes of the game -----------------------------------------------------------------------------
back = GAME.inverted()
turn = back.to_3x3()
seen, faces, area = {}, [], 0.0
for part, low in lows.items():
    me = low.data
    me.calc_loop_triangles()
    uv, normals = me.uv_layers.active.data, me.corner_normals
    for t in me.loop_triangles:
        if t.area < 1e-10:
            continue
        area += t.area
        for l, v in zip(t.loops, t.vertices):
            p, n = back @ me.vertices[v].co, (turn @ normals[l].vector).normalized()
            row = (*[round(x / 1000, 5) for x in p], *[round(x, 3) for x in n], round(uv[l].uv[0], 5), round(1 - uv[l].uv[1], 5), part)
            faces.append(seen.setdefault(row, len(seen)))
facts = {k: info[k] for k in ("kind", "tier", "light", "idea", "cannot")}
(OUT / "mesh.json").write_text(json.dumps(facts | {"id": ident, "master": fine, "moves": moves, "corners": list(seen), "faces": faces}, separators=(",", ":")))
say(len(faces) // 3, "triangles", len(seen), "corners", f"{area:.3f} m2 done")
