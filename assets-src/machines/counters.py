"""The four counters of an outpost, side by side: scrap press, supply hive, telemetry cluster, calibration bench.

Detailed master, metres, Z up, front to -Y. From the checkout root:
blender-game-assets compose assets-src/machines/counters.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,tech_cables,mecanica_blender,boltfactory --seed 41
CUDA_VISIBLE_DEVICES= blender -b -t 8 -P scripts/blender/machine_bake.py -- assets-src/machines/counters.py <dir> counters
node scripts/forge-stations.mjs
master and game model come from the same calls: `b.hi` adds segments, bevels and everything too small for the game.
"""
import os
import random
import sys
from math import cos, pi, sin, tau

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import Kit, bezier

# scripts/forge-stations.mjs cuts the baked mesh at these places.
STEP = 4.0
LIMIT = 4 * 3000
EFFORT = .5
WORN = .2


class Build:
    def __init__(self, kit, hi, done, add=None):
        self.kit, self.hi, self.done, self.add = kit, hi, done, add
        self.rnd = random.Random(41)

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


def ground(k, z, dx=0, dy=0):
    """Outline of a counter seen from above."""
    p = [(-.70, -.44), (.62, -.47), (.80, -.32), (.80, .34), (.66, .47), (-.66, .47), (-.80, .36), (-.80, -.28)]
    return [(x * k + dx, y * k + dy, z) for x, y in p]


def counter(b, plates, gap):
    """Foot, waist and worktop. plates: x, width, height, tilt and finish of the front scales; gap: where one is missing."""
    b.loft([ground(1.03, 0), ground(1.03, .07), ground(.97, .13), ground(.9, .15)], "ink", .012, caps=(False, True))
    b.loft([ground(.86, .13), ground(.80, .3), ground(.80, .62), ground(.95, .8)], "ink", .01, caps=(False, False))
    top = [(x * 1.03, y * 1.03, z) for x, y, z in ground(1, 0)]
    b.loft([[(x * k, y * k, z) for x, y, _ in top] for k, z in ((.94, .785), (1, .815), (1, .872), (.982, .893))], "second", .006)
    for x, w, h, tilt, mat in plates:
        b.scale(w, h, .07, mat, (x, -.395, .16), (-.10, tilt, 0), thick=.05, cut=.25 if w > .5 else 0)
        if b.hi:
            b.scale(w * .55, h * .3, .045, "hull", (x - w * .06, -.452, .16 + h * .5), (-.1, tilt, 0), thick=.02, lip=.004, bevel=.004)
            for s in (-1, 1):
                b.bolt((x + s * w * .38, -.445 + .03 * abs(s), .16 + h * .86), .02)
    for s in (-1, 1):
        for j in range(2):
            b.scale(.36, .56 - .05 * j, .05, "hull" if j else "second", (s * .755, -.13 + .34 * j, .17), (-.08, 0, s * pi / 2), cut=.3 if (s, j) == (1, 0) else 0)
    # The bay where a scale is missing: hoses, a cut bundle, small gear.
    for j in range(3):
        b.tube([(gap - .10 + .08 * j, -.36, .14), (gap - .16 + .11 * j, -.46, .34), (gap + .08 - .05 * j, -.44, .55), (gap - .08 + .08 * j, -.38, .80)], .026 - .005 * j, "rubber", 4, 5, 14)
    if b.hi:
        b.greebles(.34, .52, 5, 7, .004, .05, lambda x, y, z: Vector((gap + x, -.36 - z, .46 + y)))
        b.strands((gap + .1, -.40, .60), (.02, -.4, -.8), 11, .011)
    # The lit slit under the worktop ends early: the rest of it is dead.
    b.glow(rect(-.52, .752, .18, .772), -.448, "amber")
    b.glow(rect(.20, .752, .48, .772), -.448, "ink")


