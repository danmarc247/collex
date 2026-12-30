"""Mast of the Polarized Prism: dark crystal slabs, split and shifted, held by a machine rail; a few edges break the light.

Detailed master, metres, Z up, front to -Y, 3.2 m high. From the checkout root:
blender-game-assets compose assets-src/machines/prism_spire.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import bezier

WORN, EFFORT = .15, .5
# Slabs: outline in x and z, middle depth, half thickness, turn and lean, tone. The largest has broken and its upper
# half has jumped to the side and forward.
SLABS = [
    ([(-.3, .2), (-.12, .2), (-.105, .7), (-.13, 1.0), (-.12, 1.34), (-.2, 1.3), (-.4, 1.52), (-.37, .8)], -.05, .1, .2, 0, 0),
    ([(-.17, 1.58), (.02, 1.45), (.095, 1.27), (.085, 1.7), (.03, 2.1), (.06, 2.45), (.03, 2.78), (-.1, 2.8), (-.2, 2.2)], -.1, .1, .28, .05, 1),
    ([(-.02, .2), (.36, .2), (.45, .9), (.38, 1.2), (.5, 1.62), (.3, 1.9), (.24, 2.28), (.08, 2.02), (.02, 1.1)], .16, .07, -.65, .15, 2),
    ([(-.42, .2), (-.2, .2), (-.18, .9), (-.3, 1.62), (-.36, 2.16), (-.47, 1.7), (-.5, .8)], .13, .06, .6, -.13, 1),
    ([(.12, .2), (.36, .2), (.4, .62), (.27, 1.06), (.2, .72)], -.23, .05, -.3, .16, 2),
    ([(-.36, .2), (-.12, .2), (-.2, .52), (-.35, .84)], -.25, .045, .5, -.14, 0),
    ([(-.36, 1.68), (-.24, 1.6), (-.2, 1.86), (-.3, 2.12)], -.12, .04, .3, -.2, 2),
    ([(.27, 1.12), (.37, 1.08), (.36, 1.24), (.29, 1.21)], -.2, .035, -.4, .3, 0),
    ([(-.3, 1.44), (-.18, 1.4), (-.13, 1.5), (-.25, 1.6)], -.2, .035, .1, .5, 1),
    # The other sides of the split that runs down through both halves.
    ([(-.09, .2), (.12, .2), (.2, .74), (.17, 1.28), (.02, 1.17), (-.05, 1.32), (-.06, 1.0), (-.04, .7)], -.05, .1, .2, 0, 0),
    ([(.17, 1.3), (.25, 1.36), (.36, 1.3), (.42, 2.0), (.36, 2.72), (.17, 2.76), (.19, 2.4), (.15, 2.05), (.18, 1.65)], -.1, .1, .28, .05, 1),
]
# Both sides of the split turn about the foot of the whole slab, x and z.
PIVOT = {0: (-.1, .2), 9: (-.1, .2), 1: (.1, 1.26), 10: (.1, 1.26)}
# Edges that split the light: slab, first and last corner, colour.
EDGES = [(0, 4, 6, "teal"), (9, 3, 5, "teal"), (1, 0, 2, "red"), (10, 0, 2, "red"), (10, 3, 4, "teal"), (2, 4, 6, "red"), (4, 2, 3, "teal"), (3, 4, 5, "red")]
# The broken signal in the split: slab whose frame it stands in, then height, middle and width at its lower and upper end.
SIGNAL = [(0, (.5, -.07, .035), (1.24, -.09, .06)), (1, (1.36, .13, .07), (2.6, .115, .11))]
SIGNAL_Y, LINE, PITCH = -.055, .032, .05
FOOT = [(0, .5), (.07, .5), (.17, .42), (.24, .4)]
# Clamps: height, middle, inner and outer radius, first and last angle. The upper one has lost half its ring.
CLAMPS = [(.36, (0, 0), .4, .47, -2.5, 2.5)]
JAWS = [(1.02, -.44, .1, .3), (1.86, .42, -.02, -.25), (2.5, .36, .02, -.2)]  # height, x, y and turn of the grips on the slabs
RAIL = [(.0, .43, .1), (.0, .43, 2.78)]
PRISM = [(-.3, 2.72), (.2, 2.6), (.42, 3.02), (.12, 3.2), (-.2, 3.1)]  # outline of the dark prism in the head, x and z
HOSES = [([(-.36, .1, .2), (-.56, -.05, .9), (-.5, .1, 1.3), (-.3, .26, 1.52)], .045), ([(.3, .3, .2), (.56, .36, 1.2), (.52, .34, 2.0), (.2, .34, 2.5)], .05),
         ([(.36, -.16, .18), (.54, -.3, .5), (.5, -.12, .95), (.34, .12, 1.48)], .032)]


def clamp(kit, c, n, grow=0.0):
    z, at, r0, r1, a0, a1 = c
    return kit.shell([(z - .085 - grow, r1 - .02), (z - .06, r1 + grow), (z + .06, r1 + grow), (z + .085 + grow, r1 - .02)], a0, a1, r1 - r0, n, (at[0], at[1], 0))


def prism(kit, inset=0.0, y=-.2, deep=.4):
    mid = [sum(p[k] for p in PRISM) / len(PRISM) for k in (0, 1)]
    ring = [(mid[0] + (x - mid[0]) * (1 - inset), y + .12 * (x + .3), mid[1] + (z - mid[1]) * (1 - inset)) for x, z in PRISM]
    return kit.shard(ring, deep)


def place(k):
    """Where slab k stands: turn about the upright, then lean, about its own foot."""
    outline, y, _, turn, lean, _ = SLABS[k]
    x, z = PIVOT.get(k) or (sum(p[0] for p in outline) / len(outline), min(p[1] for p in outline))
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Translation((-x, 0, -z))


def rim(k):
    """Corners of the front face: every side is ground back by a different width, as a break leaves it."""
    outline, _, half, *_ = SLABS[k]
    mx, mz = (sum(p[a] for p in outline) / len(outline) for a in (0, 1))
    out = []
    for i, (x, z) in enumerate(outline):
        cut = .1 + .22 * abs(sin(i * 2.3 + k))
        out.append((x + (mx - x) * cut, -half * (.75 + .5 * abs(cos(i * 1.7 + k))), z + (mz - z) * cut * .45))
    return out


def crystal(kit, k, grow=0.0):
    """A slab with sharp uneven facets on both sides."""
    outline, _, half, *_ = SLABS[k]
    bm = bmesh.new()
    front = [bm.verts.new((x, y - grow, z)) for x, y, z in rim(k)]
    edge = [bm.verts.new((x, half * .3 * sin(i * 2.9 + k), z)) for i, (x, z) in enumerate(outline)]
    back = [bm.verts.new((x, -y * .9 + grow, z)) for x, y, z in rim(k)]
    n = len(outline)
    for a, b in ((front, edge), (edge, back)):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j]))
            bm.faces.new((a[i], b[j], b[i]))
    for ring, y in ((front, -half * 1.15), (back, half * 1.05)):
        top = bm.verts.new((sum(v.co.x for v in ring) / n + .03 * sin(k * 3), y - grow * (1 if y < 0 else -1), sum(v.co.z for v in ring) / n))
        for i in range(n):
            bm.faces.new((ring[i], ring[(i + 1) % n], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = kit.add(bm, smooth=False)
    o.matrix_world = place(k)
    return o


def screen(kit, k, low, high):
    """The dark strip in the split that carries the signal."""
    (z0, x0, w0), (z1, x1, w1) = low, high
    ring = [(x0 - w0 / 2 - .02, z0 - .03), (x0 + w0 / 2 + .02, z0 - .03), (x1 + w1 / 2 + .02, z1 + .03), (x1 - w1 / 2 - .02, z1 + .03)]
    o = kit.shard([(x, SIGNAL_Y, z) for x, z in ring], .03)
    o.matrix_world = place(k) @ o.matrix_world
    return o


def lines(low, high):
    """The signal, line by line: middle, height and size. Some lines are missing, some have slipped, some are torn short."""
    (z0, x0, w0), (z1, x1, w1) = low, high
    n = round((z1 - z0) / PITCH)
    for i in range(n + 1):
        t = i / n
        x, w = x0 + (x1 - x0) * t, w0 + (w1 - w0) * t
        if i % 11 in (3, 4) or i % 7 == 6:
            continue
        slip = (.3 if i % 5 == 1 else -.32 if i % 5 == 3 else 0) * w
        short = .5 if i % 6 == 2 else 1
        yield x + slip, z0 + (z1 - z0) * t, w * short, PITCH + .002 if i % 9 == 0 else LINE


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    tones = [b.finish(f"glass{i}:none", c, 0, r) for i, (c, r) in enumerate(((0x74636f, .16), (0x8f7f8b, .13), (0x62535f, .2)))]  # polished, unlike the frame; no metal, which is black where nothing lights the room
    crack = b.finish("crack:none", 0x12090c, 0, .85)
    hull = b.finish("hull:forged", 0x3a282e, .75, .34)
    second = b.finish("second:brushed", 0x4a343b, .8, .4)
    metal = b.finish("metal:brushed", 0x9c8a90, 1, .32)
    ink = b.finish("ink:rubber", 0x12090c, .1, .6)
    accent = b.finish("accent:none", 0xa94a5e, .3, .4)
    glass = b.finish("glass:none", 0x2a1d21, .6, .08)
    light = b.finish("light:none", 0x42bdb3, 0, .5, 3)
    red = b.finish("light:none", 0xa94a5e, 0, .5, 3)
    dim = {"teal": b.finish("light:none", 0x17403f, 0, .5, 3), "red": b.finish("light:none", 0x3d1a24, 0, .5, 3)}

    # Slabs, hairline cracks in their faces, and the edges where the light breaks out.
    for k, slab in enumerate(SLABS):
        done(crystal(kit, k), tones[slab[5]])
        half = slab[2]
        face = rim(k)
        for i in range(len(face)):
            if (i * 7 + k * 3) % 5 < 3:  # chipped to a bright line, not on every side
                p, q = Vector(face[i]), Vector(face[(i + 1) % len(face)])
                o = done(kit.tube([p.lerp(q, .06), p.lerp(q, .5), p.lerp(q, .9)], lambda s: .0075 * (1 - .7 * abs(2 * s - .8)), 6), metal)
                o.matrix_world = place(k)
        for c in range(3 if k in (2, 3) else 2 if k in PIVOT else 1):
            p, q = Vector(face[(c * 2 + k) % len(face)]), Vector(face[(c * 2 + k + len(face) // 2) % len(face)])
            bend = Vector((.07 * sin(c * 5 + k), 0, .09 * cos(c * 3 + k)))
            path = [p.lerp(q, s) + bend * (1 if s == .34 else -.6 if s == .6 else 0) for s in (.02, .34, .6, .8)]
            for v in path:
                v.y = -half * 1.13
            o = done(kit.tube(path, lambda s: .007 * (1 - .8 * s), 5), crack)
            o.matrix_world = place(k) @ o.matrix_world
    for k, first, last, hue in EDGES:
        outline, _, half, *_ = SLABS[k]
        edge = [Vector((x, half * .3 * sin(i * 2.9 + k), z)) for i, (x, z) in enumerate(outline)]
        face = [Vector(p) for p in rim(k)]
        for i in range(first, last):
            a, c = edge[i], edge[(i + 1) % len(edge)]
            o = done(kit.tube([a, c], .018, 8), light if hue == "teal" else red)
            o.matrix_world = place(k)
            # The light runs a little way into the facet beside the break.
            e, f = a.lerp(face[i], .9), c.lerp(face[(i + 1) % len(face)], .6)
            bm = bmesh.new()
            bm.faces.new([bm.verts.new(p + Vector((0, -.004, 0))) for p in (a, c, f, e)])
            o = done(kit.add(bm, smooth=False), dim[hue], solid=.003)
            o.matrix_world = place(k)

    # The broken signal that stands in the split.
    for k, low, high in SIGNAL:
        done(screen(kit, k, low, high), crack)
        for x, z, w, h in lines(low, high):
            o = done(kit.box((x, SIGNAL_Y - .003, z), (w, .01, h), bottom=True), light)
            o.matrix_world = place(k) @ o.matrix_world

    # Foot with a broken service well.
    done(kit.lathe(FOOT, 6, smooth=False, turn=pi / 6), hull, .012)
    b.panels(.62, .62, 8, 8, .004, .035, lambda x, y, z: Vector((x, y, .238 + z)), (second, ink, metal))
    for i in (0, 1, 3, 4, 5):
        a = pi / 3 * i
        done(kit.box((.44 * sin(a), -.44 * cos(a), .04), (.24, .05, .06), (0, 0, a), bottom=True), ink, .006)

    # Rail behind the stem that carries the clamps.
    x, y, z0 = RAIL[0]
    z1 = RAIL[1][2]
    for s in (-.09, .09):
        done(kit.box((x + s, y, (z0 + z1) / 2), (.045, .06, z1 - z0), bottom=True), hull, .008)
    for i in range(16):
        z = z0 + .2 + i * .165
        if i not in (6, 7, 12):
            done(kit.box((x, y, z), (.16, .035, .03), (0, .35 if i % 2 else -.35, 0), bottom=True), second, .005)
    done(kit.box((x, y + .02, 1.2), (.06, .02, 2.1), bottom=True), ink, .003)

    # Clamps: outer ring, liner, gear on the ring, a lit gap on one of them.
    spots = []
    for i, c in enumerate(CLAMPS):
        z, at, r0, r1, a0, a1 = c
        done(clamp(kit, c, 60), hull, .009)
        done(kit.shell([(z - .1, r0 + .012), (z + .1, r0 + .012)], a0 + .04, a1 - .04, .03, 60, (at[0], at[1], 0)), ink)
        for h in (-.04, .04):
            done(kit.shell([(z + h - .004, r1 + .004), (z + h + .004, r1 + .004)], a0 + .06, a1 - .06, .01, 60, (at[0], at[1], 0)), metal)
        for a in (a0 + .1, a1 - .1):
            p = Vector((at[0] - (r1 + .01) * sin(a), at[1] - (r1 + .01) * cos(a), z))
            done(kit.box(p, (.07, .1, .2), (0, 0, -a), bottom=True), metal, .008)
        for a in (a0 + .3, a1 - .3):
            spots.append(Matrix.Translation((at[0] - r1 * sin(a), at[1] - r1 * cos(a), z)) @ Matrix.Rotation(-a, 4, "Z") @ Matrix.Rotation(pi / 2, 4, "X"))
    z, at, r0, r1, a0, a1 = CLAMPS[0]
    done(kit.shell([(z - .008, r1 + .006), (z + .008, r1 + .006)], -.9, .35, .012, 40, (at[0], at[1], 0)), light)
    b.bolts(spots, .04, metal)
    for i, (h, x, y, turn) in enumerate(JAWS):
        done(kit.tube([(x * .25, .43, h), (x * .9, .36, h - .03), (x * 1.08, y + .12, h)], .034, 16), ink)
        for s in (-1, 1):
            done(kit.box((x - .05 * s * sin(turn), y + .075 * s, h), (.16, .045, .13), (.12 * s, 0, turn), bottom=True), metal if s < 0 else second, .008)
        done(kit.box((x * 1.06, y, h), (.05, .2, .09), (0, 0, turn), bottom=True), hull, .008)
    # Vent and plates on the lowest clamp.
    b.comb(3, 16, .036, .009, lambda x, y, _: Vector((at[0] - (r1 + .008) * sin(1.5 + x / r1), at[1] - (r1 + .008) * cos(1.5 + x / r1), z + y)), metal, .012)

    # Head: a dark prism, split, its edge lit where the light leaves it.
    done(prism(kit), glass, .012)
    done(prism(kit, .3, -.215, .02), accent, .004)
    done(prism(kit, .36, -.222, .02), ink, .004)
    a, c = [Vector((x, -.205 + .12 * (x + .3), z)) for x, z in (PRISM[1], PRISM[2])]
    done(kit.tube([a.lerp(c, .06), a.lerp(c, .8)], .013, 10), light)
    for p in (PRISM[0], PRISM[1]):
        done(kit.tube([(p[0] * .8, .02, p[1] + .02), (p[0] * .5, .1, p[1] - .14), (.05, .1, 2.5)], .035, 16), metal)

    # Hoses and what is torn from the head.
    for i, (p, r) in enumerate(HOSES):
        path = bezier(p, 80)
        host = done(kit.tube(path, lambda t, r=r: r * (.9 + .1 * abs(cos(t * 90))), 20), ink)
        for e in (path[1], path[-2]):
            done(kit.ball(e, r * 1.4, 32, 16, (1, 1, .8)), metal)
        if i < 2:
            b.wind(host, (ink, second, accent), seed + i)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    for k in range(len(SLABS)):
        crystal(kit, k, .002)
    for k, low, high in SIGNAL:
        screen(kit, k, low, high)
    for h, x, y, turn in JAWS:
        kit.tube([(x * .25, .43, h), (x * .9, .36, h - .03), (x * 1.08, y + .12, h)], .037, 5)
        for s in (-1, 1):
            kit.box((x - .05 * s * sin(turn), y + .075 * s, h), (.165, .05, .135), (.12 * s, 0, turn), bottom=True)
        kit.box((x * 1.06, y, h), (.055, .205, .095), (0, 0, turn), bottom=True)
    kit.lathe(FOOT, 6, smooth=False, turn=pi / 6)
    x, y, z0 = RAIL[0]
    z1 = RAIL[1][2]
    for s in (-.09, .09):
        kit.box((x + s, y, (z0 + z1) / 2), (.05, .065, z1 - z0))
    kit.box((x, y, 1.25), (.15, .02, 2.2))
    for c in CLAMPS:
        z, at, r0, r1, a0, a1 = c
        clamp(kit, c, 12 if a1 - a0 > 3 else 8, .004)
        for a in (a0 + .1, a1 - .1):
            kit.box((at[0] - (r1 + .01) * sin(a), at[1] - (r1 + .01) * cos(a), z), (.075, .105, .205), (0, 0, -a), bottom=True)
    prism(kit, -.01, -.21, .42)
    for p in (PRISM[0], PRISM[1]):
        kit.tube([(p[0] * .8, .02, p[1] + .02), (p[0] * .5, .1, p[1] - .14), (.05, .1, 2.5)], .038, 5)
    for p, r in HOSES:
        kit.tube(bezier(p, 9), r * 1.15, 5, tip=False)
