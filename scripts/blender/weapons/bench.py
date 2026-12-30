"""Shapes for held weapons and machines. Thousandths of a metre in game axes: +x muzzle, +y up, +z right side.

One recipe builds both versions. `b.hi` is true for the master: more segments, rounded edges, cuts, screws,
cables. The game version keeps the same outline with few triangles, and the master is baked onto it.
"""
import random
from math import ceil, copysign, cos, hypot, pi, sin, tau

import bmesh
import bpy
from mathutils import Matrix, Vector

# Colours are entries of MAIN_PALETTE (src/game/view/level/harmony/zonePalettes.ts), or darker ones of the same hue.
# role: colour, tile of assets-src/materials (None: plain), roughness, metal, light
PAINTS = {
    "shell": (0x3B4046, "painted", .32, .5, 0),
    "plate": (0x50555B, "painted", .5, .35, 0),
    "steel": (0x9AA3AB, "brushed", .3, .95, 0),
    "frame": (0x2B3036, "forged", .46, .8, 0),
    "bone": (0xA9B6C2, "ceramic", .34, .12, 0),
    "husk": (0xA9B6C2, None, .38, .06, 0),  # smooth and pale: the ceramic tile shows round chips, which look like holes on large shells
    "rib": (0x2B2C31, "sinew", .42, .4, 0),
    "rubber": (0x191B1F, "rubber", .82, .03, 0),
    "glass": (0x0A1426, None, .08, .6, 0),
    "ember": (0xA84656, "painted", .5, .2, 0),
    "ochre": (0xB88A46, "painted", .52, .2, 0),
    "rust": (0x6E4632, "oxide", .7, .4, 0),
    "ice": (0x68AFD4, None, .3, .1, 1.7),
    "teal": (0x2FCABD, None, .3, .1, 1.5),
    "pale": (0xDCE8F5, None, .3, .1, 1.5),
    "violet": (0xA58FDC, None, .3, .1, 1.5),
    "seam": (0xE6E8EC, None, .3, .1, 1.5),  # on enemy weapons: the game gives it the colour of the Zone's enemies
    "gloss": (0x565D64, None, .135, 0, 0),  # polished lacquer: the game lets the lamps travel over it, see view/lampBars.ts
}


def lin(h):
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in ((h >> s & 255) / 255 for s in (16, 8, 0)))


