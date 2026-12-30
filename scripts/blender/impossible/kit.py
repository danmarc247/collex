"""Shapes for the weapons and armour that cannot exist. Thousandths of a metre in game axes: +x muzzle, +y up, +z right.

Builds on the bench of the ordinary weapons (../weapons/bench.py): one recipe, two versions, `b.hi` is the sculpted master.
New here: parts that move on their own, distance fields, open rings, broken slabs and torn rows.
"""
import random
import sys
from contextlib import contextmanager
from math import atan2 as math_atan2
from math import copysign, cos, hypot, pi, radians, sin, tau
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = Path(__file__).resolve().parent
GROWN = Path.home() / ".cache/collex/impossible/grown"
for folder in (HERE, HERE.parent / "weapons", HERE.parent):
    if str(folder) not in sys.path:
        sys.path.append(str(folder))
from bench import Bench, curve, lin
from works import Works

# Entries of MAIN_PALETTE (src/game/view/level/harmony/zonePalettes.ts), or darker ones of the same hue.
# role: colour, tile of assets-src/materials (None: plain), roughness, metal, light
PAINTS = {
    "void": (0x050506, None, .92, 0, 0),
    "gloss": (0x101215, "painted", .16, .5, 0),
    "shell": (0x2B3036, "painted", .3, .55, 0),
    "steel": (0x8B9096, "brushed", .3, .95, 0),
    "iron": (0x3B4046, "forged", .46, .85, 0),
    "bone": (0x87929C, "ceramic", .36, .1, 0),
    "rib": (0x222227, "sinew", .4, .45, 0),
    "rubber": (0x111214, "rubber", .82, .03, 0),
    # Polished plates: smooth and without a tile, so that the lamps of a corridor run over them in
    # movement (src/game/view/lampBars.ts). No metal: it mirrors a dark room and turns black.
    "polish": (0x5C6064, None, .135, 0, 0),
    # Armour on dark floors: never darker than this.
    "cast": (0x3B4046, "painted", .36, .1, 0),
    "liquid": (0x8B9096, None, .14, 1, 0),
    "glass": (0x0A1426, None, .07, .6, 0),
    "ember": (0xA84656, None, .35, .1, 1.5),
    "ice": (0x68AFD4, None, .3, .1, 1.7),
    "teal": (0x2FCABD, None, .3, .1, 1.5),
    "pale": (0xDCE8F5, None, .3, .1, 1.6),
    "sodium": (0xD99A50, None, .3, .1, 1.7),
    "violet": (0xA58FDC, None, .3, .1, 1.6),
}
LIGHTS = {k for k, v in PAINTS.items() if v[4]}


def spin(axis, degrees):
    return Matrix.Rotation(radians(degrees), 3, Vector(axis))


