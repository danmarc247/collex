"""Several machines side by side in one recipe, so that they share one set of pictures.

Metres, Z up, front to -Y. master() and game_models() make the same calls: `b.hi` adds segments, bevels and
everything too small for the game. Used by assets-src/machines/counters.py and devices_*.py.
"""
import random
from math import cos, pi, sin

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

from machine_kit import Kit, bezier


class Build:
    def __init__(self, kit, hi, done, seed):
        self.kit, self.hi, self.done, self.rnd = kit, hi, done, random.Random(seed)

    def loft(self, rows, mat, bevel=.008, caps=(True, True), smooth=True):
        """Skin over closed outlines, bottom to top."""
        rows = [[Vector(p) for p in r] for r in rows]
        bm = bmesh.new()
        loops = [[bm.verts.new(p) for p in r] for r in rows]
        n = len(rows[0])
        for a, c in zip(loops, loops[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], c[(i + 1) % n], c[i]))
        if caps[0]:
            bm.faces.new(loops[0][::-1])
        if caps[1]:
            bm.faces.new(loops[-1])
        if caps == (True, True):
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.done(self.kit.add(bm, smooth=False), mat, bevel)

    def slab(self, outline, y0, y1, mat, at=(0, 0, 0), rot=(0, 0, 0), bevel=.008, shrink=1.0):
        """Outline in x, z (counter-clockwise from the front) between y0 (front) and y1."""
        cx = sum(p[0] for p in outline) / len(outline)
        cz = sum(p[1] for p in outline) / len(outline)
        o = self.loft([[(x, y1, z) for x, z in outline], [(x, y0 + .02, z) for x, z in outline],
                       [(cx + (x - cx) * shrink, y0, cz + (z - cz) * shrink) for x, z in outline]], mat, bevel)
        o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        return o

    def scale(self, w, h, bulge, mat, at, rot=(0, 0, 0), thick=.05, cut=0.0, lip=.02, bevel=.007):
        """A curved shell plate, thicker at its lower lip, that hangs over the one below. cut: a broken corner."""
        nu, nv = (28, 12) if self.hi else (5, 2)
        bm = bmesh.new()

        def point(u, v, inner):
            x, z = (u - .5) * w * (1 - .06 * v), v * h
            if cut and u > .5:
                z = max(z, cut * h * (u - .5) * 2 * (1 - v))
            y = -bulge * sin(pi * min(1, max(0, .08 + .84 * u))) - lip * (1 - v)
            return Vector((x, y + (thick if inner else 0), z))
        out = [[bm.verts.new(point(i / nu, j / nv, False)) for i in range(nu + 1)] for j in range(nv + 1)]
        inn = [[bm.verts.new(point(i / nu, j / nv, True)) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                bm.faces.new((out[j][i], out[j][i + 1], out[j + 1][i + 1], out[j + 1][i]))
                if self.hi:
                    bm.faces.new((inn[j][i], inn[j + 1][i], inn[j + 1][i + 1], inn[j][i + 1]))
        for i in range(nu):
            bm.faces.new((out[0][i], inn[0][i], inn[0][i + 1], out[0][i + 1]))
            bm.faces.new((out[-1][i], out[-1][i + 1], inn[-1][i + 1], inn[-1][i]))
        for j in range(nv):
            bm.faces.new((out[j][0], out[j + 1][0], inn[j + 1][0], inn[j][0]))
            bm.faces.new((out[j][-1], inn[j][-1], inn[j + 1][-1], out[j + 1][-1]))
        o = self.done(self.kit.add(bm), mat, bevel)
        o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        return o

    def tube(self, p, r, mat, steps=5, m=5, ribs=0):
        path = bezier(p, 60 if self.hi else steps) if len(p) == 4 else [Vector(q) for q in p]
        f = (lambda t: r * (.92 + .1 * abs(cos(t * ribs * pi)))) if self.hi and ribs else r
        return self.done(self.kit.tube(path, f, 20 if self.hi else m, tip=len(p) != 4), mat)

    def drum(self, rings, mat, at=(0, 0, 0), rot=(0, 0, 0), n=12, bevel=.004, bottom=False):
        return self.done(self.kit.lathe(rings, 64 if self.hi else n, at, rot, bottom=bottom), mat, bevel)

    def glow(self, outline, y, mat, at=(0, 0, 0), rot=(0, 0, 0)):
        return self.slab(outline, y - .008, y + .01, mat, at, rot, 0)


def rect(x0, z0, x1, z1, c=0.0):
    """A rectangle whose corners are cut by c."""
    if not c:
        return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    return [(x0 + c, z0), (x1 - c, z0), (x1, z0 + c), (x1, z1 - c), (x1 - c, z1), (x0 + c, z1), (x0, z1 - c), (x0, z0 + c)]


def master(run, seed, modules, finishes, models, step):
    """finishes: key, "<role>:<tile>", colour, metalness, roughness, light. models: functions of a Build."""
    from generators import settings
    from studio import finish
    ops, c, kit = bpy.ops, bpy.context, Kit()

    def lin(h):
        return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in ((h >> s & 255) / 255 for s in (16, 8, 0)))
    mats = {k: finish(name, lin(rgb), m, r, g) for k, name, rgb, m, r, g in finishes}

    def done(o, m, bevel=0.0):
        o.data.materials.clear()
        o.data.materials.append(mats[m])
        if bevel:
            v = o.modifiers.new("bevel", "BEVEL")
            v.width, v.segments, v.limit_method, v.angle_limit = bevel, 3, "ANGLE", .6
            o.modifiers.new("normals", "WEIGHTED_NORMAL")
        return o

    def made(fn):
        before = set(c.scene.objects)
        fn()
        return sorted(set(c.scene.objects) - before, key=lambda o: o.name)

    b = Build(kit, True, done, seed)
    head, = made(lambda: run(ops.mesh.bolt_add, bf_Head_Type="bf_Head_Hex", bf_Bit_Type="bf_Bit_None", bf_Thread_Length=3, bf_Shank_Length=0, bf_Div_Count=24))
    size = max(head.dimensions.x, 1e-6)

    def bolt(at, r, rot=(pi / 2, 0, 0)):
        o = head.copy()
        c.collection.objects.link(o)
        done(o, "metal")
        o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(2 * r / size, 4)
    b.bolt = bolt

    def greebles(w, d, nx, ny, low, high, place):
        def go():
            ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1)
            c.object.scale = (w, d, 1)
            ops.object.transform_apply(scale=True)
            cls = modules["discombobulator"].mesh_discombobulator.VIEW3D_OT_tools_discombobulate
            cls.DISC_doodads = c.scene.discombobulator.DISC_doodads
            run(ops.discombobulate.ops, minHeight=low, maxHeight=high, minTaper=.04, maxTaper=.2)
        for o in made(go):
            mw = o.matrix_world.copy()
            for v in o.data.vertices:
                p = mw @ v.co
                v.co = place(p.x, p.y, p.z)
            o.matrix_world = Matrix.Identity(4)
            done(o, "second", .002)
            for m in ("ink", "metal"):
                o.data.materials.append(mats[m])
            for p in o.data.polygons:
                p.material_index = (0, 1, 0, 1, 0, 0, 0, 2)[(p.index // 5) % 8]
    b.greebles = greebles

    def strands(at, way, n, length):
        """A cut end: bare wires."""
        at, way = Vector(at), Vector(way).normalized()
        for i in range(n):
            v = (way + Vector([b.rnd.uniform(-.8, .8) for _ in range(3)])).normalized()
            done(kit.tube([at, at + way * length * 3, at + (way + v) * length * 5], .0035, 6), "metal")
    b.strands = strands

    def gears(at, r):
        for o in made(lambda: run(ops.mech.add_gear, teeth=17, module=.1, thickness=.32, bore=.5)):
            k = 2 * r / max(o.dimensions.x, o.dimensions.y, 1e-6)
            done(o, "metal", .001)
            o.matrix_world = Matrix.Translation(at) @ Euler((.2, .1, 0)).to_matrix().to_4x4() @ Matrix.Scale(k, 4)
    b.gears = gears

    def comb(at, w, h, rot=(0, 0, 0)):
        """A honeycomb vent, upright, in front of a dark hole."""
        o, = made(lambda: run(ops.mesh.honeycomb_add, rows=max(3, round(h / .034)), cols=max(3, round(w / .038)), diam=.036, edge=.008))
        mid = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        for v in o.data.vertices:
            p = v.co - mid
            v.co = (p.x, 0, p.y)
        done(o, "metal")
        o.modifiers.new("solid", "SOLIDIFY").thickness = .014
        o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        b.slab(rect(-w / 2, -h / 2, w / 2, h / 2), .008, .03, "ink", at, rot, .002)
    b.comb = comb

    def wound(host, seed):
        """Thin cable wound around a hose."""
        ops.object.select_all(action="DESELECT")
        host.select_set(True)
        c.view_layer.objects.active = host
        with modules["tech_cables"].props.Suspended():
            settings(host.tc_system, seed=seed, count=6, enabled=True)
            settings(host.tc_system.style, radius=.0045, strands=3, length=1.2, angle=.7, sides=6, smooth=1, twist=.1)
        for i, o in enumerate(made(lambda: run(ops.tech_cables.generate))):
            o.data.materials.clear()
            o.data.materials.append(mats[("rubber", "second", "metal")[i % 3]])
    b.wound = wound

    for i, fn in enumerate(models):
        for o in made(lambda: fn(b)):
            o.matrix_world = Matrix.Translation((step * i, 0, 0)) @ o.matrix_world
    bpy.data.objects.remove(head, do_unlink=True)
    for o in c.scene.objects:
        o["machine"] = 1


def game_models(kit, models, step, seed):
    """The models the game draws. The master is baked onto them."""
    b = Build(kit, False, lambda o, m, bevel=0.0: o, seed)
    b.bolt = b.greebles = b.strands = b.gears = b.comb = b.wound = lambda *a, **k: None
    for i, fn in enumerate(models):
        first = len(kit.parts)
        fn(b)
        faces = 0
        for o in kit.parts[first:]:
            o.matrix_world = Matrix.Translation((step * i, 0, 0)) @ o.matrix_world
            faces += sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(fn.__name__, faces, "triangles", flush=True)
