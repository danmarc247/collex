"""Lays the detail of a plug-in master onto the model the game draws.

    blender -b -t 8 --python-exit-code 1 -P scripts/blender/machine_bake.py -- <recipe.py> <compose dir> <id>

Reads <compose dir>/source.blend and game() of the recipe. Writes to ~/.cache/collex/machines/<id>/:
game.blend (editable), mesh.glb, color.png, normal.png, rough.png, metal.png, glow.png. scripts/forge-machine.mjs packs them.
Material names of the master are "<role>:<tile>": a palette role and a folder of assets-src/materials (or none).
"""
import json
import os
import sys
from pathlib import Path

import bmesh
import bpy

recipe, master, ident = sys.argv[sys.argv.index("--") + 1:]
ROOT = Path(__file__).resolve().parents[2]
OUT = Path.home() / ".cache/collex/machines" / ident
OUT.mkdir(parents=True, exist_ok=True)
SIZE, LIMIT, TILE = 2048, 3000, .3
sys.path.insert(0, str(Path.home() / ".claude/skills/blender-game-assets/scripts"))
sys.path.insert(0, str(ROOT / "scripts/blender"))
from machine_kit import Kit

bpy.ops.wm.open_mainfile(filepath=str(Path(master) / "source.blend"))
S = bpy.context.scene
for o in list(S.objects):
    if not o.get("machine"):
        bpy.data.objects.remove(o, do_unlink=True)
high = list(S.objects)
if not high:
    raise SystemExit("no object of the master is marked")


kit = Kit()
scope = {"__name__": "recipe"}
exec(compile(Path(recipe).read_text(), recipe, "exec"), scope)
scope["game"](kit)
# A recipe with several models in a row states its own limit; EFFORT below 1 takes fewer samples, WORN is how far the
# scratches of a tile show bare metal.
LIMIT, EFFORT, WORN = scope.get("LIMIT", LIMIT), scope.get("EFFORT", 1), scope.get("WORN", .7)
SIZE = int(os.environ.get("BAKE_SIZE", SIZE))
bpy.ops.object.select_all(action="DESELECT")
for o in kit.parts:
    o.data.materials.clear()
    o.select_set(True)
low = bpy.context.view_layer.objects.active = kit.parts[0]
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
low.name = ident
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.object.mode_set(mode="OBJECT")
bm = bmesh.new()
bm.from_mesh(low.data)
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.to_mesh(low.data)
bm.free()
triangles = len(low.data.polygons)
if triangles > LIMIT:
    raise SystemExit(f"{ident}: {triangles} triangles, at most {LIMIT}")
m = low.modifiers.new("sharp", "EDGE_SPLIT")
m.split_angle = .75
bpy.ops.object.modifier_apply(modifier="sharp")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003, area_weight=.3)
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=.003, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")

# --- surfaces of the master ------------------------------------------------------------------------------------
LIB = ROOT / "assets-src/materials"
METAL = {e["name"]: e["metal"] for e in json.loads((LIB / "materials.json").read_text())["materials"]}
colour_of = {m.name.split(":")[0]: tuple(m.diffuse_color) for m in bpy.data.materials if ":" in m.name}