class Kit(Works, Bench):
    """`moves`: what turns or drifts. Part 0 is the body in the hand."""

    def __init__(self, hi, light="pale", seed=37):
        super().__init__(hi, seed)
        self.light, self.moves, self.part, self.bone, self.worn = light, [], 0, None, None

    # --- moving parts ------------------------------------------------------------------------------------------
    @contextmanager
    def moving(self, pivot, axis, kind="turn", speed=.4, reach=0.0, phase=0.0):
        """What is built inside moves by game time. turn: round and round, `speed` in radians a second.
        sway: there and back by `reach` radians. drift: along the axis by `reach` thousandths of a metre."""
        self.moves.append({"pivot": list(pivot), "axis": list(Vector(axis).normalized()), "kind": kind, "speed": speed, "reach": reach, "phase": phase} | ({"bone": self.bone} if self.bone else {}) | ({"slot": self.worn} if self.worn else {}))
        self.part, before = len(self.moves), self.part
        yield
        self.part = before

    @contextmanager
    def on(self, bone):
        """Armour: what moves inside hangs on this joint of the hero."""
        self.bone, old = bone, self.bone
        yield
        self.bone = old

    @contextmanager
    def slot(self, name):
        """Armour: what is built inside belongs to the piece worn in this slot."""
        self.worn, old = name, self.worn
        yield
        self.worn = old

    def add(self, bm, paint, bevel=0.0, smooth=True, cuts=()):
        o = super().add(bm, paint, bevel, smooth, cuts)
        o["part"] = self.part
        if self.bone:
            o["bone"] = self.bone
        return o

    @contextmanager
    def placed(self, at=(0, 0, 0), turn=None, size=1.0):
        """Everything built inside is turned, sized and then moved to `at`."""
        n, scene = len(self.parts), set(bpy.context.scene.objects)
        yield
        m = Matrix.Translation(at) @ (turn.to_4x4() if turn else Matrix()) @ Matrix.Scale(size, 4)
        for o in set(bpy.context.scene.objects) - scene:
            if o.type == "MESH":
                o.data.transform(m)
        assert len(self.parts) >= n

    def settle(self):
        """Tries the other solvers where a cut has eaten its piece. Call once everything stands in its place."""
        graph = bpy.context.evaluated_depsgraph_get()

        def area(o):
            me = o.evaluated_get(graph).to_mesh()
            return sum(p.area for p in me.polygons)
        for o in self.parts:
            cuts = [m for m in o.modifiers if m.type == "BOOLEAN"]
            if not cuts:
                continue
            was = sum(p.area for p in o.data.polygons)
            least = was * (.004 if any(m.operation == "INTERSECT" for m in cuts) else .6)
            for solver in ("EXACT", "MANIFOLD", "FLOAT"):
                for m in cuts:
                    m.solver = solver
                graph.update()
                if area(o) >= least:
                    break
            else:
                raise SystemExit(f"a cut has eaten a piece of {o['paint']} in part {o['part']}")

    # --- distance fields ---------------------------------------------------------------------------------------
    def field(self, paint, fn, lo, hi, step=2.2, faces=300, cuts=(), rough=6.0):
        """Grown shape from a distance function of points (n, 3). The game version has `faces` triangles."""
        import openvdb
        s = step if self.hi else rough
        lo, hi = np.asarray(lo, np.float32), np.asarray(hi, np.float32)
        n = np.ceil((hi - lo) / s).astype(int) + 1
        g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i], dtype=np.float32) * s for i in range(3)], indexing="ij"), -1)
        d = np.clip(fn(g), -3 * s, 3 * s).astype(np.float32)
        grid = openvdb.FloatGrid(3 * s)
        grid.copyFromArray(d)
        points, tris, quads = grid.convertToPolygons(isovalue=0, adaptivity=0)
        if not len(points):
            raise ValueError("nothing in the field")
        me = bpy.data.meshes.new("field")
        me.from_pydata((points * s + lo).tolist(), [], quads.tolist() + tris.tolist())
        bm = bmesh.new()
        bm.from_mesh(me)
        if not self.hi:
            o = bpy.data.objects.new("field", me)
            bpy.context.scene.collection.objects.link(o)
            m = o.modifiers.new("few", "DECIMATE")
            m.ratio = min(1, faces / (len(quads) * 2 + len(tris)))
            m.use_collapse_triangulate = True
            bm.free()
            bm = bmesh.new()
            bm.from_object(o, bpy.context.evaluated_depsgraph_get())
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(me)
        return self.add(bm, paint, cuts=cuts)

    def cast(self, name, paint, place, faces, planes=(), within=0.0, fine=1, warp=None):
        """A shape grown by a formula or frozen from a fluid (grown/, see its README), cut by `planes` (point, side that goes)
        and kept within a radius around its own y axis. A cut stays open: put it against a wall. warp: moves each corner before `place`. place: matrix from its units to ours. faces: of the game version."""
        path = str(GROWN / name)
        before = set(bpy.context.scene.objects)
        if name.endswith("stl"):
            bpy.ops.wm.stl_import(filepath=path)
        else:
            bpy.ops.wm.obj_import(filepath=path, forward_axis="Y", up_axis="Z")
        o = (set(bpy.context.scene.objects) - before).pop()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bpy.data.objects.remove(o, do_unlink=True)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        cuts = [(Vector(p), Vector(n)) for p, n in planes]
        if within:
            cuts += [(Vector((cos(a), 0, sin(a))) * within, Vector((cos(a), 0, sin(a)))) for a in (tau * i / 14 for i in range(14))]
        for p, n in cuts:
            bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=p, plane_no=n, clear_outer=True)
        seen, drops = set(), []
        for v in bm.verts:  # drops that fly alone are too small to draw
            if v in seen:
                continue
            piece, todo = [], [v]
            seen.add(v)
            while todo:
                w = todo.pop()
                piece.append(w)
                for e in w.link_edges:
                    q = e.other_vert(w)
                    if q not in seen:
                        seen.add(q)
                        todo.append(q)
            if len(piece) < 160:
                drops += piece
        bmesh.ops.delete(bm, geom=drops, context="VERTS")
        for v in bm.verts if warp else ():
            v.co = warp(v.co)
        bm.transform(place)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(me)
        count = len(me.polygons)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        if self.hi:
            m = o.modifiers.new("round", "SUBSURF")
            m.levels = m.render_levels = fine
        else:
            m = o.modifiers.new("few", "DECIMATE")
            m.ratio, m.use_collapse_triangulate = min(1, faces / count), True
        bm = bmesh.new()
        bm.from_object(o, bpy.context.evaluated_depsgraph_get())
        bpy.data.objects.remove(o, do_unlink=True)
        return self.add(bm, paint)

    @staticmethod
    def torn_rim(floor, high, flare, tears, phase=0.0, long=1.0):
        """Warp for a frozen splash: its rim opens outwards and stands up in uneven tongues. floor: height of the surface,
        high: longest tongue as a multiple, flare: how far it opens, tears: tongues around, long: length to width."""
        def go(p):
            a = math_atan2(p.z * long, p.x)
            h = max(0.0, p.y - floor)
            tongue = .3 + high * abs(sin(a * tears / 2 + phase + .7 * sin(a * 2 + phase))) ** 2.6 * (.6 + .4 * sin(a * 3 + phase * 2))
            k = 1 + flare * h * tongue
            return Vector((p.x * (1 + (k - 1) / long), floor + min(0.0, p.y - floor) + h * tongue, p.z * k))
        return go

    # --- forms of things that cannot be ------------------------------------------------------------------------
    def ring(self, paint, at, radius, wide, thick, start=0.0, end=360.0, turn=None, n=24, taper=1.0, edge=.22, skew=0.0, cuts=()):
        """Band around z, open from `end` to `start` (degrees). wide: along z, thick: outwards. taper: size at its end."""
        whole = end - start >= 360
        k = max(3, round(n * (end - start) / 360))
        k = k * 6 if self.hi else k
        m = turn or Matrix.Identity(3)
        c = edge
        shape = [(-.5, -.5 + c), (-.5, .5 - c), (-.5 + c, .5), (.5 - c, .5), (.5, .5 - c), (.5, -.5 + c), (.5 - c, -.5), (-.5 + c, -.5)] if self.hi or edge >= .2 else [(-.5, -.5), (-.5, .5), (.5, .5), (.5, -.5)]
        bm, loops = bmesh.new(), []
        for i in range(k + (0 if whole else 1)):
            t = i / k
            a, f = radians(start + (end - start) * t), 1 + (taper - 1) * t
            r = radius(t) if callable(radius) else radius
            loop = []
            for u, v in shape:
                q = r + u * thick * f
                loop.append(bm.verts.new(Vector(at) + m @ Vector((q * cos(a), q * sin(a), v * wide * f + skew * t))))
            loops.append(loop)
        if whole:
            loops.append(loops[0])
            for a, b in zip(loops, loops[1:]):
                for j in range(len(a)):
                    bm.faces.new((a[j], a[(j + 1) % len(a)], b[(j + 1) % len(a)], b[j]))
        else:
            self._skin(bm, loops)
        return self.add(bm, paint, cuts=cuts)

    def torn_edge(self, a, b, deep, steps, seed=0):
        """Points from a to b that jump sideways in steps, as if the picture had slipped there. Left out: a and b."""
        rnd = random.Random(seed)
        a, b = Vector(a), Vector(b)
        d, out = b - a, []
        side = Vector((-d.y, d.x)).normalized()
        last = 0.0
        for i in range(1, steps):
            p = a + d * (i / steps + rnd.uniform(-.2, .2) / steps)
            new = rnd.uniform(-1, 1) * deep
            out += [tuple(p + side * last), tuple(p + side * new)]
            last = new
        return out

    def rows(self, paint, box, count, slip, gap=.0, seed=0, axis=1, along=0, lean=1.0, edge=2, lit=()):
        """A block cut into rows that have slipped sideways. box: (x0, x1, y0, y1, z0, z1). slip: number or f(0..1)."""
        rnd = random.Random(seed)
        lo, hi = [box[0], box[2], box[4]], [box[1], box[3], box[5]]
        cuts = [0] + sorted((i + rnd.uniform(-.28, .28)) / count for i in range(1, count)) + [1]
        for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
            l, h = list(lo), list(hi)
            l[axis], h[axis] = lo[axis] + (hi[axis] - lo[axis]) * a + gap / 2, lo[axis] + (hi[axis] - lo[axis]) * b - gap / 2
            t = (a + b) / 2
            s = slip(t) if callable(slip) else slip
            move = rnd.uniform(-1, 1) * s
            l[along] += move
            h[along] += move * lean
            size = [max(1, q - p) for p, q in zip(l, h)]
            self.box(self.light if i in lit else paint, [(p + q) / 2 for p, q in zip(l, h)], size, edge)

    def spine(self, points, count, size, paint="rib", fins=0.0, up=(0, 1, 0), skip=(), shrink=.45, fin_paint=None, sides=6):
        """Overlapping hard plates along a line, smaller towards its end. fins: how far a blade stands out on the side `up`."""
        path = curve(points, 200)
        size_at = size if callable(size) else lambda t: size * (1 - shrink * t)
        lengths = [0.0]
        for a, b in zip(path, path[1:]):
            lengths.append(lengths[-1] + (b - a).length)
        for i in range(count):
            if i in skip:
                continue
            t = (i + .5) / count
            k = next(j for j, s in enumerate(lengths) if s >= t * lengths[-1])
            p, d = path[k], (path[min(k + 1, 200)] - path[max(k - 1, 0)]).normalized()
            s = size_at(t)
            u = (Vector(up) - d * d.dot(Vector(up))).normalized()
            long = lengths[-1] / count
            with self.placed(p, Matrix((d, u, d.cross(u))).transposed()):
                self.loft(paint, [(-long * .5, 0, 0, s * .8, s * .7, 5), (long * .1, 0, 0, s, s * .92, 5), (long * .3, 0, 0, s * .55, s * .5, 4)], sides, 2, bevel=.8)
                if fins:
                    f = fins * (1 - shrink * t) * (1 + .28 * sin(i * 2.7))
                    self.plate(fin_paint or paint, [(-long * .62, s * .5), (long * .42, s * .5), (long * .3, s + f * .8), (long * .1, s + f), (-long * .5, s + f * .86)], -s * .34, s * .34, edge=s * .12, both=True)

    def shard(self, paint, points, thick, edge=5, cuts=(), z=0.0):
        """Flat broken piece with both edges chamfered."""
        return self.plate(paint, points, z - thick / 2, z + thick / 2, edge=edge, both=True, cuts=cuts)

    def beam(self, paint, a, b, wide, high, up=(0, 0, 1), edge=2, taper=1.0, cuts=()):
        """Straight bar between two points, `high` measured along `up`."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = (Vector(up) - d * d.dot(Vector(up))).normalized()
        with self.placed(a, Matrix((d, u, d.cross(u))).transposed()):
            L = (b - a).length
            self.loft(paint, [(0, 0, 0, high / 2, wide / 2, 9), (L, 0, 0, high / 2 * taper, wide / 2 * taper, 9)], 4 if not self.hi else 8, 1, bevel=edge, cuts=[])
            bar = self.parts[-1]
        for c in cuts if self.hi else ():
            m = bar.modifiers.new("cut", "BOOLEAN")
            m.operation, m.object, m.solver = "DIFFERENCE", c, "EXACT"
            bar.modifiers.move(len(bar.modifiers) - 1, 0)

    def wire(self, points, r=1.6, paint=None, m=3, steps=None):
        """Hair line of light."""
        return self.tube(paint or self.light, points, r, m, steps)

    def grip(self, low=-70, high=70, r=17, axis="y", paint="rubber"):
        """Where the right hand closes: ribbed, with a pressure plate."""
        L = high - low
        self.loft(paint, [(low, 0, 0, r * .92, r, 2.6), (low + L * .3, 0, 0, r * 1.08, r * 1.1, 2.6), (low + L * .72, 0, 0, r * .95, r, 2.6), (high, 0, 0, r * 1.05, r * 1.1, 2.6)], 8, 3, axis=axis, bevel=.8,
                  cuts=self.cutter(lambda: [self.box("rubber", (0, low + (i + .5) * L / 9, r * 1.15) if axis == "y" else (low + (i + .5) * L / 9, 0, r * 1.15), (r * 3, 3, r) if axis == "y" else (3, r * 3, r), 0) for i in range(9)]))


# --- the table of recipes ----------------------------------------------------------------------------------------
MODELS = {}


def model(ident, kind, tier, light, idea, cannot):
    """Registers a recipe. `cannot`: every part that no machine could have, in words."""
    def take(fn):
        MODELS[ident] = {"make": fn, "kind": kind, "tier": tier, "light": light, "idea": idea, "cannot": list(cannot)}
        return fn
    return take


__all__ = ["Euler", "Kit", "LIGHTS", "MODELS", "Matrix", "PAINTS", "Vector", "copysign", "cos", "curve", "hypot", "lin", "model", "np", "pi", "radians", "random", "sin", "spin", "tau"]