def screen(b, at, w, h, rot=(0, 0, 0), crack=False, seed=1):
    """A deep monitor with a hood; its picture is broken into bands."""
    m = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()

    def put(o):
        o.matrix_world = m @ o.matrix_world
    W, H = w / 2, h / 2
    put(b.loft([[(x * k, y, z * k) for x, z in rect(-W, -H, W, H, .045)] for y, k in ((.24, .55), (.17, .8), (.05, 1), (-.05, 1), (-.065, .97))], "second", .006))
    put(b.slab(rect(-W * .86, -H * .8, W * .86, H * .8, .03), -.072, -.05, "gloss", bevel=.004))
    hood = [(-W * 1.08, H * .72), (W * 1.06, H * .78), (W * 1.02, H * 1.12), (-W * .98, H * 1.16)]
    put(b.slab(hood, -.15, .1, "hull", bevel=.006, shrink=.97))
    rnd = random.Random(seed)
    z = -H * .68
    while z < H * .6:
        t = h * rnd.uniform(.035, .10)
        x0, x1 = -W * .78, W * rnd.uniform(-.1, .78)
        if rnd.random() < .3:
            x0 = -W * rnd.uniform(-.1, .5)
        if rnd.random() < .85 and x1 - x0 > .03:
            if b.hi:
                put(b.glow([(x0, z), (x1, z), (x1 + .01, z + t), (x0 - .004, z + t)], -.073, "teal"))
        z += t + h * rnd.uniform(.025, .07)
    if crack and b.hi:
        hit = Vector((W * .3, -.083, H * .2))
        for i in range(9):
            a = tau * i / 9 + rnd.uniform(-.2, .2)
            r = W * rnd.uniform(.5, 1)
            e = hit + Vector((cos(a) * r, 0, sin(a) * r * h / w))
            e.x, e.z = max(-W * .84, min(W * .84, e.x)), max(-H * .78, min(H * .78, e.z))
            put(b.tube([hit, hit.lerp(e, .5) + Vector((0, 0, .006)), e], .0025, "metal"))


