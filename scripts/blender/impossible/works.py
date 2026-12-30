"""Sculpted detail for the master: raised panels that follow a hull, and strips of machinery on or sunk into a face.

Nothing here stands out more than a few thousandths of a metre: it is baked onto the model the game draws.
"""
import random
from contextlib import contextmanager
from math import cos, pi, sin, tau

import bmesh
from bench import curve
from mathutils import Matrix, Vector


class Works:
    """Part of Kit."""

    @contextmanager
    def face(self, at, along, out):
        """Local axes on a face: x along, y outwards, z across."""
        d = Vector(along).normalized()
        n = (Vector(out) - d * d.dot(Vector(out))).normalized()
        with self.placed(at, Matrix((d, n, d.cross(n))).transposed()):
            yield

    def hull(self, paint, sections, n=10, steps=5, plates=(), raise_by=2.4, plate_paint=None, sides=(1, -1), axis="x", bevel=1.6, cuts=(), reach=90):
        """A loft with raised panels that follow its curve. plates: outlines in the side view, seen along z."""
        body = self.loft(paint, sections, n, steps, axis=axis, bevel=bevel, cuts=cuts)
        if not self.hi:
            return body
        fat = [(a, c1, c2, r1 + raise_by, r2 + raise_by, p) for a, c1, c2, r1, r2, p in sections]
        for line in plates:
            for s in sides:
                area = self.cutter(lambda: self.plate("rubber", line, s * 2, s * reach, edge=0.01))
                skin = self.loft(plate_paint or paint, fat, n, steps, axis=axis)
                m = skin.modifiers.new("area", "BOOLEAN")
                m.operation, m.object, m.solver = "INTERSECT", area[0], "EXACT"
                m = skin.modifiers.new("edge", "BEVEL")
                m.width, m.segments, m.limit_method, m.angle_limit = .7, 2, "ANGLE", .7
        return body

    def trench(self, a, b, out, wide, deep=6):
        """Cutter for a channel from a to b in the face that looks towards `out`."""
        def go():
            p, q = Vector(a), Vector(b)
            with self.face((p + q) / 2, q - p, out):
                self.box("rubber", (0, 0, 0), ((q - p).length, deep * 2, wide), 0)
        return self.cutter(go)

    def hose(self, paint, points, r, rings=0):
        """Thin hose of few triangles. rings: how many notches it has."""
        steps = max(8, rings * 3)
        path = curve(points, steps) if len(points) > 2 else [Vector(points[0]).lerp(Vector(points[1]), i / steps) for i in range(steps + 1)]
        bm, loops = bmesh.new(), []
        for i, p in enumerate(path):
            d = (path[min(i + 1, steps)] - path[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((0, 1, 0))).normalized()
            v, s = d.cross(u), r * (.78 if rings and i % 3 == 0 else 1)
            loops.append([bm.verts.new(p + (u * cos(tau * j / 9) + v * sin(tau * j / 9)) * s) for j in range(9)])
        self._skin(bm, loops)
        return self.add(bm, paint)

    def works(self, a, b, out, wide, high=5, seed=1, paints=("steel", "iron", "rib"), sink=0.0, dense=1.0):
        """Machinery from a to b on the face that looks towards `out`. sink: how deep its floor lies."""
        if not self.hi:
            return
        rnd = random.Random(seed)
        p, q = Vector(a), Vector(b)
        L = (q - p).length
        with self.face(p, q - p, out):
            x, last, y = 0.0, "", -sink
            while x < L - 6:
                kind = rnd.choice([k for k in ("vent", "lid", "coil", "studs", "ribs", "hoses", "gap") if k != last])
                last, long = kind, min(L - x, rnd.uniform(.5, 1.25) * max(wide, 20) / dense)
                m, w = x + long / 2, wide * .86
                if kind == "vent":
                    k = max(2, int(long / 5.5))
                    for i in range(k):
                        self.box(paints[1], (x + (i + .5) * long / k, y + high * .4, 0), (long / k * .5, high, w), .5, (0, 0, .5))
                    for s in (1, -1):
                        self.box(paints[0], (m, y + high * .5, s * w * .48), (long, high, w * .07), .5)
                elif kind == "lid":
                    self.box(paints[1], (m, y + high * .35, 0), (long * .92, high * .7, w), 1.2)
                    self.box(paints[2], (m, y + high * .72, w * .1), (long * .5, high * .3, w * .42), .7)
                    for i in (-1, 1):
                        for j in (-1, 1):
                            self.screw((m + i * long * .37, y + high * .7, j * w * .37), min(2.6, w * .09), "y")
                elif kind == "coil":
                    r = min(w * .3, high * .9)
                    self.hose(paints[0], [(x + 1, y + r * .5, 0), (x + long - 1, y + r * .5, 0)], r, int(long / 3.4))
                    for i in (.06, .94):
                        self.box(paints[1], (x + long * i, y + r * .5, 0), (3, r * 2.1, r * 2.6), .5)
                elif kind == "studs":
                    k = max(2, int(long / 9))
                    for i in range(k):
                        for j in (-1, 1):
                            self.lathe(paints[0], (x + (i + .5) * long / k, y, j * w * .24), [(-1, 3.1), (high * .45, 3.1), (high * .7, 2.2), (high * .7, 1.1), (high * .3, 1)], 2, "y")
                elif kind == "ribs":
                    k = max(3, int(long / 4.6))
                    for i in range(k):
                        t = (i + .5) / k
                        self.hose(paints[2], [(x + t * long, y - 1, -w * .47), (x + t * long + 3, y + high * (.7 + .3 * rnd.random()), 0), (x + t * long, y - 1, w * .47)], 1.9)
                elif kind == "hoses":
                    for j in range(3):
                        z = (j - 1) * w * .28
                        self.hose(paints[2] if j != 1 else paints[0], [(x - 1, y + .8, z), (x + long * .3, y + high * .6, z + rnd.uniform(-1, 1) * w * .1), (x + long * .7, y + high * .5, -z * .6), (x + long + 1, y + .8, -z)], min(2.4, w * .1), int(long / 2.6) if j == 1 else 0)
                x += long + 1.5

    def nicks(self, a, b, out, count, size=5, seed=4):
        """Cutters: bites out of an edge from a to b."""
        rnd = random.Random(seed)

        def go():
            for _ in range(count):
                p = Vector(a).lerp(Vector(b), rnd.random())
                s = size * rnd.uniform(.4, 1.3)
                self.box("rubber", p, (s * rnd.uniform(1, 2.6), s, s), 0, [rnd.uniform(0, pi) for _ in range(3)])
        return self.cutter(go)

    def girder(self, paint, a, b, wide, high, up, seed=1, edge=3, taper=1.0, sink=6, ends=.14, lit=False):
        """Straight bar with machinery sunk into its two broad faces and bites out of its edges.
        high: along `up`; wide: across it, from one worked face to the other. lit: a line of light along one worked face."""
        p, q = Vector(a), Vector(b)
        d = (q - p).normalized()
        u = (Vector(up) - d * d.dot(Vector(up))).normalized()
        v, cuts = d.cross(u), []
        for s in (1, -1):
            cuts += self.trench(p.lerp(q, ends) + v * s * wide / 2, p.lerp(q, 1 - ends) + v * s * wide / 2, v * s, high * .5 * taper, sink)
            cuts += self.nicks(p + (v * s * wide + u * high) / 2, q + (v * s * wide + u * high) / 2, u, 5, min(8, high * .2), seed + s)
        self.beam(paint, p, q, wide, high, u, edge, taper, cuts)
        for s in (1, -1):
            self.works(p.lerp(q, ends + .01) + v * s * wide / 2, p.lerp(q, .99 - ends) + v * s * wide / 2, v * s, high * .43 * taper, sink, seed + 2 + s, sink=sink)
        if lit:
            self.beam(self.light, p.lerp(q, ends) - u * high * .5, p.lerp(q, 1 - ends) - u * high * .5, wide * .3, 5, u, 0)
