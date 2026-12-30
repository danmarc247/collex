"""Quick picture of parts of a kit in the colours of a Zone, on the processor.

blender -b -t 8 -P scripts/blender/kit/look.py -- <kit> <out.png> <zone> <name[:sx,sy,sz]>... [--before old.kit] [--pitch 30] [--yaw 30]
"""
import json
import re
import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]


def option(name, default=None):
    if name not in args:
        return default
    i = args.index(name)
    value = args[i + 1]
    del args[i:i + 2]
    return value


before, pitch, yaw = option('--before'), radians(float(option('--pitch', 32))), radians(float(option('--yaw', 28)))
kit, out, zone, *names = args
text = (Path(__file__).resolve().parents[3] / 'src/game/view/level/harmony/zonePalettes.ts').read_text()
base, second, metal, accent, light, ink = (int(v, 16) for v in re.search(zone + r': (?:dark|pale)\(([^)]*)\)', text)[1].split(','))
ROLE = {'Parkerised': base, 'Phosphate': second, 'Nickel': metal, 'Anodised': ink, 'Woven': ink, 'Safety': accent, 'Vitroceramic': base, 'Coated glass': ink, 'Carbon glass': ink}
lin = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
rgb = lambda h: tuple(lin((h >> s & 255) / 255) for s in (16, 8, 0))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine, sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = 'CYCLES', 'CPU', 8, True
sc.view_settings.view_transform = 'AgX'
sc.world = bpy.data.worlds.new('w')
sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.30, .36, .44, 1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value = .35
mats = {}


def material(finish, paint):
    if finish in mats:
        return mats[finish]
    m = mats[finish] = bpy.data.materials.new(finish)
    m.use_nodes = True
    t, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
    c = rgb(light if paint[1] else ROLE.get(finish, paint[0]))
    a = t.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'shade'
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value, mix.inputs[7].default_value = (0, 0, 0, 1), (*c, 1)
    t.links.new(a.outputs['Fac'], mix.inputs[0])
    t.links.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = max(.2, paint[2]), paint[3] * .8
    if paint[1]:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*c, 1), 2.2
    return m


def model(doc, name, at):
    size = 0
    for id_, finish, x, y, z, a, digits in doc['models'][name]:
        mesh = doc['meshes'][id_]
        v, f = mesh[0], doc['faces'][mesh[1]]
        pts = []
        for i in range(0, len(v), 3):
            u, w = v[i] / 10, v[i + 1] / 10
            pts.append(((x + cos(a) * u - sin(a) * w) / 1000, -(z + v[i + 2] / 10) / 1000, (y + sin(a) * u + cos(a) * w) / 1000))
        me = bpy.data.meshes.new(name)
        me.from_pydata(pts, [], [f[i:i + 3] for i in range(0, len(f), 3)])
        s = me.attributes.new('shade', 'FLOAT', 'POINT')
        s.data.foreach_set('value', [1 - .052 * int(d, 16) for d in digits])
        me.materials.append(material(finish, doc['paint'][finish]))
        o = bpy.data.objects.new(name, me)
        o.location = at
        sc.collection.objects.link(o)
        if len(mesh) > 2:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=radians(38))
        size = max(size, max(max(abs(c) for c in p) for p in pts))
        global tris
        tris += len(f) // 3
    return size


x = 0
centre = []
for doc in [json.load(open(p)) for p in (before, kit) if p]:
    for name in names:
        tris = 0
        s = model(doc, name, (0, 0, 0))
        obs = [o for o in sc.objects if o.name.split('.')[0] == name and 'placed' not in o]
        lo = [min(min(c[k] for c in o.bound_box) for o in obs) for k in range(3)]
        hi = [max(max(c[k] for c in o.bound_box) for o in obs) for k in range(3)]
        for o in obs:
            o['placed'] = 1
            o.location = (x - lo[0], 0, max(0, -lo[2]))
        x += (hi[0] - lo[0]) + .35 * max(hi[2] - lo[2], hi[0] - lo[0])
        centre.append(((hi[2] - lo[2]) + max(0, -lo[2]) * 0, hi[1] - lo[1]))
        print(name, tris, 'triangles', [round(v, 3) for v in lo], [round(v, 3) for v in hi])
high = max(c[0] for c in centre)
deep = max(c[1] for c in centre)
bpy.ops.mesh.primitive_plane_add(size=90)
g = bpy.data.materials.new('ground')
g.use_nodes = True
p = g.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value, p.inputs['Roughness'].default_value = (.03, .032, .036, 1), .35
bpy.context.object.data.materials.append(g)
wide = x + .2 * high
for kind, energy, colour, rot in (('SUN', 2.6, (.85, .92, 1), (.65, .15, .6)), ('SUN', 1.2, rgb(light), (1.25, 0, -2.3)), ('SUN', .8, rgb(accent), (1.3, 0, 1.9))):
    d = bpy.data.lights.new('l', kind)
    d.energy, d.color, d.angle = energy, colour, .15
    o = bpy.data.objects.new('l', d)
    o.rotation_euler = rot
    sc.collection.objects.link(o)
aim = Vector((x * .47, 0, high * .45))
d = Vector((sin(yaw) * cos(pitch), -cos(yaw) * cos(pitch), sin(pitch)))
cam = bpy.data.cameras.new('c')
cam.type = 'ORTHO'
tall = high * cos(pitch) + (deep + x * sin(yaw)) * sin(pitch)
span = x * cos(yaw) + deep * sin(yaw)
ratio = max(.35, min(1.2, tall * 1.12 / span))
sc.render.resolution_x, sc.render.resolution_y = 1300, int(1300 * ratio)
cam.ortho_scale = max(span, tall / ratio) * 1.04
co = bpy.data.objects.new('c', cam)
co.location = aim + d * 40
co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
sc.collection.objects.link(co)
sc.camera = co
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