def press(b):
    counter(b, [(-.47, .56, .58, .03, "hull"), (.14, .60, .54, -.02, "second")], .60)
    # A spine grows out of the back, bends over the anvil and holds the ram.
    spine = [(.42, .26, .78), (.66, .30, 1.70), (.44, .30, 2.44), (-.12, .0, 2.20)]
    path = bezier(spine, 8)
    for i, p in enumerate(path[:-1]):
        q = path[i + 1]
        d = (q - p).normalized()
        k = 1.06 - .045 * i
        o = b.loft([[(x * k * f, y * k * f, z) for x, y in ((-.13, -.15), (.13, -.15), (.18, .04), (.11, .15), (-.11, .15), (-.18, .04))] for z, f in ((-.05, 1.0), (.0, 1.13), (.16, .97), (.27, .86))], "hull" if i % 3 else "second", .012)
        o.matrix_world = Matrix.Translation(p) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    for j, (dx, r) in enumerate(((-.24, .034), (.25, .026), (-.17, .02))):
        o = b.tube([(dx + .40, .38, .86), (dx + .66, .47, 1.6), (dx + .4, .47, 2.35), (dx * .6 - .12, .04, 2.24)], r, "rubber", 8, 5, 26)
        if j == 1:
            b.wound(o, 43)
    # Ram: a cylinder with collars, a rod, and a wedge-shaped jaw.
    b.drum([(1.62, .10), (1.66, .21), (1.72, .225), (1.98, .215), (2.02, .25), (2.10, .25), (2.17, .19), (2.22, .10)], "second", (-.12, -.06, 0), n=12, bottom=True)
    b.drum([(1.36, .085), (1.66, .085)], "metal", (-.12, -.06, 0), n=10)
    jaw = [(-.46, -.30), (.18, -.34), (.30, -.14), (.28, .22), (-.36, .26), (-.52, .02)]
    b.loft([[(-.12 + x * k + .05, -.04 + y * k, z) for x, y in jaw] for z, k in ((1.17, .60), (1.24, .92), (1.34, 1), (1.42, .82), (1.46, .45))], "forged", .014)
    # Anvil with a bitten edge, and what is being crushed.
    b.loft([[(-.14 + x * k, -.06 + y * k, z) for x, y in ((-.44, -.30), (.40, -.30), (.52, -.05), (.40, .28), (-.40, .30), (-.54, .06))] for z, k in ((.88, .92), (.95, 1), (1.0, .96), (1.02, .78))], "forged", .012)
    for i in range(7):
        a = b.rnd.uniform(0, tau)
        s = b.rnd.uniform(.07, .15)
        x, y = -.14 + .24 * cos(a), -.08 + .15 * sin(a)
        o = b.loft([[(cos(tau * j / 5) * s * k, sin(tau * j / 5) * s * k * .7, z) for j in range(5)] for z, k in ((-s * .35, .8), (0, 1.1), (s * .4, .6))], ("metal", "oxide", "hull")[i % 3], .005)
        o.matrix_world = Matrix.Translation((x, y, 1.05 + .012 * i)) @ Euler((b.rnd.uniform(-.7, .7), b.rnd.uniform(-.7, .7), a)).to_matrix().to_4x4()
    # Side guide, bent; the other one has gone.
    b.tube([(-.70, -.16, .88), (-.73, -.20, 1.2), (-.66, -.14, 1.6), (-.50, -.02, 1.96)], .035, "metal", 5, 6)
    b.drum([(1.42, .06), (1.44, .09), (1.54, .09), (1.56, .06)], "hull", (-.69, -.16, 0), n=8, bottom=True)
    b.scale(.40, .44, .10, "hull", (-.20, -.25, 1.72), (.10, .0, -.35), cut=.4)
    b.glow(rect(.02, 1.74, .035, 1.96), -.285, "amber")
    b.glow(rect(.02, 1.70, .035, 1.725), -.285, "red")
    if b.hi:
        b.greebles(.5, .4, 7, 5, .004, .03, lambda x, y, z: Vector((.05 + x, .10 - y, .893 + z)))
        for p in path[1:-1]:
            b.bolt(p + Vector((-.22, -.06, .05)), .026, (0, -pi / 2, 0))
        b.strands((.30, -.20, 2.12), (.3, -.5, -1), 9, .014)
        b.gears((.44, -.23, 1.0), .17)
    b.tube([(-.05, -.22, 2.18), (.30, -.34, 2.1), (.52, -.36, 1.5), (.60, -.26, .90)], .022, "rubber", 6, 5, 20)


