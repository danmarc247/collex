"""Builds weapons, bakes the detail of the master onto the model the game draws, and writes both.

    blender -b -t 8 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/forge.py -- <recipe> [size]

Writes to ~/.cache/collex/arsenal/<recipe>/: master.blend (editable), game.json (mesh), color.png, relief.png, rough.png.
scripts/forge-arsenal.mjs packs all of them. Processor only.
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

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
from bench import PAINTS, Bench, lin

# <recipe> is a file, or file.model for one model of it.
name, size, only = (sys.argv[sys.argv.index("--") + 1:] + ["2048", ""][len(sys.argv) - sys.argv.index("--") - 2:])[:3]
SIZE = int(size)
module, _, single = name.partition(".")
OUT = Path.home() / ".cache/collex/arsenal" / (single or name)
OUT.mkdir(parents=True, exist_ok=True)
WORN = {"dirt": .68, "bare": .3, "dull": .84}  # share of ink on dirt, roughness of bare metal and of dirt
GAME = Matrix.Scale(.001, 4) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
LIB = ROOT / "assets-src/materials"
TILES = {e["name"]: e for e in json.loads((LIB / "materials.json").read_text())["materials"]}
PASSES = {"flat": ("EMIT", 6), "mask": ("EMIT", 6), "real": ("NORMAL", 6), "ao": ("AO", 10)}
recipe = importlib.import_module(module)
# Metres from the game mesh outwards, and how far a ray looks for the master. Too short leaves black spots.
CAGE = getattr(recipe, "CAGE", .005)
REACH = CAGE * 2 + .014
models = getattr(recipe, "MODELS", {name: getattr(recipe, name, None)})
if single:
    models = {single: models[single]}
began = time.time()


def lay(what):
    """One pass of the master onto the game meshes, in a process of its own."""
    bpy.ops.wm.open_mainfile(filepath=str(OUT / "bake.blend"))
    S, (kind, samples) = bpy.context.scene, PASSES[what]
    S.render.engine, S.cycles.device, S.cycles.use_denoising, S.cycles.samples = "CYCLES", "CPU", False, samples
    S.world = bpy.data.worlds.new("sky")
    S.world.light_settings.distance = .16
    for m in bpy.data.materials:
        t = m.node_tree
        if what in ("flat", "mask") and t and what in t.nodes:
            t.links.new(t.nodes[what].outputs[0], t.nodes["out"].inputs[0])
    target = bpy.data.materials.new("target")
    target.use_nodes = True
    node = target.node_tree.nodes.new("ShaderNodeTexImage")
    target.node_tree.nodes.active = node
    size = SIZE // 2 if what == "ao" else SIZE  # shade is soft
    img = node.image = bpy.data.images.new(what, size, size, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    bake = S.render.bake
    bake.use_selected_to_active, bake.cage_extrusion, bake.max_ray_distance, bake.margin, bake.use_clear = True, CAGE, REACH, 10, False
    for key in models:
        low = bpy.data.objects[key + "-game"]
        low.data.materials.clear()
        low.data.materials.append(target)
        bpy.ops.object.select_all(action="DESELECT")
        for o in bpy.data.collections[key].objects:
            o.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind)
    a = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[::-1, :, :3]
    np.save(OUT / f"{what}.npy", a if size == SIZE else a.repeat(2, 0).repeat(2, 1))


if only:
    lay(only)
    sys.exit()


def say(*a):
    print(f"[{time.time() - began:5.1f}]", *a, flush=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def surface(key):
    """The real look of a paint as sockets: worn edges, scratches and dirt in the hollows. Holds no hue of its own."""
    colour, tile, rough0, metal0, light = PAINTS[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    N, L = t.nodes.new, t.links.new

    def put(v, socket):
        if hasattr(v, "node"):
            L(v, socket)
        else:
            socket.default_value = v

    def math(op, a, b=0.0, clamp=True):
        n = N("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        put(a, n.inputs[0])
        put(b, n.inputs[1])
        return n.outputs[0]

    def mix(f, a, b):
        n = N("ShaderNodeMix")
        n.data_type = "RGBA"
        for i, v in ((0, f), (6, a), (7, b)):
            put(v, n.inputs[i])
        return n.outputs[2]

    def blend(a, b, f):
        return math("ADD", math("MULTIPLY", a, math("SUBTRACT", 1.0, f)), math("MULTIPLY", b, f))

    geo = N("ShaderNodeNewGeometry")

    def noise(size, detail=5, stretch=None):
        n = N("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = size, detail
        at = geo.outputs["Position"]
        if stretch:
            v = N("ShaderNodeVectorMath")
            v.operation = "MULTIPLY"
            L(at, v.inputs[0])
            v.inputs[1].default_value = stretch
            at = v.outputs[0]
        L(at, n.inputs["Vector"])
        return n.outputs[0]

    scale = N("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    scale.inputs[3].default_value = 1 / .22
    L(geo.outputs["Position"], scale.inputs[0])

    def tex(kind):
        n = N("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(LIB / tile / f"{kind}.webp"), check_existing=True)
        n.image.colorspace_settings.name = "Non-Color"
        n.projection, n.projection_blend = "BOX", .25
        L(scale.outputs[0], n.inputs[0])
        return n.outputs[0]

    ao = N("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value, ao.samples = .03, 6
    hollow = math("SUBTRACT", 1.0, ao.outputs["AO"])
    dirt = math("MULTIPLY", math("MULTIPLY", hollow, noise(55)), 2.0)
    bev = N("ShaderNodeBevel")
    bev.inputs["Radius"].default_value, bev.samples = .0035, 4
    dot = N("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    L(bev.outputs[0], dot.inputs[0])
    L(geo.outputs["Normal"], dot.inputs[1])
    # Edges are rubbed in patches, hands and floor leave long scratches, chips sit where the noise peaks.
    edge = math("MULTIPLY", math("SUBTRACT", 1.0, dot.outputs["Value"]), 15.0)
    edge = math("MULTIPLY", edge, math("SUBTRACT", math("MULTIPLY", noise(75), 3.6), .75))
    scratch = math("MULTIPLY", math("SUBTRACT", noise(26, 3, (.35, 5.5, 5.5)), .66), 9.0)
    chip = math("MULTIPLY", math("MULTIPLY", math("SUBTRACT", noise(48, 9), .6), 14.0), math("MULTIPLY", math("SUBTRACT", noise(8, 3), .5), 6.0))
    ink, bare = (*lin(0x101215), 1), (*lin(0xB6BFCB), 1)
    col = (*lin(colour), 1)
    if tile is None:
        # Lacquer is rubbed through along its edges only: scratches would break up the streak of a lamp.
        value, r, edge, dirt = col, rough0, math("MULTIPLY", edge, .8) if key == "gloss" else 0.0, 0.0 if light else math("MULTIPLY", dirt, .5)
        grey = None
    else:
        grey = tex("grey")
        shade = math("ADD", math("MULTIPLY", grey, 1.0), .5, False)
        n = N("ShaderNodeVectorMath")
        n.operation = "SCALE"
        n.inputs[0].default_value = col[:3]
        L(shade, n.inputs[3])
        value = n.outputs[0]
        r = math("ADD", rough0 * .62, math("MULTIPLY", tex("roughness"), .38 * rough0 / .5))
        soft = key in ("rubber", "rib")
        edge = math("MULTIPLY", edge, .3) if soft else math("MAXIMUM", edge, math("MAXIMUM", math("MULTIPLY", scratch, .55), chip))
        stain = math("MULTIPLY", math("SUBTRACT", noise(14, 7), .5), 1.7)
        dirt = math("MAXIMUM", dirt, stain)
    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    if grey is not None:
        b = N("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = .35, .0012
        L(math("SUBTRACT", grey, math("MULTIPLY", edge, .4), False), b.inputs["Height"])
        L(b.outputs[0], bsdf.inputs["Normal"])
    flat = N("ShaderNodeCombineColor")
    for i, v in enumerate((edge, dirt, 2.0 if light else r)):
        put(v, flat.inputs[i])
    colour_out = mix(0.0, value, value) if light or not tile else mix(math("MULTIPLY", dirt, WORN["dirt"]), mix(edge, value, bare), ink)
    put(colour_out, bsdf.inputs["Base Color"])
    put(blend(blend(r, WORN["bare"], edge), WORN["dull"], dirt), bsdf.inputs["Roughness"])
    put(blend(metal0, 1.0, edge) if tile else metal0, bsdf.inputs["Metallic"])
    if light:
        bsdf.inputs["Emission Color"].default_value, bsdf.inputs["Emission Strength"].default_value = col, light * 1.6
    for what, v in (("flat", value), ("mask", flat.outputs[0])):
        em = N("ShaderNodeEmission")
        em.name = what
        put(v, em.inputs[0])
    bsdf.name, out.name = "real", "out"
    L(bsdf.outputs[0], out.inputs[0])
    return mat


paints = {}


def material(key):
    if key not in paints:
        paints[key] = surface(key)
    return paints[key]


def dress(objects):
    for o in objects:
        o.data.materials.clear()
        keys = o.get("paints", [o["paint"]])
        for k in keys:
            o.data.materials.append(material(k))
        if len(keys) > 2:
            for p in o.data.polygons:
                p.material_index = (0, 0, 0, 1, 0, 0, 0, 2)[(p.index // 5) % 8]


def hidden_gone(bm):
    """Removes what no eye can reach: triangles inside other pieces."""
    tree = BVHTree.FromBMesh(bm)
    rays = [Vector((cos(j * 2.4) * (1 - z * z) ** .5, sin(j * 2.4) * (1 - z * z) ** .5, z)) for j in range(44) for z in [1 - (2 * j + 1) / 44]]
    gone = []
    for f in bm.faces:
        mid = f.calc_center_median()
        seen = False
        a, b, c = (v.co for v in f.verts)
        n = min(9, max(3, ceil(max(e.calc_length() for e in f.edges) / .014)))
        spots = [(a * i + b * j + c * (n - i - j)) / n for i in range(n + 1) for j in range(n + 1 - i)]
        for p in [mid, *[mid.lerp(q, .94) for q in spots]]:
            at = p + f.normal * 2e-4
            if any(r.dot(f.normal) > .08 and tree.ray_cast(at, r, 3)[0] is None for r in rays):
                seen = True
                break
        if not seen:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    return len(gone)


# --- masters and game meshes -------------------------------------------------------------------------------------
from plugs import Plugs

sets = {}
for k, (key, make) in enumerate(models.items()):
    b = Bench(True)
    plug = Plugs(b)
    before = {o.name for o in S.objects}
    make(b, plug)
    high = b.parts
    shift = Matrix.Translation((0, 4 * k, 0))
    for o in S.objects:
        if o.name not in before:
            o.matrix_world = shift @ GAME @ o.matrix_world
    dress(high)
    c = bpy.data.collections.new(key)
    S.collection.children.link(c)
    for o in high:
        for old in list(o.users_collection):
            old.objects.unlink(o)
        c.objects.link(o)
    b = Bench(False)
    make(b, None)
    order = list(dict.fromkeys(o["paint"] for o in b.parts))
    bm = bmesh.new()
    tag = bm.faces.layers.int.new("paint")
    for o in b.parts:
        o.data.set_sharp_from_angle(angle=radians(38))
        n = len(bm.faces)
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]:
            f[tag] = list(PAINTS).index(o["paint"])
        bpy.data.objects.remove(o, do_unlink=True)
    bm.transform(shift @ GAME)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.triangulate(bm, faces=bm.faces, ngon_method="EAR_CLIP")
    bm.normal_update()
    lost = hidden_gone(bm)
    me = bpy.data.meshes.new(key)
    bm.to_mesh(me)
    say(key, len(bm.faces), "triangles,", lost, "hidden ones removed; master", sum(len(p.vertices) - 2 for o in high for p in o.data.polygons), "before cuts")
    bm.free()
    low = bpy.data.objects.new(key + "-game", me)
    S.collection.objects.link(low)
    m = low.modifiers.new("split", "EDGE_SPLIT")
    m.use_edge_angle = False
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    bpy.ops.object.modifier_apply(modifier="split")
    sets[key] = (high, low, shift)

# --- one map for all of them -------------------------------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
for _, low, _ in sets.values():
    low.select_set(True)
bpy.context.view_layer.objects.active = next(iter(sets.values()))[1]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=0, area_weight=.2)
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=.0035, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "master.blend"), compress=True)
# Blender asks every piece for every texel, so the copy for the bake is one mesh.
graph = bpy.context.evaluated_depsgraph_get()
for key, (high, _, _) in sets.items():
    whole = [bpy.data.objects.new(o.name, bpy.data.meshes.new_from_object(o.evaluated_get(graph), depsgraph=graph)) for o in high]
    for old, o in zip(high, whole):
        o.matrix_world = old.matrix_world
    for o in list(bpy.data.collections[key].objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in whole:
        bpy.data.collections[key].objects.link(o)
        o.select_set(True)
    bpy.context.view_layer.objects.active = whole[0]
    bpy.ops.object.join()
    say(key, "master", sum(len(p.vertices) - 2 for p in bpy.context.object.data.polygons), "triangles")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "bake.blend"), copy=True)
say("unwrapped, master saved")

threads = max(1, bpy.context.scene.render.threads // len(PASSES))
runs = [(p, subprocess.Popen([bpy.app.binary_path, "-b", "-t", str(threads), "--factory-startup", "--python-exit-code", "1", "-P", __file__, "--", name, size, p], stdout=subprocess.DEVNULL)) for p in PASSES]
for p, run in runs:
    if run.wait():
        raise SystemExit(f"pass {p} failed")
say("baked with", threads, "threads each")
maps = {p: np.load(OUT / f"{p}.npy") for p in PASSES}


def save(file, rgb):
    """Row 0 is the top of the picture and v = 0 in the game."""
    img = bpy.data.images.new(file, SIZE, SIZE, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    a = np.ones((SIZE, SIZE, 4), np.float32)
    a[..., :3] = np.clip(rgb, 0, 1)[::-1]
    img.pixels.foreach_set(a.ravel())
    img.filepath_raw, img.file_format = str(OUT / file), "PNG"
    img.save()


srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)
light = .3 + .7 * np.clip(maps["ao"], 0, 1)
edge, dirt, rough = (np.clip(maps["mask"][..., i:i + 1], 0, 1) for i in range(3))
worn = lambda v, metal, dust: (v * (1 - edge) + metal * edge) * (1 - dust) + (np.array(lin(0x101215)) if v.shape[2] == 3 else WORN["dull"]) * dust
save("color.png", srgb(worn(np.clip(maps["flat"], 0, 1), np.array(lin(0xB6BFCB)), dirt * WORN["dirt"]) * light))
save("relief.png", maps["real"])
lamp = maps["mask"][..., 2:] > 1.5  # surface() gives lamps a roughness of 2
save("rough.png", np.repeat(np.where(lamp, 1, np.minimum(worn(rough, WORN["bare"], dirt), .86)), 3, 2))
doc = {}
for key, (_, low, shift) in sets.items():
    me = low.data
    me.calc_loop_triangles()
    uv, tags = me.uv_layers.active.data, me.attributes["paint"].data
    normals, spin = me.corner_normals, (shift @ GAME).to_3x3().inverted()
    away = (shift @ GAME).inverted()
    corner, seen, faces = [], {}, []
    for t in me.loop_triangles:
        if t.area < 1e-10:
            continue
        for l, v in zip(t.loops, t.vertices):
            p, n = away @ me.vertices[v].co, (spin @ normals[l].vector).normalized()
            row = (*[round(x * 10) for x in p], *[round(x * 127) for x in n], round(uv[l].uv[0] * 65535), round((1 - uv[l].uv[1]) * 65535), tags[t.polygon_index].value)
            faces.append(seen.setdefault(row, len(seen)))
    doc[key] = {"corners": [list(r) for r in seen], "faces": faces}
    say(key, len(faces) // 3, "triangles", len(seen), "corners")
(OUT / "game.json").write_text(json.dumps({"paints": [[k, *v[:1], *v[2:]] for k, v in PAINTS.items()], "models": doc}, separators=(",", ":")))
say("done")
