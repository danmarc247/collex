"""Shapes that a plug-in master and its game model share. The master asks for more segments, so both lie on each other."""
from math import cos, pi, sin, sqrt, tau

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def bezier(p, n):
    p = [Vector(q) for q in p]
    return [(1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3] for t in (i / n for i in range(n + 1))]


class Kit:
    def __init__(self):
        self.parts = []

    def add(self, bm, at=(0, 0, 0), rot=(0, 0, 0), smooth=True, name="part"):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        self.parts.append(o)
        return o

    def lathe(self, rings, n, at=(0, 0, 0), rot=(0, 0, 0), top=True, bottom=False, smooth=True, turn=0.0):
        """rings: (z, radius) from bottom to top"""
        bm = bmesh.new()
        loops = [[bm.verts.new((r * cos(tau * i / n + turn), r * sin(tau * i / n + turn), z)) for i in range(n)] for z, r in rings]
        for lo, hi in zip(loops, loops[1:]):
            for i in range(n):
                bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        if top:
            bm.faces.new(loops[-1])
        if bottom:
            bm.faces.new(loops[0][::-1])
        return self.add(bm, at, rot, smooth)

    def shell(self, rings, a0, a1, thick, n, at=(0, 0, 0), squash=1.0):
        """Curved plate from angle a0 to a1 (0 is the front, -Y; left is positive), rings as in lathe."""
        bm = bmesh.new()

        def sheet(inset):
            rows = []
            for z, r in rings:
                row = []
                for i in range(n + 1):
                    a = a0 + (a1 - a0) * i / n
                    row.append(bm.verts.new((-(r - inset) * sin(a), -(r - inset) * cos(a) * squash, z)))
                rows.append(row)
            return rows
        out, inner = sheet(0), sheet(thick)
        m = len(rings)
        for j in range(m - 1):
            for i in range(n):
                bm.faces.new((out[j][i], out[j + 1][i], out[j + 1][i + 1], out[j][i + 1]))
                bm.faces.new((inner[j][i], inner[j][i + 1], inner[j + 1][i + 1], inner[j + 1][i]))
        for i in range(n):
            bm.faces.new((out[0][i], out[0][i + 1], inner[0][i + 1], inner[0][i]))
            bm.faces.new((out[-1][i], inner[-1][i], inner[-1][i + 1], out[-1][i + 1]))
        for j in range(m - 1):
            bm.faces.new((out[j][0], inner[j][0], inner[j + 1][0], out[j + 1][0]))
            bm.faces.new((out[j][n], out[j + 1][n], inner[j + 1][n], inner[j][n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add(bm, at)

    def tube(self, path, radius, m, tip=True, flat=1.0):
        """radius: number or function of 0..1"""
        path = [Vector(p) for p in path]
        n = len(path) - 1
        bm, rows, side = bmesh.new(), [], None
        for i, q in enumerate(path):
            d = (path[min(i + 1, n)] - path[max(i - 1, 0)]).normalized()
            side = (d.orthogonal() if side is None else side - d * side.dot(d)).normalized()
            up = d.cross(side)
            r = radius(i / n) if callable(radius) else radius
            rows.append([bm.verts.new(q + r * (cos(tau * j / m) * side + flat * sin(tau * j / m) * up)) for j in range(m)])
        for a, b in zip(rows, rows[1:]):
            for j in range(m):
                bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
        if tip:
            bm.faces.new(rows[-1])
            bm.faces.new(rows[0][::-1])
        return self.add(bm)

    def box(self, at, size, rot=(0, 0, 0), taper=1.0, bottom=False):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bm.normal_update()
        if not bottom:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.5], context="FACES")
        for v in bm.verts:
            k = taper if v.co.z > 0 else 1
            v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
        return self.add(bm, at, rot, smooth=False)

    def ball(self, at, r, n, m, scale=(1, 1, 1)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=m, radius=r)
        for v in bm.verts:
            v.co = Vector(v.co[i] * scale[i] for i in range(3))
        return self.add(bm, at)

    def spike(self, at, d, start, end, r, m):
        d = Vector(d).normalized()
        s = d.orthogonal().normalized()
        u = d.cross(s)
        bm = bmesh.new()
        ring = [bm.verts.new(d * start + r * (cos(tau * j / m) * s + sin(tau * j / m) * u)) for j in range(m)]
        tip = bm.verts.new(d * end)
        for j in range(m):
            bm.faces.new((ring[j], ring[(j + 1) % m], tip))
        return self.add(bm, at)

    def shard(self, points, thick):
        """A flat splinter: a polygon with a back and rim."""
        p = [Vector(q) for q in points]
        nrm = (p[1] - p[0]).cross(p[2] - p[0]).normalized() * thick
        bm = bmesh.new()
        a, b = [bm.verts.new(q) for q in p], [bm.verts.new(q - nrm) for q in p]
        bm.faces.new(a)
        bm.faces.new(b[::-1])
        for i in range(len(p)):
            k = (i + 1) % len(p)
            bm.faces.new((a[k], a[i], b[i], b[k]))
        return self.add(bm, smooth=False)

    def loft(self, rows, smooth=False, caps=(True, True)):
        """Skin over rows of corners, all with the same number, from the first row to the last."""
        bm = bmesh.new()
        v = [[bm.verts.new(q) for q in row] for row in rows]
        m = len(v[0])
        for a, b in zip(v, v[1:]):
            for j in range(m):
                bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
        for row, wanted in ((v[0], caps[0]), (v[-1], caps[1])):
            if wanted:
                bm.faces.new(row)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.add(bm, smooth=smooth)


def spines(seed, n, low=-.4):
    """Directions and lengths of the spines of a magnetised drop, the same for master and game model."""
    import random
    rnd, golden, out = random.Random(seed), pi * (3 - sqrt(5)), []
    for i in range(n):
        z = 1 - (i + .5) / n * (1 - low)
        q = sqrt(max(0, 1 - z * z))
        a = golden * i + rnd.uniform(-.14, .14)
        out.append(((q * cos(a), q * sin(a), z), rnd.uniform(.35, 1.15)))
    return out
