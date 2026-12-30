"""Pictures of the weapons for the inventory: the model of the game with its maps, lit like a product on black.

    blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/portrait.py -- <weapon>...

Writes <weapon>-2k.png next to the other catalogue pictures in ~/.cache/collex/foundry; inventory-atlas.sh packs them.
"""
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

CACHE = Path.home() / ".cache/collex"
# Direction towards the camera in Blender axes, and how far the picture is rolled: muzzle or head to the upper right.
VIEWS = {"gun": ((.32, -2.4, .75), -31), "pole": ((.62, -2.2, .5), 48), "lamp": ((.5, -1.5, 1.35), 48)}

for key in sys.argv[sys.argv.index("--") + 1:]:
    source = CACHE / "arsenal" / key
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    with bpy.data.libraries.load(str(source / "master.blend")) as (_, into):
        into.objects = [f"{key}-game"]
    low = into.objects[0]
    S.collection.objects.link(low)
    low.hide_render = False
    m = bpy.data.materials.new("maps")
    m.use_nodes = True
    t = m.node_tree
    skin = t.nodes["Principled BSDF"]

    def sheet(file, space):
        n = t.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(source / file))
        n.image.colorspace_settings.name = space
        return n.outputs[0]

    color, rough = sheet("color.png", "sRGB"), sheet("rough.png", "Non-Color")
    lamp = t.nodes.new("ShaderNodeMath")
    lamp.operation = "GREATER_THAN"
    lamp.inputs[1].default_value = .94
    power = t.nodes.new("ShaderNodeMath")
    power.operation = "MULTIPLY"
    power.inputs[1].default_value = 1.5
    bump = t.nodes.new("ShaderNodeNormalMap")
    for a, b in ((color, skin.inputs["Base Color"]), (rough, skin.inputs["Roughness"]), (rough, lamp.inputs[0]), (lamp.outputs[0], power.inputs[0]),
                 (color, skin.inputs["Emission Color"]), (power.outputs[0], skin.inputs["Emission Strength"]), (sheet("relief.png", "Non-Color"), bump.inputs["Color"]), (bump.outputs[0], skin.inputs["Normal"])):
        t.links.new(a, b)
    skin.inputs["Metallic"].default_value = .4
    low.data.materials.clear()
    low.data.materials.append(m)
    S.render.engine, S.cycles.device, S.cycles.samples, S.cycles.use_denoising = "CYCLES", "CPU", 40, True
    S.render.film_transparent, S.render.image_settings.color_mode = True, "RGBA"
    S.render.resolution_x = S.render.resolution_y = 768
    S.view_settings.view_transform, S.view_settings.look = "Standard", "Medium High Contrast"
    S.view_settings.exposure = .85
    S.world = bpy.data.worlds.new("sky")
    S.world.use_nodes = True
    S.world.node_tree.nodes["Background"].inputs[0].default_value = (.035, .042, .055, 1)
    points = [low.matrix_world @ v.co for v in low.data.vertices]
    lo, up = (Vector([f(p[i] for p in points) for i in range(3)]) for f in (min, max))
    mid, k = (lo + up) / 2, (up - lo).length / 1.45
    for way, watts, size, tint in (((-.5, -1.3, 1.6), 62, .7, (1, .96, .92)), ((1.4, 1, 1), 120, .4, (.42, .74, 1)), ((-1.5, .6, .3), 60, .6, (1, .5, .42)), ((.2, -1.6, -.8), 9, 1.4, (.7, .85, 1))):
        light = bpy.data.objects.new("light", bpy.data.lights.new("light", "AREA"))
        light.data.energy, light.data.size, light.data.color = watts * k * k, size * k, tint
        light.location = mid + Vector(way) * k
        light.rotation_euler = (-Vector(way)).to_track_quat("-Z", "Y").to_euler()
        S.collection.objects.link(light)
    way, roll = VIEWS["lamp" if key == "proptool" else "gun" if up.x - lo.x > up.z - lo.z else "pole"]
    turn = (-Vector(way)).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(radians(roll), 3, "Z")
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    S.collection.objects.link(cam)
    S.camera, cam.data.type = cam, "ORTHO"
    flat = [turn.transposed() @ (p - mid) for p in points]
    x0, x1, y0, y1 = (f(p[i] for p in flat) for i in (0, 1) for f in (min, max))
    cam.data.ortho_scale = max(x1 - x0, y1 - y0) * 1.03
    cam.location = mid + turn @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 3))
    cam.rotation_euler = turn.to_euler()
    S.render.filepath = str(CACHE / "foundry" / f"{key}-2k.png")
    bpy.ops.render.render(write_still=True)
    print("portrait", key, flush=True)
