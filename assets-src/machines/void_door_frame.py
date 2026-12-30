"""Vault door of the White Void: a slab as thick as an arm, punched through from the other side, its metal peeled out like petals.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/void_door_frame.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import atan2, cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import facing, sheet, strands, turned
from machine_kit import bezier

WORN, EFFORT = .3, .5
SLAB = Matrix.Translation((0, .1, .1)) @ Matrix.Rotation(.055, 4, "Y") @ Matrix.Rotation(-.07, 4, "X")
W, H, T = .98, 2.86, .17  # half width, height, half thickness
HOLE = Vector((-.1, 0, 1.72))
R = .5
PETALS = [(.1, .62, .5), (.95, .8, .34), (1.75, .7, .62), (2.6, .82, .42), (3.4, .66, .66), (4.15, .8, .36), (4.95, .74, .58), (5.72, .62, .4)]  # angle, length, how far it curls back
BOLTS = [(.42, .26), (.98, .1), (1.9, .3), (2.45, .16)]  # height and what is left of the lock bolts
CABLES = [([(-.96, .3, 2.7), (-1.5, .42, 2.5), (-1.42, .4, .9), (-1.2, .3, .05)], .036), ([(-.96, .34, 2.4), (-1.3, .5, 2.1), (-1.24, .5, 1.0), (-1.0, .52, .05)], .028)]


def outline(n):
    """Points round the slab that always hold its four corners, with the angle seen from the hole."""
    corners = [(W, 0), (W, H), (-W, H), (-W, 0)]
    out = []
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        for j in range(n):
            out.append(Vector((a[0] + (b[0] - a[0]) * j / n, 0, a[1] + (b[1] - a[1]) * j / n)))
    # One upper corner is folded down.
    return [p + Vector((0, 0, -.5 * max(0, p.x - .45) * max(0, (p.z - 2.3) / .56))) for p in out]


def rough(a):
    return R * (1 + .1 * sin(a * 5 + 1) + .06 * sin(a * 9))


def slab(kit, n):
    edge = outline(n)
    ring = []
    for p in edge:
        a = atan2(p.x - HOLE.x, p.z - HOLE.z)
        ring.append(HOLE + Vector((sin(a), 0, cos(a))) * rough(a))
    mid = [q.lerp(p, .34) for p, q in zip(edge, ring)]
    c = .035

    def at(row, y, pull=0.0):
        return [Vector((p.x * (1 - pull / W), y, p.z + (pull if p.z < 1 else -pull))) for p in row]
    rows = [at(ring, T * .5), at(mid, T), at(edge, T, c), at(edge, T - c), at(edge, -T + c), at(edge, -T, c), at(mid, -T - .03), at(ring, -T - .11), at(ring, T * .5)]
    return turned(kit.loft(rows, caps=(False, False)), SLAB)


def petal(kit, k, nu, nv):
    a0, long, curl = PETALS[k]

    def place(u, v):
        a = a0 + (u - .5) * .74 * (1 - .86 * v ** 1.3) + .1 * v * sin(k * 2)
        r = rough(a) - .02 + long * curl * v ** 1.6
        y = -T - .06 - long * sin(min(1.5, v * (1.5 - curl * .4))) * .8
        return HOLE + Vector((sin(a) * r, y - .03 * sin(v * 9 + k) * v, cos(a) * r))
    return turned(sheet(kit, place, nu, nv, .035, smooth=nu > 4), SLAB)


def frame(kit):
    """What the door still stands in."""
    out = [kit.box((0, .1, .07), (2.5, .74, .14), taper=.95)]
    for s, h in ((-1, 1.46), (1, .82)):
        out.append(kit.loft([[Vector((s * x, y, z)) for x, y in ((1.0, -.22), (1.2, -.22), (1.2, .42), (1.0, .42))] for z in (.1, h * .8)] + [
            [Vector((s * x, y, h * (.8 + k))) for x, y, k in ((1.0, -.22, .05), (1.2, -.2, .2), (1.2, .4, .12), (1.0, .42, .3))]], caps=(False, True)))
    for x in (-.62, .66):
        out.append(kit.loft([[Vector((x + dx, y, z)) for y, z in ((.24, .12), (.8, .12), (.8, .2), (.3, 1.05))] for dx in (-.05, .05)]))
    return out


def locks(kit, n):
    out = []
    for z, long in BOLTS:
        out.append(turned(kit.tube([(W - .05, 0, z), (W + long, 0, z)], .075, n), SLAB))
    for z in (.6, 2.2):
        out.append(turned(kit.tube([(-W - .07, -.02, z - .2), (-W - .07, -.02, z + .2)], .1, n), SLAB))
    return out


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:painted", 0xdad9de, .1, .4)
    base = b.finish("base:forged", 0xaaa8b1, .6, .42)
    second = b.finish("second:oxide", 0x7f7d88, .5, .5)
    metal = b.finish("metal:brushed", 0xc0c2ca, 1, .22)
    accent = b.finish("accent:painted", 0x8c5476, .2, .45)
    ink = b.finish("ink:rubber", 0x2f2b35, .1, .6)
    light = b.finish("light:none", 0xece9f2, 0, .4, 2.8)

    for o in frame(kit):
        done(o, base, .014)
    b.bolts([Matrix.Translation((x, y, .14)) for x in (-1.1, -.4, .4, 1.1) for y in (-.2,)], .06, metal)
    done(slab(kit, 24), hull)
    # Armour plates round the hole, seams, rivets along the edge and a stripe at the foot.
    for x, z, w, h in ((-.72, 2.52, .4, .5), (-.2, 2.62, .5, .3), (-.78, .55, .3, .6), (-.05, .55, .9, .5), (.72, .62, .34, .7), (.76, 1.65, .28, .8)):
        for s in (-1, 1):
            b.panels(w, h, 5, 6, .004, .024, lambda u, v, d, x=x, z=z, s=s: SLAB @ Vector((x + u * -s, s * (T + .002 + d), z + v)), (hull, ink, metal))
    b.bolts([SLAB @ facing((x, -T, z), (0, -1, 0)) for x, z in [(s * .9, .16 + i * .29) for s in (-1, 1) for i in range(8)] + [(-.6 + i * .3, .14) for i in range(5)]], .045, metal)
    for i in range(9):
        done(turned(kit.shard([(-.86 + i * .2, -T - .006, .2), (-.78 + i * .2, -T - .006, .2), (-.7 + i * .2, -T - .006, .29), (-.78 + i * .2, -T - .006, .29)], .004), SLAB), accent)
    for k in range(len(PETALS)):
        done(petal(kit, k, 16, 40), metal)
        a = PETALS[k][0]
        for i in range(4):
            q = a + (i - 1.5) * .15
            p = HOLE + Vector((sin(q), 0, cos(q))) * (rough(q) + .02)
            done(turned(kit.spike(p + Vector((0, -T - .05, 0)), (sin(q) * .7, -1, cos(q) * .7), 0, .08 + .04 * (i % 2), .03, 5), SLAB), second)
    # Layers inside the slab, and the current that still leaks out of them.
    for y, m, r in ((.02, ink, .03), (-.05, second, .035), (-.11, light, .02), (-.17, ink, .03)):
        ring = [HOLE + Vector((sin(a), 0, cos(a))) * (rough(a) + .008) + Vector((0, y, 0)) for a in (tau * i / 96 for i in range(97))]
        for lo, hi in ((0, 40), (46, 71), (76, 97)) if m is light else ((0, 97),):
            done(turned(kit.tube(ring[lo:hi], r, 10), SLAB), m)
    for a in (1.3, 3.0, 4.6):
        end = SLAB @ (HOLE + Vector((sin(a), 0, cos(a))) * R)
        strands(b, end, SLAB.to_3x3() @ Vector((-sin(a), -.5, -cos(a))), .05, ink, seed + int(a * 10), 9, .2)
    for i, o in enumerate(locks(kit, 40)):
        done(o, metal if i < 4 else second, .008)
    for i, (z, long) in enumerate(BOLTS):
        strands(b, SLAB @ Vector((W + long, 0, z)), (1, 0, 0), .06, metal, seed + i, 9, .03)
    for i, (p, r) in enumerate(CABLES):
        host = done(kit.tube(bezier(p, 80), r, 20), ink)
        b.wind(host, (ink, second, accent), seed + i)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    frame(kit)
    slab(kit, 6)
    for k in range(len(PETALS)):
        petal(kit, k, 3, 6)
    locks(kit, 9)
    for p, r in CABLES:
        kit.tube(bezier(p, 9), r * 1.2, 5, tip=False)
