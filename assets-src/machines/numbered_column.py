"""Archive of the Sub-deck: seven reels threaded on a crooked shaft like vertebrae, their tape run off and heaped on the floor.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/numbered_column.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import random
import sys
from math import cos, pi, sin, tau

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import bezier

WORN, EFFORT = .3, .5
# Height, radius, tilt to the front, tilt to the side, share of the tape that is left, first spoke.
REELS = [(.5, .56, -.1, .06, .84, .2), (.9, .5, .1, -.16, .62, 1.1), (1.3, .56, .34, .1, .9, .5), (1.72, .47, .16, .26, .5, 1.7), (2.12, .54, .42, -.14, .76, .0), (2.54, .44, .2, -.3, .6, .9), (2.88, .36, .52, .12, .8, .4)]
GAP = .085  # half the distance between the flanges
LIT = (2, 4)
TAPES = [  # reel, points of a curve from the reel to the floor, half width
    (2, [(-.42, -.32, 1.24), (-.8, -.62, 1.35), (-.55, -.6, .5), (-.72, -.72, .03)], .075),
    (4, [(.38, -.4, 2.0), (.86, -.66, 2.1), (.52, -.7, .9), (.6, -.62, .03)], .075),
    (6, [(-.2, -.3, 2.76), (-.7, -.62, 3.0), (-.75, -.35, 1.7), (-.62, -.1, .9)], .06),
    (1, [(.4, -.24, .92), (.75, -.4, .86), (.5, -.72, .3), (.1, -.86, .03)], .075),
    (3, [(.3, .3, 1.7), (.72, .55, 1.8), (.8, .4, .7), (.72, .3, .03)], .07),
]
HEAP = [(-.66, -.62, .2, 1.5), (.5, -.62, .2, 1.4), (.0, -.8, .17, 1.3)]  # loops on the floor: x, y, radius, turns


def shaft(z):
    return Vector((.07 * sin(z * 2.1), .12 * sin(z * 1.25), z))


def frame(k):
    z, r, front, side, tape, first = REELS[k]
    return Matrix.Translation(shaft(z)) @ Matrix.Rotation(front, 4, "X") @ Matrix.Rotation(side, 4, "Y") @ Matrix.Rotation(first, 4, "Z")


def turned(o, m):
    o.matrix_world = m @ o.matrix_world
    return o


def flange(kit, r, z, n, thick=.02):
    """Rim of a reel, open between hub and rim."""
    bm = bmesh.new()
    rows = [[bm.verts.new((q * cos(tau * i / n), q * sin(tau * i / n), z + h)) for i in range(n)] for q, h in ((r, thick / 2), (r * .8, thick / 2), (r * .8, -thick / 2), (r, -thick / 2))]
    for a, b in zip(rows, rows[1:] + rows[:1]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.add(bm, smooth=n > 30)


def spokes(kit, k, r, z, thick=.018):
    out = []
    for i in range(3):
        if k == 3 and i == 1:
            continue  # broken out
        a = tau * i / 3
        way, side = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
        p = [way * .08 - side * .1, way * r * .83 - side * .055, way * r * .83 + side * .055, way * .08 + side * .1]
        out.append(kit.shard([q + Vector((0, 0, z + thick / 2)) for q in p], thick))
    return out


def ribbon(kit, path, half, thick, face):
    """A flat band along path. face: the direction its flat side looks to."""
    rows = []
    n = len(path) - 1
    for i, q in enumerate(path):
        way = (path[min(i + 1, n)] - path[max(i - 1, 0)]).normalized()
        flat = Vector(face(i / n))
        side = way.cross(flat).normalized()
        up = side.cross(way).normalized() * thick / 2
        rows.append([q - side * half + up, q + side * half + up, q + side * half - up, q - side * half - up])
    return kit.loft(rows, smooth=False)


def tapes(kit, n, thick):
    out = []
    for i, (k, p, half) in enumerate(TAPES):
        turn = .6 + i * 1.7

        def face(t, turn=turn, p=p):
            a = turn + 2.6 * t
            way = Vector((p[0][0], p[0][1], 0)).normalized()
            return way * cos(a * .5) + Vector((0, 0, .55)) + Vector((-way.y, way.x, 0)) * sin(a) * .8
        out.append(ribbon(kit, bezier(p, n), half, thick, face))
    return out


def heap(kit, n, thick):
    """Tape on the floor, lying in flat loops on top of each other."""
    out = []
    for i, (x, y, r, turns) in enumerate(HEAP):
        a0 = random.Random(i + 3).random() * 6

        def at(t, x=x, y=y, r=r, turns=turns, a0=a0):
            a = a0 + t * turns * tau
            return Vector((x + (r + .12 * t) * cos(a) + .1 * t, y + (r * .8) * sin(a), .045 + .05 * t + .035 * (1 + sin(a * 1.5)) * t))
        out.append(ribbon(kit, [at(j / n) for j in range(n + 1)], .055, thick, lambda t, i=i: (.25 * sin(t * 8 + i), .3, 1)))
    return out


def head():
    """Arm behind the reels with the hoses that fed the reading heads."""
    return bezier([(0, .42, .2), (.05, .82, 1.0), (0, .86, 2.3), (.02, .3, 3.06)], 40)


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x44525e, .6, .4)
    base = b.finish("base:oxide", 0x57564e, .4, .5)
    metal = b.finish("metal:brushed", 0x8fa0ac, 1, .28)
    second = b.finish("second:brushed", 0x6a7985, .85, .34)
    accent = b.finish("accent:painted", 0x8d6c3a, .2, .45)
    film = b.finish("film:none", 0x1b242d, .35, .2)
    ink = b.finish("ink:rubber", 0x10141a, .1, .6)
    light = b.finish("light:none", 0x68afd4, 0, .4, 4)

    done(kit.lathe([(0, .52), (.06, .52), (.1, .47), (.24, .43), (.28, .34)], 10, smooth=False), hull, .012)
    b.bolts([Matrix.Translation((.49 * cos(a), .49 * sin(a), .075)) for a in (tau * (i + .5) / 10 for i in range(10))], .05, metal)
    b.panels(.9, .1, 16, 2, .003, .02, lambda x, y, z: Vector(((.44 + z) * sin(x * 3), -(.44 + z) * cos(x * 3), .17 + y)), (hull, ink, metal))
    done(kit.tube([shaft(.2 + 2.86 * i / 60) for i in range(61)], .06, 32), metal)
    for i in range(7):
        done(kit.tube([shaft(.72 + i * .4 - .01), shaft(.72 + i * .4 + .035)], .1, 32), second, .004)
    for k, (z, r, front, side, tape, first) in enumerate(REELS):
        m = frame(k)
        face = accent if k == 3 else second if k % 2 else metal
        for s in (-1, 1):
            turned(done(flange(kit, r, s * GAP, 96), face, .005), m)
            for o in spokes(kit, k, r, s * GAP):
                turned(done(o, face, .005), m)
            turned(done(kit.lathe([(-.016, .13), (.0, .14), (.016, .13)], 64, (0, 0, s * (GAP + .008)), bottom=True), metal, .003), m)
            for i in range(24 if s > 0 else 0):
                a = tau * i / 24
                turned(done(kit.box((r * .9 * cos(a), r * .9 * sin(a), GAP + .012), (.05 if i % 6 else .1, .01, .006), (0, 0, a), bottom=True), ink), m)
            b.bolts([m @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((.1, 0, GAP + .02)) for a in (.5, 2.6, 4.7)] if s > 0 else [m], .03, metal)
        # Wound tape: many thin edges, one of them lit.
        full = r * (.3 + .62 * tape)
        turned(done(kit.lathe([(-GAP + .02, full), (GAP - .02, full)], 96, bottom=True), film), m)
        for i in range(9):
            q = .16 + (full - .17) * i / 9
            turned(done(kit.lathe([(GAP - .02, q), (GAP - .012, q), (GAP - .012, q + .012 + .01 * (i % 3)), (GAP - .02, q + .012 + .01 * (i % 3))], 96, top=False), light if k in LIT and i in (5, 6, 8) else second if i % 4 == 1 else ink), m)
        if k in LIT:
            turned(done(kit.lathe([(-.014, full + .004), (.014, full + .004)], 96, top=False), light), m)
    for o in tapes(kit, 60, .006) + heap(kit, 90, .006):
        done(o, film)
    line = head()
    host = done(kit.tube(line, lambda t: .06 - .02 * t, 24), base)
    b.wind(host, (ink, second, base), seed)
    for t in (6, 14, 22, 30):
        d = (line[t + 1] - line[t]).normalized() * .03
        done(kit.tube([line[t] - d, line[t] + d], .078, 24), metal, .004)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    kit.lathe([(0, .52), (.06, .52), (.24, .435), (.28, .34)], 10, smooth=False)
    kit.tube([shaft(.2 + 2.86 * i / 6) for i in range(7)], .064, 6)
    for k, (z, r, front, side, tape, first) in enumerate(REELS):
        m = frame(k)
        for s in (-1, 1):
            turned(flange(kit, r, s * GAP, 12, .024), m)
            for o in spokes(kit, k, r, s * GAP, .022):
                turned(o, m)
        full = r * (.3 + .62 * tape)
        turned(kit.lathe([(-GAP + .02, full), (GAP - .014, full)], 12, bottom=True), m)
    tapes(kit, 7, .012)
    heap(kit, 12, .012)
    kit.tube(head()[::5], lambda t: .072 - .02 * t, 5)