def curve(points, n):
    """n + 1 points on a smooth line through all given points (tuples of any length)."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    out = []
    for i in range(n + 1):
        t = i / n * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        t -= k
        a, b, c, d = p[k:k + 4]
        out.append(((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) / 2)
    return out


class Bench:
    solver = "EXACT"  # MANIFOLD for thick plates with many cuts: EXACT may leave nothing of them
    def __init__(self, hi, seed=37):
        self.hi, self.parts, self.rnd = hi, [], random.Random(seed)

    # --- plumbing ----------------------------------------------------------------------------------------------
    def add(self, bm, paint, bevel=0.0, smooth=True, cuts=()):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(paint)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        o = bpy.data.objects.new(paint, me)
        bpy.context.scene.collection.objects.link(o)
        o["paint"] = paint
        self.parts.append(o)
        if self.hi:
            for c in cuts:
                m = o.modifiers.new("cut", "BOOLEAN")
                m.operation, m.object, m.solver = "DIFFERENCE", c, self.solver
            if bevel:
                m = o.modifiers.new("edge", "BEVEL")
                m.width, m.segments, m.limit_method, m.angle_limit = bevel, 3, "ANGLE", .6
                m.use_clamp_overlap = True
        return o

    def cutter(self, make):
        """Runs `make`, which adds shapes, and turns them into cutters. Only the master is cut."""
        if not self.hi:
            return []
        n = len(self.parts)
        make()
        out = self.parts[n:]
        del self.parts[n:]
        for o in out:
            o["cutter"], o.hide_render = 1, True
        return out

    def adopt(self, objects, paint, bevel=0.0, solid=0.0):
        """Takes over what a plug-in has made, already in place."""
        for o in objects:
            o["paint"] = paint
            if solid:
                o.modifiers.new("solid", "SOLIDIFY").thickness = solid
            if bevel:
                m = o.modifiers.new("edge", "BEVEL")
                m.width, m.segments, m.limit_method = bevel, 2, "ANGLE"
            self.parts.append(o)

    # --- volumes -----------------------------------------------------------------------------------------------
    def loft(self, paint, sections, n=8, steps=None, axis="x", bevel=0.0, cuts=(), caps=True, twist=0.0):
        """Curved shell along an axis. sections: (at, c1, c2, r1, r2, power): centre and half sizes across the axis;
        power 2 is an ellipse, 5 almost a box. For axis x: 1 is y, 2 is z. For axis y: 1 is x, 2 is z."""
        steps = steps or len(sections) - 1
        rows = curve(sections, steps * 5 if self.hi else steps)
        m = n * 6 if self.hi else n
        bm, loops = bmesh.new(), []
        for at, c1, c2, r1, r2, power in rows:
            loop = []
            for j in range(m):
                a = tau * (j + .5) / m + twist
                k = 2 / max(power, 1)
                p, q = copysign(abs(cos(a)) ** k, cos(a)), copysign(abs(sin(a)) ** k, sin(a))
                u, v = c1 + max(r1, .1) * p, c2 + max(r2, .1) * q
                loop.append(bm.verts.new((at, u, v) if axis == "x" else (u, at, v) if axis == "y" else (u, v, at)))
            loops.append(loop)
        self._skin(bm, loops, caps)
        return self.add(bm, paint, bevel, cuts=cuts)

    @staticmethod
    def _skin(bm, loops, caps=True):
        for a, b in zip(loops, loops[1:]):
            for j in range(len(a)):
                k = (j + 1) % len(a)
                bm.faces.new((a[j], a[k], b[k], b[j]))
        if caps:
            bm.faces.new(loops[0][::-1])
            bm.faces.new(loops[-1])

    def outline(self, corners):
        """corners: (x, y) or (x, y, radius)."""
        out, n = [], len(corners)
        for i, c in enumerate(corners):
            p = Vector(c[:2])
            r = c[2] if len(c) > 2 else 0
            if not r:
                out.append(p)
                continue
            a, b = Vector(corners[i - 1][:2]) - p, Vector(corners[(i + 1) % n][:2]) - p
            r = min(r, a.length * .48, b.length * .48)
            a, b = p + a.normalized() * r, p + b.normalized() * r
            k = 9 if self.hi else 2 if r > 14 else 1
            out += [a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t for t in (j / k for j in range(k + 1))]
        return out

    def plate(self, paint, corners, z0, z1, edge=4, cuts=(), bevel=0.0, lean=0.0, both=False, thin=False):
        """Flat body with a drawn outline in x and y, from z0 to z1. The outer edges are broken by `edge`.
        lean: the outline shrinks by this share towards z1. both: chamfer on both sides.
        thin: the game version keeps sharp edges."""
        line = self.outline(corners)
        mid = sum(line, Vector((0, 0))) / len(line)
        way = copysign(1, z1 - z0)
        area = sum(p.x * q.y - q.x * p.y for p, q in zip(line, line[1:] + line[:1]))

        def inset(d):
            out = []
            for i, p in enumerate(line):
                a, c = line[i - 1], line[(i + 1) % len(line)]
                e, f = (p - a).normalized(), (c - p).normalized()
                nrm = Vector((-(e + f).y, (e + f).x)).normalized() * copysign(1, area)
                k = max(.5, nrm.dot(Vector((-e.y, e.x)) * copysign(1, area)))
                out.append(p + nrm * d / k)
            return out
        rows = []
        arc = [(0, 1), (.3, .55), (.62, .22), (1, 0)] if self.hi else [(0, 1), (1, 0)]  # inset share, depth share
        if thin and not self.hi:
            arc = arc[:1]  # a small plate: no broken edges in the game version
        if both:
            rows += [(inset(edge * (1 - s)), z0 + way * edge * (1 - d)) for s, d in arc]
        else:
            rows.append((line, z0))
        rows += [(inset(edge * s), z1 - way * edge * d) for s, d in arc]
        bm, loops = bmesh.new(), []
        for pts, z in rows:
            k = 1 - lean * abs(z - z0) / max(abs(z1 - z0), 1)
            loops.append([bm.verts.new((mid.x + (p.x - mid.x) * k, mid.y + (p.y - mid.y) * k, z)) for p in pts])
        self._skin(bm, loops)
        return self.add(bm, paint, bevel, smooth=self.hi, cuts=cuts)

    def pair(self, paint, corners, z0, z1, **more):
        """The same plate on the right and the left side."""
        return [self.plate(paint, corners, s * z0, s * z1, **more) for s in (1, -1)]

    def lathe(self, paint, at, profile, n=10, axis="x", bevel=0.0, cuts=(), turn=0.0, squash=1.0, slant=0.0):
        """profile: (distance along the axis, radius[, share of the slant]). slant: the ring leans along the axis by this share of its height."""
        m = max(48, n * 4) if self.hi else n
        bm, loops = bmesh.new(), []
        for h, r, *own in profile:
            loop = []
            for j in range(m):
                a = tau * (j + .5) / m + turn
                u, v = max(r, .05) * cos(a), max(r, .05) * sin(a) * squash
                h2 = h + slant * u * (own[0] if own else 0)
                loop.append(bm.verts.new(Vector(at) + Vector((h2, u, v) if axis == "x" else (u, h2, v) if axis == "y" else (u, v, h2))))
            loops.append(loop)
        self._skin(bm, loops)
        return self.add(bm, paint, bevel, cuts=cuts)

    def tube(self, paint, points, r, m=5, steps=None, ribbed=0.0, flat=1.0, tip=True):
        """Hose or tendon through the points. r: number or function of 0..1. ribbed: rings on the master, their distance."""
        steps = steps or max(2, len(points) * 2)
        k = max(24, m * 4) if self.hi else m
        path = curve(points, max(steps * 6, 40) if self.hi else steps) if len(points) > 2 else [Vector(p) for p in points]
        if self.hi and ribbed:
            long = sum((q - p).length for p, q in zip(path, path[1:]))
            path = curve(points, int(max(40, long / ribbed * 6))) if len(points) > 2 else [Vector(points[0]).lerp(Vector(points[1]), i / 200) for i in range(201)]
        n, side, gone = len(path) - 1, None, 0.0
        bm, loops = bmesh.new(), []
        for i, p in enumerate(path):
            d = (path[min(i + 1, n)] - path[max(i - 1, 0)]).normalized()
            side = (d.orthogonal() if side is None else side - d * side.dot(d)).normalized()
            up = d.cross(side)
            gone += (p - path[i - 1]).length if i else 0
            size = r(i / n) if callable(r) else r
            if self.hi and ribbed:
                size *= 1 - .16 * (.5 + .5 * cos(gone / ribbed * tau)) ** 2
            loops.append([bm.verts.new(p + side * size * cos(tau * j / k) + up * size * flat * sin(tau * j / k)) for j in range(k)])
        self._skin(bm, loops, tip)
        return self.add(bm, paint)

    def box(self, paint, at, size, edge=3, turn=(0, 0, 0), taper=1.0, cuts=()):
        """Block with broken edges on the master. turn: radians around x, y, z. taper: size of the top in x and z."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        spin = Matrix.Rotation(turn[2], 3, "Z") @ Matrix.Rotation(turn[1], 3, "Y") @ Matrix.Rotation(turn[0], 3, "X")
        for v in bm.verts:
            k = taper if v.co.y > 0 else 1
            v.co = Vector(at) + spin @ Vector((v.co.x * size[0] * k, v.co.y * size[1], v.co.z * size[2] * k))
        return self.add(bm, paint, edge, smooth=self.hi, cuts=cuts)

    # --- what only the master shows ---------------------------------------------------------------------------
    def screw(self, at, r=5, axis="z", way=1, paint="steel"):
        if not self.hi:
            return
        slot = self.cutter(lambda: self.box("rubber", at, (r * 2.4, r * .42, r * 2.6) if axis == "z" else (r * 2.4, r * 2.6, r * .42), 0, (0, 0, self.rnd.uniform(0, 3)) if axis == "z" else (0, 0, 0)))
        for o in slot:
            for v in o.data.vertices:
                v.co[2 if axis == "z" else 1] += way * r * 1.55
        ring = [(-r * .3 * way, r * 1.5), (r * .1 * way, r * 1.5), (r * .1 * way, r * 1.12), (-r * .1 * way, r * 1.08), (-r * .1 * way, r), (r * .38 * way, r), (r * .5 * way, r * .82)]
        self.lathe(paint, at, ring, 12, axis, cuts=slot)

    def screws(self, points, z, r=5, paint="steel"):
        for x, y in points:
            for s in (1, -1):
                self.screw((x, y, s * z), r, "z", s, paint)

    def slots(self, x, y, count, pitch, size, z, lean=0.0):
        """Cutters for a row of slots through both sides, as `cuts`."""
        def go():
            for i in range(count):
                self.box("rubber", (x + i * pitch, y, z), size, 0, (0, 0, lean))
        return self.cutter(go)

    def groove(self, points, z, wide=2.2, deep=3):
        """Cutters for a panel gap along points (x, y) on the side at z."""
        def go():
            for i, (p, q) in enumerate(zip(points, points[1:])):
                p, q = Vector(p), Vector(q)
                d = q - p
                self.box("rubber", ((p.x + q.x) / 2, (p.y + q.y) / 2, z), (d.length + wide, wide, deep * (2 + .07 * i)), 0,  # never two cutters with a face in one plane
                          (0, 0, -Vector((1, 0)).angle_signed(d)))
        return self.cutter(go)

    def torn(self, at, way, r, paint="rubber", strands=7):
        """Torn end of a cable: bare wires that spread."""
        end, d = Vector(at), Vector(way).normalized()
        if not self.hi:
            return
        for _ in range(strands):
            v = (d + Vector([self.rnd.uniform(-1, 1) for _ in range(3)]) * .55).normalized()
            self.tube("steel", [end - d * r, end + d * r * 1.6 + v * r, end + v * r * self.rnd.uniform(3, 4.6)], r * .17, 3)


__all__ = ["Bench", "PAINTS", "Vector", "ceil", "cos", "curve", "hypot", "lin", "pi", "sin", "tau"]