def hive(b):
    counter(b, [(-.10, .66, .58, .02, "second"), (.52, .46, .55, -.03, "hull")], -.60)
    # A dark carcass that leans out at the top.
    o = [(-.70, -.22), (.66, -.26), (.78, -.10), (.76, .40), (-.72, .44), (-.80, .0)]
    b.loft([[(x * k, y * k + s, z) for x, y in o] for z, k, s in ((.88, .97, 0), (1.5, .95, 0), (2.2, 1.0, -.03), (2.40, .92, -.02), (2.468, .72, .02))], "ink", .014)
    # Pods of unequal size sit in it like cells. One is torn open, one is lit from within.
    pods = [(-.46, .94, .56, .46, 0), (.10, .92, .50, .40, 1), (.55, .96, .36, .56, 0), (-.50, 1.44, .46, .40, 1), (-.02, 1.36, .44, .52, 2), (.50, 1.56, .46, .36, 0),
            (-.44, 1.88, .60, .44, 0), (.14, 1.92, .46, .38, 3), (.58, 1.96, .34, .34, 1)]
    for i, (x, z, w, h, kind) in enumerate(pods):
        y = -.245 - .03 * (i % 3)
        turn = b.rnd.uniform(-.04, .04)
        b.slab(rect(x - w / 2 + .012, z, x + w / 2 - .012, z + h - .02, .05), y, .0, "second", bevel=.008, shrink=.97)
        if kind == 2:
            # Torn open: the lid hangs from one hinge, supplies and foam inside.
            b.slab(rect(x - w * .40, z + .05, x + w * .40, z + h - .07, .03), y - .006, y + .01, "ink", bevel=.003)
            b.scale(w * .8, h * .74, .06, "hull", (x + .15, y - .10, z - .10), (.25, .55, .35), thick=.03, cut=.4)
            for j in range(3):
                b.drum([(0, .045), (.02, .055), (.15, .055), (.17, .03)], ("metal", "oxide", "bone")[j], (x - .12 + .11 * j, y - .04, z + .07 + .02 * j), (0, .2 * (j - 1), 0), n=8)
            continue
        b.scale(w * .86, h * .80, .055, ("hull", "second", "hull", "gloss")[kind], (x, y - .012, z + h * .08), (-.05, turn, 0), thick=.04, cut=.25 if i in (3, 6) else 0)
        if kind == 3:
            for j in range(4):
                b.glow(rect(x - .15, z + .09 + .06 * j, x + (.14 if j != 2 else -.02), z + .118 + .06 * j), y - .083, "teal")
        # Latch, not in the same place twice.
        lx = x + w * (.24 if i % 2 else -.22)
        b.slab(rect(lx - .035, z + h * .28, lx + .035, z + h * .56, .012), y - .125, y - .04, "metal", bevel=.006)
        b.glow(rect(lx - .012, z + h * .60, lx + .012, z + h * .66), y - .09, "red" if i in (4, 6) else "amber")
        if b.hi:
            b.scale(w * .5, h * .22, .035, "ink", (x - w * .02, y - .058, z + h * .14), (-.05, turn, 0), thick=.012, lip=.002, bevel=.002)
            for s in (-1, 1):
                b.bolt((x + s * w * .36, y - .045, z + h * .76), .015)
            for j in range(4):
                b.slab(rect(x - w * .22, z + h * (.17 + .04 * j), x + w * .18, z + h * (.185 + .04 * j)), y - .082, y - .06, "ink", bevel=.001)
    # Brow with a dead and a live strip, a cable trunk down one side.
    b.loft([[(x, -.30 + v * .20 * k, 2.32 + u * .15 * k) for u, v in ((-.4, 1), (-.5, -.3), (.1, -.75), (.8, -.2), (1, 1))] for x, k in ((-.83, .7), (-.7, 1), (.2, 1), (.24, .86), (.83, .7))], "hull", .008)
    b.glow(rect(-.60, 2.262, -.02, 2.282), -.37, "amber")
    for j in range(3):
        b.tube([(-.74 - .02 * j, -.12 + .09 * j, .90), (-.93 + .02 * j, -.16 + .1 * j, 1.35), (-.72, -.1 + .1 * j, 1.8), (-.76, .02 + .08 * j, 2.36)], .032 - .006 * j, "rubber", 6, 5, 24)
    b.tube([(.20, -.40, 2.30), (.30, -.52, 2.02), (.24, -.44, 1.88), (.38, -.40, 1.62)], .016, "rubber", 5, 4, 0)
    if b.hi:
        b.comb((.52, -.262, 2.13), .30, .10)
        b.comb((.762, .10, 1.7), .34, .5, (0, 0, pi / 2))
        b.greebles(1.2, .5, 12, 6, .004, .04, lambda x, y, z: Vector((x, .12 + y * .9, 2.462 + z * .1)))
        b.strands((.38, -.40, 1.62), (.2, -.4, -1), 8, .010)


