"""Tower parts that rise from the dark around a Zone: stacked decks, broken strokes, slab, duct, stump and one great mass.

Metres, Z up. Every part stands on the origin. From the checkout root:
blender -b -t 4 --python-exit-code 1 -P scripts/blender/towers.py
Writes public/assets/towers/parts.glb, one mesh per part, flat shaded, no texture. Corner colour: red is the value of the
concrete (0 to 1), green is light (0 or 1), blue is 1. Colours, places and heights come from src/game/view/level/towers.
"""
import random
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

OUT = Path(__file__).resolve().parents[2] / 'public/assets/towers/parts.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)


class Part:
    def __init__(self, name, seed):
        self.name, self.bm, self.rnd = name, bmesh.new(), random.Random(seed)
        self.paint = self.bm.loops.layers.float_color.new('Color')

    def faces(self, points, faces, tone, light=0):
        verts = [self.bm.verts.new(p) for p in points]
        for face in faces:
            f = self.bm.faces.new([verts[i] for i in face])
            for loop in f.loops:
                loop[self.paint] = (tone, light, 1, 1)

    def block(self, x, y, z, w, d, h, tone=.5, light=0, slant=(0, 0)):
        """Box on height z. `slant` tears the top: metres it falls along x and y. No bottom unless it hangs in the air."""
        a, b = w / 2, d / 2
        low = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
        fall = [slant[0] * (sx + 1) / 2 + slant[1] * (sy + 1) / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        top = [(p[0], p[1], z + h - f) for p, f in zip(low, fall)]
        self.faces(low + top, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], tone, light)

    def round(self, x, y, z, r, h, n, tone=.5):
        ring = [(x + r * cos(2 * pi * i / n), y + r * sin(2 * pi * i / n)) for i in range(n)]
        pts = [(*p, z) for p in ring] + [(*p, z + h) for p in ring]
        self.faces(pts, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], tone)

    def done(self):
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        mesh.color_attributes.active_color_index = 0
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(self.name, mesh))
        print(self.name, len(mesh.polygons))


# Decks on a dark core. They overhang by different amounts, so the lit ledges never line up.
p = Part('decks', 11)
p.block(0, 0, 0, 2.7, 2.7, 13, .16)
z = 2.6
while z < 12.2:
    thick = p.rnd.choice((.14, .14, .22, .5, .9))
    w, d = p.rnd.uniform(3, 4), p.rnd.uniform(3, 4)
    p.block(p.rnd.uniform(-.45, .45) * (4.2 - w), p.rnd.uniform(-.45, .45) * (4.2 - d), z, w, d, thick, p.rnd.uniform(.4, .75))
    z += thick + p.rnd.choice((.16, .28, .5, 1.1))
for side, z in ((1, 4.4), (-1, 7.3)):
    p.block(side * 1.7, -side * .7, z, .9, 1.3, 1.5, .3)
p.block(1.37, .5, 5.1, .06, 1.5, .07, 1, 1)
p.done()

# Upright strokes, torn at the top.
p = Part('strokes', 23)
for i in range(19):
    w, d = p.rnd.uniform(.16, .75), p.rnd.uniform(.16, .6)
    x, y = p.rnd.uniform(-1.6, 1.6), p.rnd.uniform(-1.6, 1.6)
    h = p.rnd.uniform(4.2, 13) * (1 - .12 * max(abs(x), abs(y)))
    p.block(x, y, 0, w, d, h, p.rnd.uniform(.18, .8), 0, (p.rnd.uniform(-.7, .7), p.rnd.uniform(0, .5)))
for z in (3.7, 5.9, 8.2):
    p.block(p.rnd.uniform(-.3, .3), p.rnd.uniform(-1, 1), z, 3.1, .16, .2, .55)
p.done()

