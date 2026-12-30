"""Picture for the bag, from the master: lying across the square, cool light from above, a rim from behind.

    blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/impossible/portrait.py -- <id>...
Of armour one piece: <id>:<slot>. It stands upright and shows its back, where most of it is.
Writes ~/.cache/collex/impossible/<id>/portrait.png, or portrait_<slot>.png; portrait.mjs makes the file of the game from it.
"""
import json
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

for ident in sys.argv[sys.argv.index("--") + 1:]:
    ident, _, slot = ident.partition(":")
    out = Path.home() / ".cache/collex/impossible" / ident
    bpy.ops.wm.open_mainfile(filepath=str(out / "master.blend"))
    S = bpy.context.scene
    seen = [o for o in S.objects if o.type == "MESH" and not o.name.startswith("low") and not o.hide_render]
    if slot:
        moves = json.loads((out / "mesh.json").read_text())["moves"]
        seen = [o for o in seen if moves[o["part"] - 1]["slot"] == slot and (slot != "gloves" or "l" == moves[o["part"] - 1]["bone"][-1])]
    for o in S.objects:
        if o not in seen:
            o.hide_render = True
    pts = [o.matrix_world @ Vector(c) for o in seen for c in o.bound_box]
    long = 0 if max(p.x for p in pts) - min(p.x for p in pts) > max(p.z for p in pts) - min(p.z for p in pts) else 2
    mid = Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])
    S.render.engine, S.cycles.device, S.cycles.samples, S.cycles.use_denoising = "CYCLES", "CPU", 48, True
    S.render.film_transparent, S.view_settings.view_transform = True, "Standard"
    S.render.resolution_x = S.render.resolution_y = 512
    S.render.image_settings.color_mode = "RGBA"
    view = Vector({"head": (-.7, 1, .5), "chest": (-.6, 1, .35)}.get(slot, (.45, -1, .38))).normalized()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    S.collection.objects.link(cam)
    S.camera, cam.data.type = cam, "ORTHO"
    # The long side runs from the lower left to the upper right.
    base = view.to_track_quat("Z", "Y").to_matrix()
    axis = Vector([1.0 if i == long else 0.0 for i in range(3)])
    flat = base.transposed() @ axis
    from math import atan2
    base = base @ Matrix.Rotation(atan2(flat.y, flat.x) - radians(45), 3, "Z") if slot in ("", "gloves") else base
    cam.matrix_world = Matrix.Translation(mid + view * 4) @ base.to_4x4()
    f = [base.transposed() @ (p - mid) for p in pts]
    a, b = [[fn(p[i] for p in f) for fn in (min, max)] for i in (0, 1)]
    cam.data.ortho_scale = max(a[1] - a[0], b[1] - b[0]) * 1.07
    cam.location += base @ Vector((sum(a) / 2, sum(b) / 2, 0))
    S.world = bpy.data.worlds.new("w")
    S.world.use_nodes = True
    sky = S.world.node_tree.nodes["Background"].inputs
    sky[0].default_value, sky[1].default_value = (.42, .48, .56, 1), .55
    for where, energy, size, tone in (((-1.2, -1.6, 2.0), 150, 1.2, (.86, .92, 1)), ((1.6, 1.4, 1.0), 220, .5, (.7, .85, 1)), ((-1.5, .9, -.4), 110, .5, (.75, .85, 1))):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        l.data.energy, l.data.size, l.data.color = energy * (.3 if slot in ("head", "chest") and where[1] > 0 else 1), size, tone
        l.location, l.rotation_euler = mid + Vector(where), (-Vector(where)).to_track_quat("-Z", "Y").to_euler()
        S.collection.objects.link(l)
    S.render.filepath = str(out / f"portrait{slot and '_' + slot}.png")
    bpy.ops.render.render(write_still=True)
    print(ident, "portrait", flush=True)
