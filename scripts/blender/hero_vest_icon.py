"""The picture of the vest in the bag: ~/.cache/collex/foundry/chest-2k.png, which inventory-atlas.sh packs.

    blender -b -t 8 --python-exit-code 1 -P scripts/blender/hero_vest_icon.py

It draws what hero_vest.py left in ~/.cache/collex/hero/vest.json."""
import json
from pathlib import Path

import bpy
from mathutils import Vector

HOME = Path.home() / ".cache/collex"


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04 else ((c + 0.055) / 1.055) ** 2.4


def material(name, rgb, light, rough, metal):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree, link = m.node_tree, m.node_tree.links.new
    out = tree.nodes["Principled BSDF"]
    base = [linear(rgb >> s & 255) for s in (16, 8, 0)]
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 9
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    for stop, at, k in zip(ramp.color_ramp.elements, (0.36, 0.66), (0.55, 1.25)):
        stop.position = at
        stop.color = (*(min(1, c * k) for c in base), 1)
    place = tree.nodes.new("ShaderNodeTexCoord")
    link(place.outputs["Object"], noise.inputs["Vector"])
    link(noise.outputs["Fac"], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], out.inputs["Base Color"])
    weave = tree.nodes.new("ShaderNodeTexNoise")
    weave.inputs["Scale"].default_value = 420 if metal < 0.2 else 60
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35 if metal < 0.2 else 0.1
    bump.inputs["Distance"].default_value = 0.001
    link(place.outputs["Object"], weave.inputs["Vector"])
    link(weave.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], out.inputs["Normal"])
    out.inputs["Roughness"].default_value = rough
    out.inputs["Metallic"].default_value = metal
    if light:
        out.inputs["Emission Color"].default_value = (*base, 1)
        out.inputs["Emission Strength"].default_value = light * 2
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for name, *paint, verts, faces in json.loads((HOME / "hero/vest.json").read_text()):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x / 1000, -z / 1000, y / 1000 - 1.27) for x, y, z in verts], [], faces)
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=0.7)
    mesh.materials.append(material(name, *paint))
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def aim(thing, place, at=(0, 0, 0)):
    thing.location = place
    thing.rotation_euler = (Vector(at) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)


for place, power, tint, size in (((1.2, -1.8, 1.9), 85, (1, 0.97, 0.92), 0.8), ((-1.7, 0.7, 1.0), 60, (0.7, 0.85, 1), 0.7), ((-1.3, -1.8, 0.1), 28, (0.8, 0.88, 1), 1.4)):
    lamp = bpy.data.lights.new("lamp", "AREA")
    lamp.energy, lamp.color, lamp.size = power, tint, size
    aim(bpy.data.objects.new("lamp", lamp), place)
camera = bpy.data.cameras.new("camera")
camera.type, camera.ortho_scale = "ORTHO", 0.47
scene.camera = bpy.data.objects.new("camera", camera)
aim(scene.camera, (-0.75, -1.9, 0.55))
world = scene.world = bpy.data.worlds.new("world")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.12, 0.135, 0.16, 1)
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = 48, True
scene.render.resolution_x = scene.render.resolution_y = 768
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = 0.7
scene.render.filepath = str(HOME / "foundry/chest-2k.png")
bpy.ops.render.render(write_still=True)
