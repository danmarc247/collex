"""Quick pictures of a recipe: blender -b -t 8 -P look.py -- <recipe> <out folder> [hi|lo|both]. Processor only."""
import importlib
import sys
import time
from math import radians
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
from bench import PAINTS, Bench, lin

name, out, which = (sys.argv[sys.argv.index("--") + 1:] + ["both"])[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
GAME = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def material(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    c, tile, rough, metal, light = PAINTS[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    i = m.node_tree.nodes["Principled BSDF"].inputs
    i["Base Color"].default_value, i["Roughness"].default_value, i["Metallic"].default_value = (*lin(c), 1), rough, metal
    if light:
        i["Emission Color"].default_value, i["Emission Strength"].default_value = (*lin(c), 1), light * 2
    return m


S.render.engine, S.cycles.device, S.cycles.samples, S.cycles.use_denoising = "CYCLES", "CPU", 14, True
S.render.resolution_x, S.render.resolution_y = 1500, 620
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.world = bpy.data.worlds.new("w")
S.world.use_nodes = True
S.world.node_tree.nodes["Background"].inputs[0].default_value = (.10, .115, .135, 1)
for d, e, size, col in (((-.5, -1.3, 1.6), 60, 1.2, (1, .95, .9)), ((1.4, 1, 1), 70, .6, (.5, .8, 1)), ((-1.5, .6, .3), 30, .8, (1, .6, .5))):
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
    l.data.energy, l.data.size, l.data.color = e, size, col
    l.location = Vector(d)
    l.rotation_euler = (-Vector(d)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(l)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
S.collection.objects.link(cam)
S.camera, cam.data.type = cam, "ORTHO"
for hi in ((True, False) if which == "both" else (which == "hi",)):
    t = time.time()
    b = Bench(hi)
    plug = None
    if hi:
        from plugs import Plugs
        plug = Plugs(b)
    module, _, key = name.partition(".")  # held.maul: one model of a recipe with several
    module = importlib.import_module(module)
    (module.MODELS[key] if key else getattr(module, name))(b, plug)
    count = 0
    pts = []
    for o in S.objects:
        if o.type == "MESH":
            o.matrix_world = Matrix.Scale(.001, 4) @ GAME @ o.matrix_world
    for o in b.parts:
        o.data.materials.clear()
        for p in o.get("paints", [o["paint"]]):
            o.data.materials.append(material(p))
        if "paints" in o:
            for p in o.data.polygons:
                p.material_index = (0, 0, 0, 1, 0, 0, 0, 2)[(p.index // 5) % 8]
        count += sum(len(p.vertices) - 2 for p in o.data.polygons)
        pts += [o.matrix_world @ v.co for v in o.data.vertices]
        if not hi:
            o.data.set_sharp_from_angle(angle=radians(38))
    lo, up = Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
    print(name, "hi" if hi else "lo", count, "triangles", [round(v * 1000) for v in lo], [round(v * 1000) for v in up], f"{time.time() - t:.0f} s", flush=True)
    mid = (lo + up) / 2
    for view, d in (("side", (.0, -3, .0)), ("top", (.8, -1.9, 2.4)), ("left", (.7, 2.4, .9))):
        cam.location = mid + Vector(d)
        turn = (-Vector(d)).to_track_quat("-Z", "Y").to_matrix()
        if up.z - lo.z > (up.x - lo.x) * 1.5:  # tall: lies on its side in the picture
            turn = turn @ Matrix.Rotation(radians(90), 3, "Z")
        cam.rotation_euler = turn.to_euler()
        r = cam.rotation_euler.to_matrix().transposed()
        flat = [r @ (p - mid) for p in pts]
        w, h = max(abs(p.x) for p in flat) * 2, max(abs(p.y) for p in flat) * 2
        cam.data.ortho_scale = max(w, h * 1500 / 620) * 1.04
        S.render.filepath = f"{out}/{name}-{'hi' if hi else 'lo'}-{view}.png"
        bpy.ops.render.render(write_still=True)
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
