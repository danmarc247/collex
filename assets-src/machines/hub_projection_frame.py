"""Screen of Outpost-04: a picture stretched like a hide in a bent frame, slashed, with one part that still shows something.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/hub_projection_frame.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import facing, sheet, tear, turned
from machine_kit import bezier

WORN, EFFORT = .35, .5
A, B, C, D = (-.98, .06, .28), (1.02, .1, .5), (.84, -.1, 3.0), (-1.06, .26, 2.62)  # corners of the frame
BARS = [([A, (-1.12, .1, 1.1), (-.92, .2, 1.9), D], .075), ([D, (-.4, .22, 2.86), (.3, -.02, 2.84), C], .075),
        ([C, (.98, -.02, 2.2), (.9, .12, 1.3), B], .075), ([B, (.4, .02, .36), (-.4, .1, .42), A], .06)]
LEGS = [((-.98, .06, .3), (-1.12, -.5, 0)), ((-.98, .06, .3), (-.86, .68, 0)), ((1.02, .1, .52), (1.18, -.42, 0)), ((1.02, .1, .52), (.98, .74, 0))]
STRIPS = 7
# How far each strip still reaches from the top, and how much its end curls towards the player.
CUT = [(1, 0), (1, 0), (.56, .5), (.74, .34), (1, 0), (.36, .3), (1, 0)]
LIT = [(0, .1, .46), (1, .16, .88), (2, .14, .5), (3, .3, .66), (4, .52, .8)]  # strip, from, to


def corner(x, z):
    """Point of the skin for x and z from 0 to 1, z counted from the top."""
    top = Vector((-.9, .22, 2.5)).lerp(Vector((.72, -.06, 2.84)), x)
    low = Vector((-.84, .08, .52)).lerp(Vector((.86, .1, .68)), x)
    p = top.lerp(low, z)
    # Pulled at the hooks, hollow in the middle.
    p.y += .17 * sin(pi * x) * sin(pi * z) - .025 * cos(x * tau * 3.5) * (1 - 2 * abs(z - .5))
    p.z -= .05 * sin(pi * x) * (1 - z) - .05 * sin(pi * x) * z
    return p


def skin(k, off=0.0):
    reach, curl = CUT[k]

    def place(u, v):
        x = (k + .03 + .94 * u) / STRIPS
        p = corner(x, v * reach)
        if curl:
            q = max(0, (v - .45) / .55)
            p += Vector((.16 * q * (1 if k % 2 else -1) * (u - .2), -curl * 1.5 * q * q, curl * .7 * q ** 3))
            p.z += .12 * q * u * (1 if k == 2 else -1)
        p.y -= off
        return p
    return place


def part_of(place, u0, u1, v0, v1):
    return lambda u, v: place(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v)


def hooks():
    """From the edge of the skin to the frame."""
    out = []
    top, low = bezier(BARS[1][0], 20), bezier(BARS[3][0], 20)[::-1]
    for k in range(STRIPS):
        x = (k + .5) / STRIPS
        out.append((corner(x, 0), top[round(1 + x * 18)]))
        if CUT[k][0] == 1:
            out.append((corner(x, 1), low[round(1 + x * 18)]))
    left, right = bezier(BARS[0][0], 20)[::-1], bezier(BARS[2][0], 20)
    for z in (.18, .4, .62, .84):
        out.append((corner(.005, z), left[round(z * 20)]))
        out.append((corner(.995, z), right[round(z * 20)]))
    return out


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x4a5157, .7, .4)
    second = b.finish("second:oxide", 0x2b3036, .5, .5)
    metal = b.finish("metal:brushed", 0x9aa3ab, 1, .28)
    hide = b.finish("hide:cloth", 0x59616a, .1, .55)
    accent = b.finish("accent:painted", 0x8a4259, .2, .45)
    ink = b.finish("ink:rubber", 0x101215, .1, .6)
    light = b.finish("light:none", 0x2fcabd, 0, .4, 1.9)

    for i, (p, r) in enumerate(BARS):
        line = bezier(p, 90)
        done(kit.tube(line, r, 32), hull)
        for t in range(8, 86, 11):
            d = (line[t + 1] - line[t]).normalized() * .028
            done(kit.tube([line[t] - d, line[t] + d], r * 1.22, 32), accent if (t + i) % 5 == 0 else second, .005)
            b.bolts([facing(line[t] + Vector((0, -r * 1.2, 0)), (0, -1, 0))], .04, metal)
    for i, q in enumerate((A, B, C, D)):
        done(kit.ball(q, .135, 40, 24, (1, .8, 1)), second)
        done(turned(kit.lathe([(-.13, .07), (.13, .07)], 32, bottom=True), facing(q, (0, 1, 0))), metal, .008)
    for a, c in LEGS:
        done(kit.tube([a, c], .042, 20), second)
        done(kit.lathe([(0, .11), (.03, .11), (.05, .06)], 32, c), hull, .006)
    b.bolts([Matrix.Translation(Vector(c) + Vector((x, 0, .03))) for _, c in LEGS for x in (-.075, .075)], .035, metal)
    for k in range(STRIPS):
        place = skin(k)
        done(sheet(kit, place, 12, 60, .012), hide)
        # Seams along both edges and stitches across.
        for u in (.04, .96):
            done(kit.tube([place(u, v / 40) + Vector((0, -.004, 0)) for v in range(41)], .008, 6), ink)
        for v in range(1, 24):
            if (v * 7 + k * 5) % 11 < 3:
                done(kit.tube([place(u / 6, v / 24) + Vector((0, -.004, 0)) for u in range(7)], .0045, 5), second)
    # What is left of the picture: broken rows of a face that nobody can name.
    for k, v0, v1 in LIT:
        place = skin(k, .006)
        rows = int((v1 - v0) * CUT[k][0] * 58)
        for i in range(rows):
            v = v0 + (v1 - v0) * i / rows
            z = v * CUT[k][0]
            for j in range(4):
                x = (k + (j + .5) / 4) / STRIPS
                e = ((x - .36) / .3) ** 2 + ((z - .42) / .34) ** 2
                eye = ((x - .27) / .07) ** 2 + ((z - .36) / .05) ** 2 < 1 or ((x - .47) / .07) ** 2 + ((z - .37) / .05) ** 2 < 1
                gone = (i * 13 + j * 7 + k * 3) % 9 == 0 or ((x - .37) / .1) ** 2 + ((z - .62) / .045) ** 2 < 1
                if e < 1 and not eye and not gone:
                    w = .235 if (i + j) % 3 else .15
                    done(sheet(kit, part_of(place, .02 + j * .24, .02 + j * .24 + w, v, v + .62 / 58 / CUT[k][0]), 2, 1, .002), light)
    for p, q in hooks():
        done(kit.tube([p, q], .011, 8), metal)
        done(kit.ball(p, .024, 16, 10), metal)
        done(kit.tube([q + (p - q) * .12, q + (p - q) * .42], .021, 10), ink)
    host = done(kit.tube(bezier([(1.02, .16, .6), (1.3, .4, 1.0), (1.22, .3, 2.2), (.86, .0, 2.96)], 80), .032, 18), ink)
    b.wind(host, (second, ink, accent), seed)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    for p, r in BARS:
        kit.tube(bezier(p, 7), r * 1.1, 7, tip=False)
    for q in (A, B, C, D):
        kit.ball(q, .14, 8, 5, (1, .85, 1))
    for a, c in LEGS:
        kit.tube([a, c], .046, 5, tip=False)
        kit.lathe([(0, .115), (.045, .08)], 7, c)
    for k in range(STRIPS):
        sheet(kit, skin(k, .004), 2, 9 if CUT[k][1] else 7, .018)
    for p, q in hooks():
        kit.tube([p, q], .018, 3, tip=False)
    kit.tube(bezier([(1.02, .16, .6), (1.3, .4, 1.0), (1.22, .3, 2.2), (.86, .0, 2.96)], 8), .042, 5, tip=False)
