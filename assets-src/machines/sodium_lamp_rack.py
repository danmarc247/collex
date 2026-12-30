"""Flood lamps of the Sodium Lightbox: a round bank of reflectors on a neck of cables, a third of it torn out and hanging.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/sodium_lamp_rack.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, sqrt, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import facing, turned
from machine_kit import bezier

WORN, EFFORT = .35, .5
CELL = .215
FACE = Matrix.Translation((-.08, -.32, 2.2)) @ Matrix.Rotation(-.16, 4, "Z") @ Matrix.Rotation(pi / 2 - .3, 4, "X") @ Matrix.Rotation(.12, 4, "Z")
CELLS = [(q, r) for q in range(-2, 3) for r in range(-2, 3) if abs(q + r) < 3]
LOOSE = [(2, -2), (2, -1), (1, -2), (2, 0), (1, -1)]  # this corner broke off
DROP = Matrix.Translation((.62, -.3, 1.12)) @ Matrix.Rotation(-.7, 4, "Z") @ Matrix.Rotation(pi / 2 + .35, 4, "X") @ Matrix.Rotation(.9, 4, "Z")
LIT, BLIND, SMASHED = (-1, 0), ((0, -2), (-2, 2), (1, 1), (2, -1)), ((0, 1), (-1, 2), (1, -2), (-2, 0), (0, -1))
NECK = [([(.3 * cos(a), .34 + .26 * sin(a), .3), (.62 * cos(a + .5), .5 + .4 * sin(a + .5), 1.1), (.4 * cos(a + 1.3), .6 + .2 * sin(a + 1.3), 1.9), (-.06 + .16 * cos(a + 2), .1, 2.2 + .16 * sin(a + 2))], r)
        for a, r in ((.4, .085), (1.7, .07), (2.9, .09), (4.1, .065), (5.3, .08))]
HANG = [([(.3, -.2, 2.1), (.66, -.1, 2.0), (.8, -.0, 1.6), (.66, -.14, 1.24)], .034), ([(.16, -.2, 1.96), (.36, .1, 1.7), (.5, .1, 1.4), (.54, -.12, 1.16)], .026)]


def seat(c):
    """Frame of a lamp: Z looks out of it."""
    x, y = c[0] * CELL * sqrt(3) + c[1] * CELL * sqrt(3) / 2, c[1] * CELL * 1.5
    if c in LOOSE:
        x0 = 1.4 * CELL * sqrt(3) - 1.2 * CELL * sqrt(3) / 2
        return DROP @ Matrix.Translation((x - x0, y + 1.2 * CELL * 1.5, .05 * sin(c[1] * 3)))
    # The bank is dished, the outer lamps look inwards.
    return FACE @ Matrix.Translation((x, y, .26 * (x * x + y * y))) @ Matrix.Rotation(.2 * x, 4, "Y") @ Matrix.Rotation(-.2 * y, 4, "X")


def lamp(kit, c, part):
    """Six-sided housing, or the reflector in it."""
    r = CELL * .97
    rings = {"shell": [(-.2, r * .42), (-.12, r * .86), (.06, r), (.075, r * .9)], "cup": [(.075, r * .9), (-.03, r * .62), (-.08, r * .3)]}[part]
    o = kit.lathe(rings, 6, top=part == "cup", bottom=part == "shell", smooth=False, turn=pi / 6)
    return turned(o, seat(c))


def ribs(kit, m):
    """Bars behind the bank; two of them end in the air."""
    back = FACE @ Matrix.Translation((0, 0, -.2))
    out = []
    for a, b in (((-.86, -.1), (.42, -.06)), ((-.5, .66), (.3, .62)), ((-.42, -.66), (.36, -.72)), ((-.3, -.9), (-.36, .92)), ((.2, -.86), (.12, .9))):
        out.append(kit.tube([back @ Vector((*a, .06)), back @ Vector(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -.04)), back @ Vector((*b, .06))], .034, m))
    return out


def foot(kit):
    out = [kit.box((0, .36, .16), (.92, .8, .32), (0, 0, .12), taper=.9)]
    for x, y, a in ((-.62, .0, .5), (.66, .1, -.4), (-.5, .86, -.6), (.56, .9, .5)):
        out.append(kit.box((x, y, .05), (.56, .2, .1), (0, 0, a), taper=.86))
    return out


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:painted", 0x40504d, .3, .45)
    base = b.finish("base:forged", 0x6a665e, .6, .42)
    second = b.finish("second:oxide", 0x4c4a45, .5, .5)
    metal = b.finish("metal:brushed", 0xa39d90, .55, .3)
    accent = b.finish("accent:painted", 0xb27c3c, .2, .45)
    glass = b.finish("glass:none", 0x8d897d, .1, .1)
    ink = b.finish("ink:rubber", 0x141311, .1, .6)
    light = b.finish("light:none", 0xd69a50, 0, .4, 3.4)

    for i, o in enumerate(foot(kit)):
        done(o, base if i else second, .014)
    turn = Matrix.Translation((0, .36, 0)) @ Matrix.Rotation(.12, 4, "Z")
    b.panels(.7, .2, 7, 3, .004, .024, lambda x, y, z: turn @ Vector((x, -.385 - z + y * .1, .16 + y)), (second, ink, metal))
    b.panels(.72, .6, 6, 5, .004, .02, lambda x, y, z: turn @ Vector((x, y, .322 + z)), (second, ink, metal))
    b.bolts([turn @ Matrix.Translation((x * .36, y * .3, .32)) for x in (-1, 1) for y in (-1, 1)], .06, metal)
    for c in CELLS:
        m = seat(c)
        done(lamp(kit, c, "shell"), accent if c == (-1, -1) else hull, .006)
        done(lamp(kit, c, "cup"), ink if c in BLIND else light if c == LIT else metal)
        turned(done(kit.lathe([(.07, CELL * .9), (.082, CELL * .9), (.082, CELL * .99), (.07, CELL * .99)], 6, top=False, smooth=False, turn=pi / 6), metal, .002), m)
        for i in range(5):  # steps of the reflector
            z, r = .06 - i * .022, CELL * (.84 - i * .075)
            pts = [m @ Vector((cos(tau * j / 6 + pi / 6) * r, sin(tau * j / 6 + pi / 6) * r, z)) for j in range(7)]
            done(kit.tube(pts, .004, 5), second if c not in BLIND else ink)
        done(turned(kit.lathe([(-.075, .045), (-.03, .045), (.0, .03)], 24), m), light if c == LIT else glass)
        if c in SMASHED:
            for i in range(5):
                a = tau * i / 5 + c[0]
                pts = [(cos(a) * CELL * .82, sin(a) * CELL * .82, .07), (cos(a + .7) * CELL * .82, sin(a + .7) * CELL * .82, .07), (cos(a + .3) * CELL * (.3 + .1 * (i % 3)), sin(a + .3) * CELL * (.3 + .1 * (i % 3)), .07)]
                done(turned(kit.shard(pts, .006), m), glass)
        elif c != LIT and c not in BLIND:
            for i in range(-2, 3):
                done(turned(kit.box((i * .06, 0, .07), (.006, CELL * 1.45 * (1 - abs(i) * .16), .012), bottom=True), m), ink)
        for i in range(4):
            done(turned(kit.lathe([(-.145 - i * .014, CELL * .8 - i * .02), (-.139 - i * .014, CELL * .8 - i * .02)], 6, bottom=True, smooth=False, turn=pi / 6), m), metal if i % 2 else ink)
        b.bolts([m @ Matrix.Translation((cos(tau * j / 3) * CELL * .8, sin(tau * j / 3) * CELL * .8, .075)) for j in range(3)], .024, metal)
    for o in ribs(kit, 20):
        done(o, base)
    for i, (p, r) in enumerate(NECK):
        line = bezier(p, 90)
        host = done(kit.tube(line, r, 26), ink if i % 2 else second)
        if i in (0, 2):
            b.wind(host, (ink, base, accent), seed + i)
        for t in range(6, 88, 9 if i % 2 else 5):
            d = (line[t + 1] - line[t]).normalized() * .016
            done(kit.tube([line[t] - d, line[t] + d], r * 1.13, 26), metal if (t + i) % 3 == 0 else second, .003)
    for i, (p, r) in enumerate(HANG):
        done(kit.tube(bezier(p, 60), r, 18), accent if i else ink)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    foot(kit)
    for c in CELLS:
        lamp(kit, c, "shell")
        lamp(kit, c, "cup")
    ribs(kit, 5)
    for p, r in NECK:
        kit.tube(bezier(p, 9), r * 1.08, 7, tip=False)
    for p, r in HANG:
        kit.tube(bezier(p, 7), r * 1.15, 5, tip=False)
