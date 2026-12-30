"""Burst main of Amber Dew: a pipe broke at its elbow, the resin that poured out set, and then the column snapped.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/amber_resin_pillar.py <new dir> \
  --plugins boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, sin, tau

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
PUDDLE = [(-.02, .84), (.035, .8), (.08, .66), (.13, .5)]
# What still stands under each drip like a broken tooth: foot, height, thickness, direction in which it snapped.
TEETH = [(-.14, -.16, 1.24, .3, .6), (-.46, -.12, .72, .2, 2.4), (.27, -.3, .9, .19, 5.2), (-.12, -.5, .5, .18, 4.0), (.36, .04, .42, .16, 1.2), (-.36, .24, .56, .17, 3.1)]
SCRAP = [((-.5, -.42, .06), (-.8, -.6, .5)), ((.12, -.62, .04), (.42, -.86, .38)), ((-.62, .3, .05), (-.92, .34, .4))]  # steel that the resin swallowed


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


def puddle(kit, n):
    rows = [[Vector((-.08 + r * wave(tau * j / n, z * 4) * cos(tau * j / n), -.12 + r * .9 * wave(tau * j / n, z * 4) * sin(tau * j / n), z)) for j in range(n)] for z, r in PUDDLE]
    return kit.loft(rows, smooth=True, caps=(False, True))


def outwards(o, inside):
    """An open skin has no inside of its own, so its faces are turned away from a point."""
    if sum((p.center - inside).dot(p.normal) * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def tooth_radius(k, t, a, z):
    r = TEETH[k][3]
    return r * (.42 + .58 * (1 - t) ** 1.5 + .5 * max(0, .16 - t)) * wave(a + k, z)


def tooth(kit, k, n, m, grow=0.0):
    """One stump. Its top is a slanted, ragged break."""
    x, y, h, r, way = TEETH[k]
    rows = []
    for i in range(n + 1):
        t = i / n
        row = []
        for j in range(m):
            a = tau * j / m
            q = tooth_radius(k, t, a, h * t) + grow
            z = .05 + (h - .05) * t + (cos(a - way) * r * 1.1 + .05 * sin(a * 4 + k)) * t ** 3
            row.append(Vector((x + q * cos(a) + .05 * t * cos(way), y + q * sin(a) + .05 * t * sin(way), z)))
        rows.append(row)
    return outwards(kit.loft(rows, smooth=True, caps=(False, False)), Vector((x, y, h / 2)))


def snapped(kit, k, m):
    """Face of the break: a fan with a deep middle, so it can be lit from inside."""
    x, y, h, r, way = TEETH[k]
    ring = []
    for j in range(m):
        a = tau * j / m
        q = tooth_radius(k, 1, a, h)
        ring.append(Vector((x + q * cos(a) + .05 * cos(way), y + q * sin(a) + .05 * sin(way), h + cos(a - way) * r * 1.1 + .05 * sin(a * 4 + k))))
    mid = sum(ring, Vector()) / m - Vector((0, 0, .05))
    return outwards(kit.loft([ring, [mid + (q - mid) * .12 for q in ring]], caps=(False, True)), Vector((x, y, -9)))


def scrap(kit):
    out = []
    for a, b in SCRAP:
        a, b = Vector(a), Vector(b)
        w = (b - a).cross(Vector((0, 0, 1))).normalized() * .07
        out.append(kit.shard([a - w, a + w, b + w * .5, b - w * .1 + (b - a) * .2], .03))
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
    metal = b.finish("metal:forged", 0xa5884f, 1, .3)
    resin = b.finish("glass:slag", 0x7d5220, .1, .16)
    deep = b.finish("glassdeep:sinew", 0x30180a, .1, .24)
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
        # Older runs under the surface show as darker cords. They follow its folds.
        a, c, r = DRIPS[k]
        a, c = Vector(a), Vector(c)
        for i in range(9 if k == 0 else 4):
            q = tau * i / (9 if k == 0 else 4) + k
            path = []
            for t in (j / 40 for j in range(2, 37)):
                at = a + (c - a) * t + Vector((.03 * sin(t * 5 + k), 0, 0))
                turn = q + t * .5
                w = r * ((1 - t) ** .75 * (.9 + .16 * sin(t * 13 + k)) + (.42 if k == 0 else .05)) * wave(turn, at.z) * .97
                path.append(at + Vector((w * cos(turn), .85 * w * sin(turn), 0)))
            done(kit.tube(path, lambda t, r=r, i=i: r * (.1 if i % 2 else .06) * (1 - .6 * t), 8), deep if i % 3 else resin)
    done(puddle(kit, 120), resin)
    for k, (x, y, h, r, way) in enumerate(TEETH):
        done(tooth(kit, k, 40, 48), resin)
        done(snapped(kit, k, 48), light if k in (0, 2, 3) else deep)
        for i in range(8):
            q = tau * i / 8 + k
            path = []
            for t in (j / 24 for j in range(2, 23)):
                w = tooth_radius(k, t, q, h * t) * .98
                path.append(Vector((x + w * cos(q) + .05 * t * cos(way), y + w * sin(q) + .05 * t * sin(way), .05 + (h - .05) * t + cos(q - way) * r * 1.1 * t ** 3)))
            done(kit.tube(path, lambda t, r=r: r * .09 * (1 - .5 * t), 8), deep if i % 3 else resin)
    for o in scrap(kit):
        done(o, metal, .004)
    top = Vector(DRIPS[0][1])
    for i in range(9):
        a = tau * i / 9
        done(kit.spike(top + Vector((cos(a), sin(a), 0)) * .085, (cos(a) * .3, sin(a) * .3, -1), -.02, .06 + .04 * (i % 3), .06, 5), light if i % 3 else resin)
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
    puddle(kit, 20)
    for k in range(len(TEETH)):
        tooth(kit, k, 5, 9, .008)
        snapped(kit, k, 9)
    scrap(kit)
    for i in range(3, 9, 3):
        a = tau * i / 9
        kit.spike(Vector(DRIPS[0][1]) + Vector((cos(a), sin(a), 0)) * .08, (cos(a) * .3, sin(a) * .3, -1), -.02, .12, .075, 4)