def telemetry(b):
    counter(b, [(-.56, .40, .56, .02, "second"), (.42, .72, .58, -.02, "hull")], -.10)
    # Two unequal towers lean against each other; between them the cabling falls out.
    left = [(-.27, -.20), (.24, -.24), (.27, .30), (-.24, .34), (-.31, .05)]
    b.loft([[(-.46 + x * k + s, y * k + .06, z) for x, y in left] for z, k, s in ((.88, 1, 0), (1.5, .98, .02), (2.02, .90, .06), (2.12, .66, .07))], "ink", .012)
    b.loft([[(.42 + x * k * 1.18 + s, y * k + .06, z) for x, y in left] for z, k, s in ((.88, 1, 0), (1.6, 1.02, -.02), (2.34, .92, -.06), (2.46, .64, -.07))], "ink", .012)
    # Drawers in the towers: sleds of different depth, some pulled out, one missing.
    for i in range(5):
        z = .95 + .21 * i
        if i == 3:
            if b.hi:
                b.greebles(.36, .16, 6, 3, .004, .04, lambda x, y, zz, z=z: Vector((-.44 + x, -.14 - zz, z + .09 + y)))
            continue
        out = (.02, .09, 0, 0, .04)[i]
        b.slab(rect(-.68 + .012 * i, z, -.23 + .012 * i, z + .175, .022), -.235 - out, -.05, "hull" if i % 2 else "second", bevel=.006, shrink=.97)
        for j in range(4):
            if (i + j) % 4:
                b.glow(rect(-.64 + .012 * i + .045 * j, z + .05, -.622 + .012 * i + .045 * j, z + .085), -.236 - out, ("amber", "teal", "red")[(i * j) % 3])
        if b.hi:
            for j in range(9):
                b.slab(rect(-.44 + .02 * j, z + .04, -.43 + .02 * j, z + .14), -.243 - out, -.2, "ink", bevel=.001)
            b.tube([(-.60, -.24 - out, z + .135), (-.60, -.28 - out, z + .135), (-.48, -.28 - out, z + .135), (-.48, -.24 - out, z + .135)], .008, "metal")
    # A cluster of screens at different depths and angles instead of a grid.
    for n, (x, y, z, w, h, r, cr) in enumerate(((.42, -.24, 1.24, .62, .46, (-.10, 0, -.04), True), (.24, -.22, 1.74, .42, .34, (-.02, .05, .12), False), (.64, -.16, 1.80, .34, .44, (.02, -.03, -.22), False), (.40, -.13, 2.20, .50, .30, (.14, .02, .02), False), (-.44, -.13, 2.22, .30, .24, (.10, -.06, .18), True))):
        screen(b, (x, y, z), w, h, r, cr, 11 + n)
        b.tube([(x, y + .12, z), (x + .02, .10, z + .02), (x, .20, z - .1)], .035, "metal", 3, 6)
    for j in range(5):
        b.tube([(-.30 + .05 * j, -.06, 2.05 - .1 * j), (-.26 + .07 * j, -.46 + .03 * j, 1.75), (-.10 + .03 * j, -.40, 1.2), (-.22 + .09 * j, -.32 - .03 * j, .90)], .024 - .003 * (j % 3), "rubber", 6, 5, 22)
    # Aerials: bent, not in a row.
    for x, y, h, lean in ((-.58, .22, 2.50, -.05), (.10, .24, 2.731, .04), (.62, .26, 2.62, .10)):
        b.tube([(x, y, 2.0), (x + lean * .3, y, 2.3), (x + lean, y, h)], .013, "metal", 3, 4)
        b.drum([(2.1, .03), (2.14, .045), (2.24, .045), (2.27, .02)], "hull", (x + lean * .2, y, .06), n=6)
    if b.hi:
        b.comb((-.44, -.152, 1.67), .36, .14)
        b.strands((-.12, -.42, 1.05), (.2, -.4, -1), 10, .010)
        b.greebles(.5, .4, 7, 5, .004, .05, lambda x, y, z: Vector((.36 + x, .1 + y, 2.44 + z * .5)))


