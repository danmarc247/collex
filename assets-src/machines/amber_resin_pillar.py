"""Burst main of Amber Dew: a pipe broke at its elbow, the resin that poured out set, and then the column snapped.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/amber_resin_pillar.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import facing, sheet, turned
from machine_kit import bezier

WORN, EFFORT = .35, .5
MAIN = [(.5, .5, 0), (.62, .56, 1.5), (.5, .5, 3.3), (-.02, .02, 2.86)]
STRAPS = (.13, .4, .66)
# Drips from the mouth: root, tip, thickness at the root. The first is the column that snapped.
DRIPS = [((-.08, -.06, 2.86), (-.14, -.16, 1.62), .37), ((-.36, -.1, 2.76), (-.42, -.14, 1.9), .15), ((.2, -.22, 2.72), (.26, -.3, 1.72), .14),
         ((-.14, -.32, 2.7), (-.12, -.42, 2.08), .13), ((.3, .02, 2.74), (.36, 0, 2.12), .12), ((-.3, .14, 2.72), (-.36, .18, 2.2), .11)]
STUMP = [(0, .84), (.05, .8), (.1, .62), (.2, .47), (.42, .36), (.7, .27), (.95, .2), (1.14, .17), (1.2, .15)]
PUPS = [((-.6, -.34, .02), (-.64, -.36, .42), .13), ((.42, -.52, .02), (.44, -.55, .62), .15), ((.1, -.72, .02), (.1, -.74, .3), .1)]
CRACKS = [(.3, .5), (2.2, .62), (4.1, .45), (5.3, .7)]


def wave(a, z):
    """Runs and folds of the set resin."""
    return 1 + .09 * sin(3 * a + z * 5) + .07 * sin(5 * a - z * 3 + 1)


def drip(kit, k, n, m, grow=0.0):
    a, b, r = DRIPS[k]
    a, b = Vector(a), Vector(b)
    snapped = k == 0
    rows = []
    for i in range(n + 1):
        t = i / n
        at = a + (b - a) * t + Vector((.03 * sin(t * 5 + k), 0, 0))
        w = r * ((1 - t) ** .75 * (.9 + .16 * sin(t * 13 + k)) + (.42 if snapped else .05)) + grow
        rows.append([at + Vector((w * wave(tau * j / m, at.z) * cos(tau * j / m), w * .85 * wave(tau * j / m, at.z) * sin(tau * j / m), 0)) for j in range(m)])
    return kit.loft(rows, smooth=True)


def stump(kit, n, grow=0.0):
    rows = [[Vector((-.12 + (r + grow) * wave(tau * j / n, z * 1.4) * cos(tau * j / n), -.14 + (r + grow) * .9 * wave(tau * j / n, z * 1.4) * sin(tau * j / n), z)) for j in range(n)] for z, r in STUMP]
    return kit.loft(rows, smooth=True, caps=(False, True))


def pups(kit, m, n):
    out = []
    for a, b, r in PUPS:
        a, b = Vector(a), Vector(b)
        out.append(kit.tube([a + (b - a) * i / n for i in range(n + 1)], lambda t, r=r: r * (1.5 * (1 - t) ** 2 + .35 * (1 - t) + .06), m))
    return out


def mouth(kit, n):
    """Lips of the broken elbow, peeled open."""
    line = bezier(MAIN, 30)
    m = facing(line[-1], line[-1] - line[-3])
    out = []
    for i in range(5):
        a0 = tau * i / 5 + .3
        long = (.3, .18, .34, .14, .26)[i]

        def lip(u, v, a0=a0, long=long):
            a = a0 + (u - .5) * 1.12 * (1 - .75 * v)
            r = .235 + .16 * v * v
            return Vector((r * cos(a), r * sin(a), long * v - .02))
        out.append(turned(sheet(kit, lip, 3 if n < 9 else 12, 2 if n < 9 else 10, .022), m))
    return out


def base(kit):
    return [kit.box((.5, .5, .06), (.62, .6, .12), taper=.94), kit.box((.5, .5, .15), (.46, .44, .08), (0, 0, .3), taper=.9)]


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x30271d, .7, .42)
    second = b.finish("second:oxide", 0x58452f, .5, .5)
    metal = b.finish("metal:brushed", 0xa5884f, 1, .32)
    resin = b.finish("glass:none", 0x9a6a2c, 0, .14)
    deep = b.finish("glassdeep:none", 0x4e3112, 0, .2)
    ink = b.finish("ink:rubber", 0x140e07, .1, .6)
    light = b.finish("light:none", 0xc08a40, 0, .3, 2.4)

    for o in base(kit):
        done(o, hull, .012)
    b.bolts([Matrix.Translation((.5 + x * .25, .5 + y * .24, .12)) for x in (-1, 1) for y in (-1, 1)], .06, metal)
    line = bezier(MAIN, 120)
    done(kit.tube(line, .2, 48), second)
    for t in STRAPS:
        j = int(t * 120)
        d = (line[j + 1] - line[j]).normalized()
        for s in (-.055, .055):
            done(kit.tube([line[j] + d * (s - .035), line[j] + d * (s + .035)], .262, 48), hull, .006)
        m = facing(line[j], d)
        b.bolts([m @ Matrix.Rotation(tau * i / 8, 4, "Z") @ Matrix.Translation((.235, 0, .092)) for i in range(8)], .04, metal)
    for t in range(6, 112, 4):
        d = (line[t + 1] - line[t]).normalized() * .006
        done(kit.tube([line[t] - d, line[t] + d], .206, 48), ink if t % 8 else metal)
    for o in mouth(kit, 30):
        done(o, metal)
    for k in range(len(DRIPS)):
        done(drip(kit, k, 60, 40), resin)
        # Older runs under the surface show as darker cords.
        a, c, r = DRIPS[k]
        a, c = Vector(a), Vector(c)
        for i in range(5):
            q = tau * i / 5 + k
            path = [a + (c - a) * t + Vector((cos(q + t * 1.4), .85 * sin(q + t * 1.4), 0)) * r * ((1 - t) ** .75 * .96 + (.4 if k == 0 else .03)) for t in (j / 30 for j in range(1, 27))]
            done(kit.tube(path, lambda t, r=r: r * .12 * (1 - .7 * t), 8), deep if i % 2 else resin)
    done(stump(kit, 96), resin)
    for i in range(14):
        q = tau * i / 14
        path = [Vector((-.12 + r * wave(q, z * 1.4) * cos(q + z * .5), -.14 + r * .9 * wave(q, z * 1.4) * sin(q + z * .5), z)) for z, r in STUMP[1:]]
        done(kit.tube(path, lambda t: .034 * (1 - .6 * t), 8), deep if i % 3 else resin)
    for o in pups(kit, 28, 24):
        done(o, resin)
    # Both faces of the break still glow, and so do the cracks.
    top, low = Vector(DRIPS[0][1]), Vector((-.12, -.14, 1.2))
    for at, way, r in ((low, 1, .145), (top, -1, .15)):
        for i in range(9):
            a = tau * i / 9
            q = at + Vector((cos(a), sin(a), 0)) * r * .55
            done(kit.spike(q, (cos(a) * .3, sin(a) * .3, way), -.02, .05 + .035 * (i % 3), r * .42, 5), light if i % 3 else resin)
    for a, h in CRACKS:
        pts = []
        for j in range(9):
            z = .12 + h * j / 8
            k = max(i for i, (q, _) in enumerate(STUMP) if q <= z)
            (z0, r0), (z1, r1) = STUMP[k], STUMP[min(k + 1, len(STUMP) - 1)]
            r = r0 + (r1 - r0) * ((z - z0) / max(z1 - z0, 1e-6))
            q = a + .16 * sin(j * 2.3)
            pts.append(Vector((-.12 + r * wave(q, z * 1.4) * cos(q), -.14 + r * .9 * wave(q, z * 1.4) * sin(q), z)))
        done(kit.tube(pts, lambda t: .014 * (1.1 - t), 6), light)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    base(kit)
    line = bezier(MAIN, 11)
    kit.tube(line, .206, 11, tip=False)
    fine = bezier(MAIN, 120)
    for t in STRAPS:
        j = int(t * 120)
        d = (fine[j + 1] - fine[j]).normalized()
        kit.tube([fine[j] - d * .095, fine[j] + d * .095], .268, 12)
    mouth(kit, 5)
    for k in range(len(DRIPS)):
        drip(kit, k, 9 if k == 0 else 6, 13 if k == 0 else 7, .012)
    stump(kit, 20, .012)
    pups(kit, 7, 4)
    for at, way, r in ((Vector((-.12, -.14, 1.2)), 1, .145), (Vector(DRIPS[0][1]), -1, .15)):
        for i in range(3, 9, 3):
            a = tau * i / 9
            kit.spike(at + Vector((cos(a), sin(a), 0)) * r * .5, (cos(a) * .3, sin(a) * .3, way), -.02, .1, r * .5, 4)