def surface(mat):
    """Colour, roughness, metalness and light as sockets, with worn edges and dirt in the hollows."""
    role, tile = mat.name.split(".")[0].split(":")
    old = mat.node_tree.nodes.get("Principled BSDF").inputs
    rough0, metal0, col = old["Roughness"].default_value, old["Metallic"].default_value, tuple(mat.diffuse_color)
    glow = old["Emission Strength"].default_value if role == "light" else 0
    t = mat.node_tree
    t.nodes.clear()
    N, L = t.nodes.new, t.links.new

    def math(op, a, b=0.0, clamp=True):
        n = N("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def mix(f, a, b):
        n = N("ShaderNodeMix")
        n.data_type = "RGBA"
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (tuple, float, int)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[2]

    geo = N("ShaderNodeNewGeometry")
    scale = N("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    scale.inputs[3].default_value = 1 / (TILE * 2)
    L(geo.outputs["Position"], scale.inputs[0])

    def tex(kind):
        n = N("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(LIB / tile / f"{kind}.webp"), check_existing=True)
        n.image.colorspace_settings.name = "Non-Color"
        n.projection, n.projection_blend = "BOX", .25
        L(scale.outputs[0], n.inputs[0])
        return n.outputs[0]

    def noise(size, detail=6):
        n = N("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = size, detail
        L(geo.outputs["Position"], n.inputs["Vector"])
        return n.outputs[0]

    dust = N("ShaderNodeAmbientOcclusion")
    dust.inputs["Distance"].default_value, dust.samples = .09, max(3, round(12 * EFFORT))
    hollow = math("SUBTRACT", 1.0, dust.outputs["AO"])
    dirt = math("MULTIPLY", math("MULTIPLY", hollow, noise(9)), 1.9)
    bev = N("ShaderNodeBevel")
    bev.inputs["Radius"].default_value, bev.samples = .011, max(3, round(8 * EFFORT))
    dot = N("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    L(bev.outputs[0], dot.inputs[0])
    L(geo.outputs["Normal"], dot.inputs[1])
    edge = math("MULTIPLY", math("SUBTRACT", 1.0, dot.outputs["Value"]), 9.0)
    edge = math("MULTIPLY", edge, math("SUBTRACT", math("MULTIPLY", noise(21), 3.2), .95))
    ink, bare = colour_of.get("ink", (0, 0, 0, 1)), colour_of.get("metal", (.5, .5, .5, 1))
    if tile == "none":
        value, rough, wear, metal = col, rough0, 0.0, metal0
        edge = 0.0
    else:
        g = math("MULTIPLY", tex("grey"), 2.0, False)
        n = N("ShaderNodeVectorMath")
        n.operation = "SCALE"
        n.inputs[0].default_value = col[:3]
        L(g, n.inputs[3])
        value = n.outputs[0]
        rough = tex("roughness")
        worn = math("MULTIPLY", tex("wear"), WORN)
        edge = math("MAXIMUM", edge, worn) if role != "ink" else math("MULTIPLY", edge, .15)
        metal = METAL[tile]
        dirt = math("MAXIMUM", dirt, math("MULTIPLY", tex("cavity"), .45))
    if role == "light":
        dirt = 0.0
    elif role.startswith("glass"):
        dirt = math("MULTIPLY", dirt, .3)  # polished faces stay clean enough to glint
    c1 = mix(edge, value, bare) if tile != "none" else mix(0.0, col, col)
    c2 = mix(dirt, c1, ink)
    em = N("ShaderNodeEmission")
    outn = N("ShaderNodeOutputMaterial")
    L(em.outputs[0], outn.inputs[0])

    def grey(v):
        n = N("ShaderNodeCombineColor")
        for i in range(3):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def blend(a, b, f):
        """a towards b by f, for plain numbers and sockets alike"""
        keep = math("SUBTRACT", 1.0, f)
        return math("ADD", math("MULTIPLY", a, keep), math("MULTIPLY", b, f))
    r = blend(blend(rough, .32, edge), .86, dirt)
    k = blend(blend(metal, 1.0, edge), 0.0, dirt)
    glows = tuple(x if i == 3 else x * min(1, glow) for i, x in enumerate(col))
    # Normal bakes need a real surface with the relief of the tile.
    bsdf = N("ShaderNodeBsdfPrincipled")
    if tile != "none":
        b = N("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = .5, .004
        L(tex("grey"), b.inputs["Height"])
        L(b.outputs[0], bsdf.inputs["Normal"])
    socks = {"color": c2, "rough": grey(r), "metal": grey(k), "glow": mix(0.0, glows, glows)}

    def use(what):
        if what in socks:
            L(socks[what], em.inputs[0])
            L(em.outputs[0], outn.inputs[0])
        else:
            L(bsdf.outputs[0], outn.inputs[0])
    return use


uses = [surface(m) for m in bpy.data.materials if ":" in m.name and m.users]
S.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "CUDA"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "CUDA"
S.cycles.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
print("bakes on", S.cycles.device, flush=True)
S.cycles.use_denoising = False
target = bpy.data.materials.new("game")
target.use_nodes = True
low.data.materials.clear()
low.data.materials.append(target)
node = target.node_tree.nodes.new("ShaderNodeTexImage")
target.node_tree.nodes.active = node
bpy.ops.object.select_all(action="DESELECT")
for o in high:
    o.select_set(True)
if len(high) > 200:
    # A bake looks through every object for every pixel, so a large master is baked as one.
    bpy.context.view_layer.objects.active = high[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    high = [bpy.context.view_layer.objects.active]
low.select_set(True)
bpy.context.view_layer.objects.active = low
S.render.bake.use_selected_to_active = True
S.render.bake.cage_extrusion = .05
S.render.bake.max_ray_distance = .13
S.render.bake.margin = SIZE // 170
for what, kind, samples in (("color", "EMIT", 12), ("rough", "EMIT", 8), ("metal", "EMIT", 8), ("glow", "EMIT", 4), ("normal", "NORMAL", 8), ("ao", "AO", 48)):
    img = bpy.data.images.new(what, SIZE, SIZE, float_buffer=what in ("color", "normal"))
    img.colorspace_settings.name = "sRGB" if what in ("color", "glow") else "Non-Color"
    node.image = img
    for u in uses:
        u(what)
    S.cycles.samples = max(1, round(samples * EFFORT))
    bpy.ops.object.bake(type=kind)
    img.filepath_raw, img.file_format = str(OUT / f"{what}.png"), "PNG"
    img.save()
    print("baked", what, flush=True)
target.node_tree.nodes.remove(node)
bpy.ops.object.select_all(action="DESELECT")
low.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT / "mesh.glb"), export_format="GLB", use_selection=True, export_tangents=False, export_materials="NONE")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "game.blend"), compress=True)
print(f"{ident}: {triangles} triangles")