def bench(b):
    counter(b, [(-.52, .50, .58, -.02, "hull"), (.60, .34, .56, .03, "second")], .18)
    # The back wall is a shell that curls over the bench and carries the lamp.
    prof = [(.46, .88), (.47, 1.3), (.44, 1.7), (.30, 1.98), (.02, 2.10), (-.28, 2.05), (-.30, 1.99), (0, 2.02), (.22, 1.92), (.34, 1.66), (.37, 1.3), (.36, .88)]
    b.loft([[(x, y * k + (.46 - .46 * k), z0 + (z - z0) * h) for y, z in prof for z0 in (.88,)] for x, k, h in ((-.80, .72, .88), (-.74, .86, .97), (-.05, 1, 1), (.40, .97, .99), (.46, .80, .9))], "second", .012)
    for i, (x, w) in enumerate(((-.55, .42), (-.12, .40), (.28, .30))):
        b.scale(w, .52, .03, "hull" if i % 2 else "second", (x, -.02, 1.93 + .02 * i), (-1.18, .02 * i, 0), thick=.03, cut=.3 if i == 2 else 0)
    for i in range(4):
        x = .56 + .055 * i
        b.tube([(x, .38, .88), (x + .03, .45, 1.4), (x - .02, .42, 1.8 - .12 * i), (x - .12, .24, 2.0 - .13 * i)], .024 - .004 * i, "rubber" if i % 2 else "metal", 5, 5, 18)
    b.glow(rect(-.58, 0, -.02, .03), 0, "amber", (0, -.05, 2.02), (-pi / 2 + .1, 0, 0))
    screen(b, (-.42, .24, 1.42), .60, .46, (-.10, .03, .10), True, 29)
    # Tools on a rail: all different, two hooks empty.
    b.tube([(-.04, .30, 1.66), (.42, .30, 1.63)], .014, "metal", 1, 5)
    for i, (h, r, m) in enumerate(((.34, .018, "metal"), (.22, .028, "hull"), (0, 0, ""), (.40, .014, "metal"), (.18, .034, "oxide"))):
        if h:
            x = .0 + .09 * i
            b.drum([(0, r * .5), (h * .35, r), (h * .42, r * 1.5), (h * .9, r * 1.3), (h, r * .5)], m, (x, .285, 1.62 - h), n=6, bottom=True)
    # The arm: three limbs with fat joints, an iris of rings at its end over a clamped barrel.
    joints = [Vector(p) for p in ((.56, .10, .89), (.68, .04, 1.36), (.30, -.16, 1.62), (.06, -.18, 1.36))]
    for i, (p, q) in enumerate(zip(joints, joints[1:])):
        d = (q - p).normalized()
        L = (q - p).length
        o = b.loft([[(x * k, y * k, z * L) for x, y in ((-.05, -.045), (.05, -.045), (.062, .02), (0, .062), (-.062, .02))] for z, k in ((.02, .7), (.18, 1.2), (.6, .85), (.96, .62))], "hull" if i != 1 else "second", .006)
        o.matrix_world = Matrix.Translation(p) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        b.drum([(-.075, .05), (-.065, .072), (.065, .072), (.075, .05)], "metal" if i else "ink", p, (pi / 2, 0, .3 * i), n=10, bottom=True)
    b.drum([(-.02, .27), (.05, .24)], "ink", (.56, .10, .90), n=10)
    head = joints[-1]
    for j, (r, z, t) in enumerate(((.17, 0, .10), (.125, -.06, -.08), (.085, -.11, .06))):
        b.drum([(-.018, r * .80), (-.022, r), (.018, r * 1.04), (.022, r * .84), (-.018, r * .80)], ("hull", "metal", "second")[j], head + Vector((0, 0, z)), (t, t * .6, 0), n=14)
    b.drum([(-.004, .055), (.004, .06)], "teal", head + Vector((0, 0, -.105)), (.06, .04, 0), n=10, bottom=True)
    b.tube([(.62, .16, .92), (.86, .14, 1.4), (.52, -.10, 1.9), (.12, -.15, 1.46)], .016, "rubber", 7, 4, 28)
    b.loft([[(.04 + x * k, -.16 + y * k, z) for x, y in ((-.24, -.15), (.20, -.17), (.27, 0), (.20, .16), (-.22, .15))] for z, k in ((.885, 1), (.94, 1), (.97, .8), (1.02, .55))], "forged", .008)
    b.drum([(-.36, .03), (-.34, .045), (-.05, .045), (-.04, .062), (.10, .062), (.11, .04), (.30, .036)], "metal", (.02, -.17, 1.075), (0, pi / 2, .16), n=10, bottom=True)
    for i, (x, y, r, h, m) in enumerate(((-.62, -.24, .055, .13, "bone"), (-.50, -.30, .038, .09, "metal"), (.60, -.30, .05, .07, "oxide"))):
        b.drum([(0, r), (h * .8, r), (h, r * .6)], m, (x, y, .893), n=8)
    if b.hi:
        b.greebles(1.1, .4, 13, 5, .003, .016, lambda x, y, z: Vector((-.05 + x, .12 + y * .6, .893 + z)))
        b.gears((-.24, -.27, .93), .09)
        b.strands((.44, .28, 1.62), (.1, -.7, -1), 8, .010)
        for x in (-.7, -.3, .1, .4):
            b.bolt((x, .40, 1.10), .02)


