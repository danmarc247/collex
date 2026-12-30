"""Bearing of the White Void: a race as tall as a room that burst, its balls jammed at the bottom, one on the floor.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/armillary_ring.py <new dir> \
  --plugins discombobulator,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import arc, facing, turned
from machine_kit import bezier

WORN, EFFORT = .3, .5
MID = Matrix.Translation((0, 0, 1.52)) @ Matrix.Rotation(-.12, 4, "X") @ Matrix.Rotation(.18, 4, "Z")
R, BALL = 1.36, .19
OPEN = (.62, 1.5)  # the outer race is missing between these angles
INNER = Matrix.Translation((-.03, .02, -.13)) @ Matrix.Rotation(.13, 4, "X")
RI = .84
BALLS = [(a, 0) for a in (2.0, 2.37, 2.74, 3.11, 3.48, 3.85, 4.25, 4.9, 5.75, .28)]
OUT = [(-.09, -.24), (.06, -.24), (.12, -.17), (.12, .17), (.06, .24), (-.09, .24), (-.03, .1), (-.03, -.1)]
IN = [(.08, -.2), (.02, -.1), (.02, .1), (.08, .2), (-.07, .2), (-.12, .13), (-.12, -.13), (-.07, -.2)]
SPLIT = 4.55  # the inner race cracked here


def opened(t):
    """The free end of the outer race sprang outwards."""
    return .0 if t < .8 else .55 * ((t - .8) / .2) ** 1.6


def races(kit, n, m):
    outer = arc(kit, R, OPEN[1], OPEN[0] + tau, OUT, n, lambda t: opened(1 - t) * .28)
    a = arc(kit, RI, SPLIT + .05, SPLIT + pi * .9, IN, m)
    c = arc(kit, RI, SPLIT + pi * .9 + .03, SPLIT + tau - .05, IN, m, lambda t: -.09 * t * t)
    return [turned(outer, MID), turned(a, MID @ INNER), turned(c, MID @ INNER)]


def spots():
    out = []
    for a, _ in BALLS:
        r = (R + RI) / 2 - .0 + (.02 if 2 < a < 4.3 else .06)
        out.append((MID @ Vector((sin(a) * r, 0, cos(a) * r - .05)), a))
    return out + [(Vector((1.12, -.62, BALL)), 1.0)]


def cradle(kit):
    """Two wedges and the plate that keep it from rolling."""
    out = [kit.box((0, .02, .045), (1.7, .86, .09), taper=.95)]
    for s in (-1, 1):
        rows = [[Vector((s * x, y, z)) for x, y, z in ((.28, w, .09), (.92, w, .09), (.92, w, .5), (.74, w, .52), (.44, w, .2), (.28, w, .12))] for w in (-.34, -.2)]
        out.append(kit.loft(rows))
        rows = [[p + Vector((0, .62, 0)) for p in row] for row in rows]
        out.append(kit.loft(rows))
    return out


def cage(kit, m):
    """Torn strip that kept the balls apart."""
    pts = [MID @ Vector((sin(a) * 1.1, -.17 - k, cos(a) * 1.1 - .05)) for a, k in ((4.3, .0), (4.75, .02), (5.2, .05), (5.6, .16), (5.9, .34), (6.05, .5))]
    return kit.tube([pts[0], *pts[1:]], .04, m, flat=.35)


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:painted", 0xdad9de, .1, .4)
    base = b.finish("base:forged", 0xaaa8b1, .6, .42)
    metal = b.finish("metal:forged", 0xc0c2ca, 1, .16)
    second = b.finish("second:oxide", 0x8f8d97, .5, .5)
    accent = b.finish("accent:painted", 0x8c5476, .2, .45)
    ink = b.finish("ink:rubber", 0x2f2b35, .1, .6)
    light = b.finish("light:none", 0xece9f2, 0, .4, 2.6)

    for o in races(kit, 160, 90):
        done(o, hull, .008)
    # Ground track in the grooves, tick marks on the faces, bolts, plates on the back of the race.
    done(turned(arc(kit, R, OPEN[1] + .15, OPEN[0] + tau - .3, [(-.034, -.085), (-.026, -.085), (-.026, .085), (-.034, .085)], 160), MID), metal)
    done(turned(arc(kit, RI, SPLIT + .1, SPLIT + pi * .88, [(.02, -.085), (.026, -.085), (.026, .085), (.02, .085)], 90), MID @ INNER), metal)
    for i in range(92):
        a = OPEN[1] + .2 + i * (tau - 1.4) / 92
        long = .1 if i % 8 == 0 else .05
        o = kit.box((0, -.243, R - .02 + (.1 - long) / 2 - .03), (.012 if i % 8 else .022, .008, long), bottom=True)
        done(turned(o, MID @ Matrix.Rotation(a, 4, "Y")), ink)
    for i in range(14):
        a = OPEN[1] + .35 + i * .36
        m = MID @ Matrix.Rotation(a, 4, "Y") @ Matrix.Translation((0, -.24, R + .015))
        b.bolts([m @ Matrix.Rotation(pi / 2, 4, "X")], .055, metal)
    for i in range(9):
        a = OPEN[1] + .5 + i * .52
        b.panels(.42, .26, 6, 4, .003, .014, lambda x, y, z, a=a: MID @ Vector((sin(a + x / R) * (R + .121 + z), y, cos(a + x / R) * (R + .121 + z))), (hull, ink, metal))
    done(turned(arc(kit, R, 2.4, 3.7, [(.02, -.248), (.05, -.248), (.05, -.236), (.02, -.236)], 60), MID), light)
    done(turned(arc(kit, R, 4.2, 4.9, [(.02, -.248), (.09, -.248), (.09, -.236), (.02, -.236)], 40), MID), accent)
    done(turned(arc(kit, RI, SPLIT + 1.0, SPLIT + 2.5, [(-.06, -.205), (-.035, -.205), (-.035, -.19), (-.06, -.19)], 60), MID @ INNER), light)
    # Broken faces.
    for a, way in ((OPEN[1], -1), (OPEN[0], 1)):
        r = R + (.154 if way < 0 else 0)
        for i in range(10):
            p = MID @ Vector((sin(a) * (r - .03 + .013 * i), -.2 + .045 * i, cos(a) * (r - .03 + .013 * i)))
            d = MID.to_3x3() @ Vector((cos(a) * way, 0, -sin(a) * way))
            done(kit.spike(p, d, -.03, .05 + .03 * (i % 3), .045, 5), metal if i % 2 else second)
    for k, (at, a) in enumerate(spots()):
        m = second if k in (3, 8) else metal
        done(kit.ball(at, BALL, 64, 40), m)
        done(turned(kit.lathe([(-.012, BALL + .002), (.012, BALL + .002)], 64, top=False), facing(at, (sin(a * 3), cos(a * 2), .5))), ink if k % 2 else second)
    for o in cradle(kit):
        done(o, base, .012)
    b.bolts([Matrix.Translation((x, y, .09)) for x in (-.78, .78) for y in (-.36, .0, .4)], .06, metal)
    done(cage(kit, 16), second)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    races(kit, 34, 13)
    for a, way in ((OPEN[1], -1), (OPEN[0], 1)):
        r = R + (.154 if way < 0 else 0)
        for i in (2, 5, 8):
            p = MID @ Vector((sin(a) * (r - .03 + .013 * i), -.2 + .045 * i, cos(a) * (r - .03 + .013 * i)))
            kit.spike(p, MID.to_3x3() @ Vector((cos(a) * way, 0, -sin(a) * way)), -.03, .12, .07, 4)
    for at, _ in spots():
        kit.ball(at, BALL * 1.015, 10, 7)
    cradle(kit)
    cage(kit, 4)
