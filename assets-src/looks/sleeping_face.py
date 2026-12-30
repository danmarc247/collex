"""Sleeping face: a calm newly made adult face, warm light from one side and cold from the other, rows dragged into dots, edges lost.
Nobody is portrayed: the head is the neutral CC0 body of the MPFB plug-in.

blender -b -t 10 -P assets-src/looks/sleeping_face.py -- <out dir> [scale]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from mathutils.bvhtree import BVHTree

reset()
rng = np.random.default_rng(9)
U = "expression/units/caucasian/"
body = human(.38, [(U + "eye-left-closure", 1.), (U + "eye-right-closure", 1.), (U + "eyebrows-left-up", .3), (U + "eyebrows-right-up", .3)])
co = crown(body)
eye = float(MARKS["joint-l-eye"][:, 2].mean())
lips = body.vertex_groups["lips"].index
inside = {v.index for v in body.data.vertices if any(g.group == lips and g.weight > .4 for g in v.groups)}


def flesh(name, color, rough, coat):
    m = material(name, color, rough, Subsurface_Weight=.22, Subsurface_Scale=.006, Coat_Weight=coat, Coat_Roughness=.28)
    m.node_tree.nodes["Principled BSDF"].inputs["Subsurface Radius"].default_value = (1, .35, .2)
    return m


body.data.materials.append(bump(bump(flesh("Skin", 0xb88a78, .44, .12), 420, .22, 3, kind="ShaderNodeTexVoronoi", distance=.0012), 90, .16, 6, distance=.002))
body.data.materials.append(bump(flesh("Lips", 0xa85a5a, .3, .45), 260, .5, 3, (1.6, 1, .16), distance=.0016))
for p in body.data.polygons:
    p.material_index = int(all(v in inside for v in p.vertices))
sub = body.modifiers.new("Smooth", "SUBSURF")
sub.levels = sub.render_levels = 3
bpy.context.view_layer.update()
real = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
bvh = BVHTree.FromPolygons([v.co.copy() for v in real.vertices], [tuple(p.vertices) for p in real.polygons])


def on(x, z):
    h = bvh.ray_cast(Vector((float(x), -1, float(z))), Vector((0, 1, 0)))
    return np.array(h[0]) if h[0] is not None else None


hair = material("Hair", 0x0a0608, .4)
brow, lash = [], []
for s in (-1, 1):
    for _ in range(330):
        t = rng.random() ** .9
        x = .0135 + .040 * t
        z = eye + .0205 + .0085 * np.sin(np.pi * min(1, t * 1.06) ** 1.3) - .004 * t + rng.normal() * .0015 * (1.15 - .8 * t)
        p = on(s * x, z)
        if p is None:
            continue
        up, out, n = 1.1 - 1.35 * t, .35 + .8 * t, rng.uniform(.0045, .0085)
        way = np.array((s * out, 0, up)) / np.hypot(out, up)
        line = [(p + np.array((0, -.0004, 0)), 1)]
        for k in (.35, .7, 1):
            q = on(*(p + way * n * k + np.array((0, 0, -.0018 * k * k)))[[0, 2]])
            if q is not None:
                line.append((q + np.array((0, -.0008 - .0008 * k, 0)), 1 - .85 * k))
        if len(line) > 2:
            brow.append(line)
    # Lashes grow from the closed edge of the upper lid.
    m = MARKS["helper-%s-eyelashes-2" % ("l" if s > 0 else "r")]
    m = m[np.argsort(m[:, 0])]
    bins = np.array_split(m, 13)
    root = np.array([b[np.argmax(b[:, 1])] for b in bins])
    for _ in range(150):
        x = rng.uniform(root[0, 0], root[-1, 0])
        z = np.interp(x, root[:, 0], root[:, 2])
        p = on(x, z)
        if p is None:
            continue
        far = (abs(x) - .031) / .017
        n = rng.uniform(.006, .0095) * (1 + .25 * far)
        lash.append([(p + np.array((s * far * n * .55 * k, -n * .62 * k, -n * (.75 * k - .42 * k * k))), 1 - .85 * k) for k in np.linspace(0, 1, 7)])
curves("Brow", brow, .00016, hair, 1)
curves("Lashes", lash, .00026, hair, 1)
mid = np.array((0, -.12, eye - .040))
lamp((-.26, -.50, eye - .30), mid, 0xff8a3a, 2.6, .10)
lamp((-.55, -.25, eye + .16), mid, 0xff2a80, 1.7, .18)
lamp((.48, -.24, eye - .10), mid, 0x2a5cff, 3.4, .14)
lamp((.16, -.55, eye - .36), mid, 0x3ab0ff, .5, .08)
lamp((.05, -.45, eye + .42), mid, 0x9a40ff, .8, .2)
camera((.0, -.86, eye - .125), (.0, -.12, eye - .036), 158)
img = shoot("sleeping_face", 1440, 1440, 110, 5)
s = Signal(img, 17, 1440)
s.i *= 1.15
X, Y = s.x / s.w - .5, s.y / s.h - .5
# The picture ends in ragged rows long before the frame does.
row = np.repeat(s.r.normal(size=s.h // 3 + 2), 3)[:s.h, None]
slow = s.blur(s.r.normal(size=(s.h, s.w)).astype(F), 60, 10)
slow /= slow.std()
edge = np.abs(X) / .41 + .035 * row + .11 * slow
low = np.clip(Y - .22, 0, 1) * 1.6
s.i *= np.clip((1 - edge - low) * 3.2, 0, 1)[..., None]
s.bloom(.18, (5, 24, 80), .55)
w = s.weak((.10, .035, .9), (.22, .03, .5), (.36, .012, .4), (.52, .05, .8), (.70, .012, .8), (.80, .04, .7))
lit = np.clip(s.blur(s.lum(), 14, 2) * 3, 0, 1)
rim_ = np.exp(-((np.abs(X) - .36) / .11) ** 2)
s.drag(((s.r.random((s.h // 4 + 1, s.w // 60 + 1)) < .16).repeat(4, 0).repeat(60, 1)[:s.h, :s.w] * (np.abs(X) > .16) * (X > 0)).astype(F), s.r.uniform(20, 240, s.h), 1, .7)
s.drag(((s.r.random((s.h // 4 + 1, s.w // 60 + 1)) < .16).repeat(4, 0).repeat(60, 1)[:s.h, :s.w] * (np.abs(X) > .16) * (X < 0)).astype(F), s.r.uniform(20, 240, s.h), -1, .7)
s.segments(190, rim_ * (.25 + w[:, None]) * (Y < .38), ((60, 420), (3, 26)), .85, 5)
s.segments(46, (np.abs(X) < .3) * (.05 + w[:, None]) * (np.abs(Y + .165) > .035), ((60, 320), (2, 7)), .8, 5)
s.panels(16, w, 70, ((.05, .3), (.003, .016)))
s.roll(s.bands(3, 12, .22) * (1 + 14 * w))
s.split(1 + 3.5 * w)
s.beads([.705, .708, .883, .895], [lin(0xe8f4ff), lin(0xffb090)], .2, .75, .7, .5)
s.weave(3, .10, False)
s.vignette(.6)
s.grain(.035)
save(s.i, "sleeping_face")