COUNTERS = (press, hive, telemetry, bench)


def assemble(run, seed, modules, image):
    from generators import settings
    from studio import finish
    ops, c, kit = bpy.ops, bpy.context, Kit()

    def lin(h):
        return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in ((h >> s & 255) / 255 for s in (16, 8, 0)))
    # Colours of the first outpost (zonePalettes.ts, projection_sanctuary); the others tint them (stationPalette.ts).
    mats = {k: finish(name, lin(rgb), m, r, g) for k, name, rgb, m, r, g in (
        ("hull", "base:forged", 0x4a5157, .7, .4, 0), ("second", "second:painted", 0x2b3036, .6, .45, 0), ("metal", "metal:brushed", 0x9aa3ab, 1, .35, 0),
        ("forged", "anvil:slag", 0x4a5157, .4, .6, 0), ("oxide", "accent:oxide", 0xa9506c, .3, .6, 0), ("bone", "tin:ceramic", 0x9aa3ab, 0, .4, 0),
        ("ink", "ink:rubber", 0x101215, .1, .6, 0), ("rubber", "hose:rubber", 0x101215, .1, .6, 0), ("gloss", "screen:none", 0x0b0d10, .2, .12, 0),
        ("amber", "light:none.amber", 0xffa030, 0, .5, 3), ("teal", "light:none.teal", 0x2fcabd, 0, .5, 3), ("red", "light:none.red", 0xd1203c, 0, .5, 3))}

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

    b = Build(kit, True, done)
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

    for i, fn in enumerate(COUNTERS):
        for o in made(lambda: fn(b)):
            o.matrix_world = Matrix.Translation((STEP * i, 0, 0)) @ o.matrix_world
    bpy.data.objects.remove(head, do_unlink=True)
    for o in c.scene.objects:
        o["machine"] = 1


def game(kit):
    """The four models the game draws, at most 3,000 triangles each. The master is baked onto them."""
    b = Build(kit, False, lambda o, m, bevel=0.0: o)
    b.bolt = b.greebles = b.strands = b.gears = b.comb = b.wound = lambda *a, **k: None
    for i, fn in enumerate(COUNTERS):
        first = len(kit.parts)
        fn(b)
        faces = 0
        for o in kit.parts[first:]:
            o.matrix_world = Matrix.Translation((STEP * i, 0, 0)) @ o.matrix_world
            faces += sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(fn.__name__, faces, "triangles", flush=True)
