"""Design sheet: every weapon as a black outline on grey, from the side, all at one scale per class, with its idea.

    blender -b -t 8 --factory-startup --python-exit-code 1 -P sheet.py -- <folder> [hi|lo] [id ...]
Writes <folder>/<id>.png (outline), <id>-lit.png (with light) and shapes.json (words and sizes).
"""
import importlib
import json
import sys
from math import radians

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from kit import MODELS, PAINTS, Kit, lin

for m in ("halberds", "batons", "shotguns", "rifles", "lamps", "armour", "cast_body"):
    try:
        importlib.import_module(m)
    except ModuleNotFoundError as e:
        if e.name != m:
            raise
out, which, *only = [*sys.argv[sys.argv.index("--") + 1:], "lo"][:2] + sys.argv[sys.argv.index("--") + 3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
GAME = Matrix.Scale(.001, 4) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
S.render.engine, S.cycles.device, S.cycles.samples, S.cycles.use_denoising = "CYCLES", "CPU", 20, True
S.view_settings.view_transform = "Standard"
S.world = bpy.data.worlds.new("w")
S.world.use_nodes = True
sky = S.world.node_tree.nodes["Background"].inputs
for d, e, size in (((-.6, -1.3, 1.6), 70, 1.0), ((1.5, 1, .8), 90, .5), ((-1.6, .7, .2), 40, .7)):
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
    l.data.energy, l.data.size = e, size
    l.location, l.rotation_euler = Vector(d) * 1.5, (-Vector(d)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(l)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
S.collection.objects.link(cam)
S.camera, cam.data.type = cam, "ORTHO"


def material(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    c, _, rough, metal, light = PAINTS[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    i = m.node_tree.nodes["Principled BSDF"].inputs
    i["Base Color"].default_value, i["Roughness"].default_value, i["Metallic"].default_value = (*lin(c), 1), rough, metal
    if light:
        i["Emission Color"].default_value, i["Emission Strength"].default_value = (*lin(c), 1), light * 1.4
    return m


JOINTS = json.load(open(__file__.rsplit("/", 2)[0] + "/hero_joints.json"))


def body(b):
    """A plain figure in the proportions of the hero, to see what the parts change."""
    J = lambda n: Vector(JOINTS[n])
    with b.on("chest"):
        b.loft("rib", [(900, 0, 0, 120, 90, 2.6), (1050, 0, 0, 105, 80, 2.6), (1300, 0, 0, 165, 110, 3), (1420, 0, 0, 170, 90, 2.6), (1480, 0, 0, 60, 55, 2)], 12, 6, axis="y")
    with b.on("head"):
        b.loft("bone", [(1470, 0, 0, 60, 60, 2), (1540, 0, 5, 100, 112, 2.2), (1620, 0, 5, 118, 130, 2.2), (1710, 0, 0, 80, 95, 2)], 12, 5, axis="y")
    for k in "lr":
        for bone, a, z, r, q in (("upperarm", "upperarm", "lowerarm", 56, 46), ("lowerarm", "lowerarm", "wrist", 46, 34), ("lowerarm", "wrist", "handslot", 36, 40), ("upperleg", "upperleg", "lowerleg", 82, 58), ("lowerleg", "lowerleg", "foot", 58, 44)):
            with b.on(bone + k):
                b.tube("rib", [J(a + k), J(z + k)], lambda t: r + (q - r) * t, 8, 1)
        with b.on("lowerleg" + k):
            b.box("rib", (J("foot" + k).x, 45, 10), (90, 90, 270), 10)


def pose(o):
    """Arms down, for the picture."""
    bone = o.get("bone") or ""
    if "arm" not in bone:
        return Matrix()
    way = 1 if bone.endswith("l") else -1
    p = Matrix.Translation(JOINTS["upperarm" + bone[-1]])
    return p @ Matrix.Rotation(-way * radians(72), 4, "Z") @ p.inverted()


black = bpy.data.materials.new("black")
black.use_nodes = True
t = black.node_tree
t.nodes.clear()
e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
e.inputs[0].default_value = (0, 0, 0, 1)
t.links.new(e.outputs[0], o.inputs[0])
VIEW = {"side": (0, -3, 0), "lit": (1.0, -2.3, 1.5), "back": (-1.4, 2.0, 1.1)} if which == "hi" or any("armour" in o for o in only) else {"side": (0, -3, 0), "lit": (1.0, -2.3, 1.5)}
def whole(tier):
    def make(b):
        for one in MODELS.values():
            if one["tier"] == tier and one["kind"] in ("head", "chest", "gloves", "boots"):
                one["make"](b)
    return make


SETS = {f"set_{word}": {"make": whole(tier), "kind": "chest", "tier": tier, "light": light, "idea": "", "cannot": []} for word, tier, light in (("legendary", 5, "ice"),)}
facts = {}
for ident, info in (MODELS | SETS).items():
    if only and ident not in only:
        continue
    b = Kit(which == "hi", info["light"])
    info["make"](b)
    tris, pts = 0, []
    worn = info["kind"] in ("head", "chest", "gloves", "boots", "armour")
    if worn:
        body(b)
    for o in S.objects:
        if o.type == "MESH":
            o.matrix_world = GAME  # cutters as well
    b.settle()
    for o in b.parts:
        if worn:
            o.data.transform(pose(o))
        o.data.materials.clear()
        o.data.materials.append(material(o["paint"]))
        if which == "lo":
            o.data.set_sharp_from_angle(angle=radians(38))
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
        pts += [GAME @ v.co for v in o.data.vertices]
    lo, up = (Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max))
    facts[ident] = {k: info[k] for k in ("kind", "tier", "light", "idea", "cannot")} | {"triangles": tris, "moves": len(b.moves), "low": [round(v * 1000) for v in lo], "high": [round(v * 1000) for v in up]}
    print(ident, tris, "triangles", len(b.moves), "moves", facts[ident]["low"], facts[ident]["high"], flush=True)
    mid = (lo + up) / 2
    upright = worn or info["kind"] in ("halberd", "baton", "proptool")
    for name, d in VIEW.items():
        side = name == "side"
        S.view_layers[0].material_override = black if side else None
        g = .30 if side else .11
        sky[0].default_value, sky[1].default_value = (g, g, g * 1.06, 1), 1
        S.cycles.samples = 2 if side else 12
        S.render.resolution_x, S.render.resolution_y = (460, 800) if upright else (1000, 460)
        cam.location = mid + Vector(d)
        cam.rotation_euler = (-Vector(d)).to_track_quat("-Z", "Y").to_euler()
        r = cam.rotation_euler.to_matrix().transposed()
        flat = [r @ (p - mid) for p in pts]
        w, h = max(abs(p.x) for p in flat) * 2, max(abs(p.y) for p in flat) * 2
        a = S.render.resolution_x / S.render.resolution_y
        cam.data.ortho_scale = max(w, h * a) * 1.08 * max(1, 1 / a)
        S.render.filepath = f"{out}/{ident}{'' if side else '-' + name}.png"
        bpy.ops.render.render(write_still=True)
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
json.dump(facts, open(f"{out}/shapes-{only[0] if only else 'all'}.json", "w"), indent=1)
