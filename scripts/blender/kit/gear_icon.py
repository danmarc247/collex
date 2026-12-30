"""Pictures of the worn pieces in the bag: ~/.cache/collex/foundry/<name>-2k.png, packed by inventory-atlas.sh.

blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/gear_icon.py -- [name]...
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import gear  # noqa: E402,F401
from bench import MODELS  # noqa: E402
from mathutils import Vector  # noqa: E402
from paints import PAINTS  # noqa: E402

# Where the camera stands, seen from the piece.
VIEWS = {'head': (.9, -1.5, .7), 'gloves': (.5, -1.8, .5), 'boots': (-.7, -1.8, .3), 'lanyard': (-.4, -1.9, .3)}
names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def linear(c):
    c /= 255
    return c / 12.92 if c <= .04 else ((c + .055) / 1.055) ** 2.4


def material(finish):
    _, rgb, light, rough, metal = PAINTS[finish]
    m = bpy.data.materials.new(finish)
    m.use_nodes = True
    tree, link = m.node_tree, m.node_tree.links.new
    out = tree.nodes['Principled BSDF']
    base = [linear(rgb >> s & 255) for s in (16, 8, 0)]
    def node(kind, **inputs):
        n = tree.nodes.new('ShaderNode' + kind)
        for key, value in inputs.items():
            n.inputs[key].default_value = value
        return n

    def ramp(source, low, high, dark, bright):
        r = node('MapRange')
        for i, v in enumerate((low, high, dark, bright), 1):
            r.inputs[i].default_value = v
        link(source, r.inputs[0])
        return r.outputs[0]

    place = node('TexCoord').outputs['Object']
    # Dirt runs down in streaks, grime sits in patches, fine scratches lie across.
    noises = []
    for scale, stretch in ((9, (1, 1, .16)), (5, (1, 1, 1)), (60, (.12, 1, 1))):
        spread = node('VectorMath')
        spread.operation, spread.inputs[1].default_value = 'MULTIPLY', stretch
        link(place, spread.inputs[0])
        noise = node('TexNoise', Scale=scale, Detail=12, Roughness=.68)
        link(spread.outputs[0], noise.inputs['Vector'])
        noises.append(noise.outputs['Fac'])
    value = ramp(noises[0], .4, .62, .38, .95)
    for source, low, high, dark, bright in ((noises[1], .42, .56, .5, 1), (noises[2], .66, .7, 1, 2.1)):
        both = node('Math')
        both.operation = 'MULTIPLY'
        link(value, both.inputs[0])
        link(ramp(source, low, high, dark, bright), both.inputs[1])
        value = both.outputs[0]
    tint = node('VectorMath')
    tint.operation, tint.inputs[0].default_value = 'SCALE', base
    link(value, tint.inputs['Scale'])
    if not light:
        link(tint.outputs[0], out.inputs['Base Color'])
        bump = node('Bump', Strength=.5, Distance=.004)
        link(noises[2], bump.inputs['Height'])
        link(bump.outputs[0], out.inputs['Normal'])
    out.inputs['Roughness'].default_value, out.inputs['Metallic'].default_value = rough * .85, metal
    if light:
        out.inputs['Emission Color'].default_value, out.inputs['Emission Strength'].default_value = (*base, 1), max(.6, light) * 1.6
    return m


for name in names or VIEWS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, paint, points = bpy.context.scene, {}, []

    def aim(thing, spot, at_=(0, 0, 0)):
        thing.location = spot
        thing.rotation_euler = (Vector(at_) - Vector(spot)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(thing)  # noqa: B023
    every = [v for p in MODELS[name] for v in p.verts]
    mid = Vector([(min(v[k] for v in every) + max(v[k] for v in every)) / 2 for k in range(3)])
    size = max(max(v[k] for v in every) - min(v[k] for v in every) for k in range(3))
    for p in MODELS[name]:
        mesh = bpy.data.meshes.new(p.finish)
        verts = [(v - mid) / size for v in p.verts]
        mesh.from_pydata([(v.x, -v.z, v.y) for v in verts], [], p.faces)
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=.6)
        mesh.materials.append(paint.setdefault(p.finish, material(p.finish) if p.finish not in paint else None) or paint[p.finish])
        o = bpy.data.objects.new(p.finish, mesh)
        edge = o.modifiers.new('edge', 'BEVEL')
        edge.width, edge.segments, edge.limit_method = .006, 2, 'ANGLE'
        scene.collection.objects.link(o)
    for spot, power, tint, wide in (((1.6, -2.4, 2.6), 170, (1, .97, .92), 1), ((-2.4, 1, 1.4), 120, (.7, .85, 1), 1), ((-1.7, -2.4, .2), 60, (.8, .88, 1), 2)):
        lamp = bpy.data.lights.new('lamp', 'AREA')
        lamp.energy, lamp.color, lamp.size = power, tint, wide
        aim(bpy.data.objects.new('lamp', lamp), spot)
    camera = bpy.data.cameras.new('camera')
    camera.type, camera.ortho_scale = 'ORTHO', 1.22
    scene.camera = bpy.data.objects.new('camera', camera)
    aim(scene.camera, Vector(VIEWS[name]) * 2)
    world = scene.world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.12, .135, .16, 1)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = 48, True
    scene.render.resolution_x = scene.render.resolution_y = 512
    scene.render.film_transparent = True
    scene.view_settings.view_transform, scene.view_settings.exposure = 'AgX', .7
    scene.render.filepath = str(Path.home() / '.cache/collex/foundry' / (name + '-2k.png'))
    bpy.ops.render.render(write_still=True)