# One calm slab with two exact gaps and a missing corner.
p = Part('slab', 5)
p.block(-.5, 0, 0, 3, 1.5, 4.3, .5)
p.block(-.5, 0, 4.3, 2.9, 1.4, .1, .1)
p.block(-.5, 0, 4.4, 3, 1.5, 3.2, .56)
p.block(-.5, 0, 7.6, 2.9, 1.4, .1, .1)
p.block(-.8, 0, 7.7, 2.4, 1.5, 5.3, .5, 0, (0, 0))
p.block(1.5, .25, 0, .8, 1, 6.2, .34)
p.block(1.5, .25, 6.4, .8, 1, 1.7, .62)
p.block(.4, -.85, 3, .3, .2, 7.5, .24)
p.done()

# A shaft with collars, held by two risers.
p = Part('duct', 7)
p.round(0, 0, 0, 1.15, 13, 10, .34)
for z, r, h in ((3.4, 1.42, .3), (4.9, 1.3, .16), (5.3, 1.3, .16), (7, 1.5, .5), (9.1, 1.3, .16), (10.6, 1.42, .3)):
    p.round(0, 0, z, r, h, 10, .66)
p.block(1.45, .3, 0, .22, .22, 9.4, .5, 0, (.2, 0))
p.block(1.35, -.35, 0, .16, .16, 7.6, .7, 0, (.1, 0))
p.block(-1.3, .8, 0, .3, .3, 12, .4)
p.done()

# Low stump: torn plates and bars, for places where nothing tall may stand.
p = Part('stump', 31)
for i in range(6):
    a = 2 * pi * i / 6 + p.rnd.uniform(-.3, .3)
    p.block(1.05 * cos(a), 1.05 * sin(a), 0, p.rnd.uniform(.7, 1.6), p.rnd.uniform(.4, 1.1), p.rnd.uniform(3.7, 5.6), p.rnd.uniform(.35, .7), 0, (p.rnd.uniform(-.9, .9), p.rnd.uniform(-.4, .6)))
for i in range(7):
    p.block(p.rnd.uniform(-1.4, 1.4), p.rnd.uniform(-1.4, 1.4), 0, .07, .07, p.rnd.uniform(4.6, 7), .8)
p.block(0, 0, 0, 2.2, 2.2, 3.6, .2)
p.done()

# The mass of a Zone, 16 m wide and 34 m high: two smooth halves with one crack of light, decks on both flanks.
p = Part('mass', 3)
p.block(-3.3, 0, 0, 5.6, 7, 34, .44)
p.block(3.5, .5, 0, 5.4, 6, 31, .38)
p.block(.1, .3, 0, 1.2, 4.6, 33, .06)
for y in (-2.02, 2.62):
    for x in (-.22, .42):
        p.block(x, y, 3.2, .09, .05, 27, 1, 1)
for z in (4.6, 8.2, 11.8, 19, 26.2):
    p.block(-3.3, 0, z, 5.68, 7.08, .09, .12)
    p.block(3.5, .5, z + 1.2, 5.48, 6.08, .09, .12)
for side in (-1, 1):
    z = 3.3
    while z < 24:
        thick = p.rnd.choice((.16, .22, .55, 1.2))
        w = p.rnd.uniform(1.4, 2.9)
        p.block(side * (6 + w / 2), p.rnd.uniform(-1.2, 1.2), z, w, p.rnd.uniform(3, 6), thick, p.rnd.uniform(.4, .8))
        z += thick + p.rnd.choice((.3, .5, .9, 1.7))
    p.block(side * 6.8, 0, 0, 1.6, 2.8, 25, .16)
for i in range(12):
    x = p.rnd.uniform(-6, 6)
    p.block(x, p.rnd.choice((-3.7, 3.7)), 0, p.rnd.uniform(.15, .5), .4, p.rnd.uniform(5, 16), p.rnd.uniform(.2, .7), 0, (p.rnd.uniform(-.5, .5), 0))
p.done()

OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_materials='NONE', export_texcoords=False,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_yup=True, export_animations=False)
print(OUT, OUT.stat().st_size)
