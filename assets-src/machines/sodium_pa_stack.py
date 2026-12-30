"""Loudspeakers of the Sodium Lightbox: a row of horns on one spine, curled over like a tail with its mouths inwards.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/sodium_pa_stack.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import bezier

WORN, EFFORT = .35, .5
SPINE = [(0, .2, .2), (0, 1.0, 1.1), (0, .95, 3.5), (0, -.62, 2.86)]
COUNT = 9
TORN = 5  # this horn came off its mount and hangs in its cable
THROAT = .135  # the funnels end in front of the spine
PALE = (1, 3)  # these two mouths have a worn pale rim that catches the lamps
LIT = 1  # the last lamp, deep in one throat and only half of it
CABLES = [([(.16, .45, .3), (.4, .95, .9), (.34, 1.0, 1.9), (.12, .75, 2.4)], .036), ([(-.18, .42, .25), (-.4, .85, 1.0), (-.36, .8, 1.7), (-.14, .8, 2.2)], .03),
          ([(.1, .1, 2.86), (.42, .1, 2.8), (.52, -.05, 2.2), (.36, -.12, 1.86)], .024)]


def place(k):
    """Frame of horn k: X across, Y along the spine, Z out of the mouth, and its size."""
    t = (k + .5) / COUNT
    line = bezier(SPINE, 90)
    # Equal steps along the length of the spine.
    run = [0.0]
    for a, b in zip(line, line[1:]):
        run.append(run[-1] + (b - a).length)
    j = next(i for i, r in enumerate(run) if r >= t * run[-1])
    along = (line[min(j + 1, 90)] - line[j - 1]).normalized()
    out = Vector((1, 0, 0)).cross(along)
    size = 1.16 - .075 * k
    m = Matrix((Vector((1, 0, 0)), along, out)).transposed().to_4x4()
    m.translation = line[j]
    if k == TORN:
        m = Matrix.Translation((.3, -.12, -.24)) @ m @ Matrix.Rotation(.55, 4, "Z") @ Matrix.Rotation(.35, 4, "Y")
    return m, size, run[-1] / COUNT


def ring(w, h, z, cut=.22):
    c = min(w, h) * cut
    return [Vector(p) for p in ((-w + c, -h, z), (w - c, -h, z), (w, -h + c, z), (w, h - c, z), (w - c, h, z), (-w + c, h, z), (-w, h - c, z), (-w, -h + c, z))]


def horn(kit, k, part):
    """The shell of a horn, or the funnel in it."""
    m, s, step = place(k)
    h = step * .5
    rows = {
        "shell": [ring(.13 * s, h * .55, -.2 * s), ring(.2 * s, h * .8, -.13 * s), ring(.23 * s, h * .8, .02 * s), ring(.43 * s, h * .93, .2 * s), ring(.45 * s, h * .95, .27 * s), ring(.425 * s, h * .82, .27 * s)],
        "funnel": [ring(.425 * s, h * .82, .27 * s), ring(.25 * s, h * .56, THROAT + (.27 * s - THROAT) * .4), ring(.11 * s, h * .42, THROAT)],
    }[part]
    o = kit.loft(rows, caps=(part == "shell", part == "funnel"))
    o.matrix_world = m @ o.matrix_world
    return o


def ears(kit, k):
    """Plates at both sides of a horn, longer the lower it sits. They make the outline of the tail."""
    m, s, step = place(k)
    out = []
    for side in (-1, 1):
        p = [(x, y, .13 - .4 * (y + .42)) for x, y in ((.36, -.42), (.5, -.3), (.62, .26), (.54, .5), (.38, .3))]  # flat, or the bake misses it
        o = kit.shard([(side * x * s, y * step, z * s) for x, y, z in (p if side > 0 else p[::-1])], .022)
        o.matrix_world = m @ o.matrix_world
        out.append(o)
    return out


def foot(kit, grow=0.0):
    out = []
    for side in (-1, 1):
        o = kit.loft([[Vector((side * x, y, z)) for x, y, z in row] for row in (
            ((.05, .1, .0), (.05, .55, .0), (.2, .55, .0), (.2, .1, .0)),
            ((.05, .1, .17), (.05, .55, .3), (.16, .5, .3), (.2, .1, .15)))], caps=(False, True))
        out.append(o)
        o = kit.loft([[Vector((side * x, y, z)) for x, y, z in row] for row in (
            ((.12, .16, .0), (.12, .16, .2), (.12, .4, .2), (.12, .4, .0)),
            ((.56, -.5, .0), (.56, -.5, .05), (.68, -.42, .05), (.68, -.42, .0)))], caps=(False, True))
        out.append(o)
    out.append(kit.loft([[Vector(q) for q in row] for row in (
        ((-.13, .5, .0), (.13, .5, .0), (.13, .5, .26), (-.13, .5, .26)),
        ((-.09, 1.02, .0), (.09, 1.02, .0), (.07, 1.02, .05), (-.07, 1.02, .05)))], caps=(False, True)))
    return out


def turned(o, m):
    o.matrix_world = m @ o.matrix_world
    return o


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:painted", 0x40504d, .3, .45)
    base = b.finish("base:forged", 0x6a665e, .6, .42)
    second = b.finish("second:oxide", 0x4c4a45, .5, .5)
    metal = b.finish("metal:brushed", 0xa39d90, 1, .3)
    accent = b.finish("accent:painted", 0xb27c3c, .2, .45)
    ink = b.finish("ink:rubber", 0x141311, .1, .6)
    pale = b.finish("pale:painted", 0xa39d90, .15, .38)
    light = b.finish("light:none", 0xd69a50, 0, .4, 3.4)

    for o in foot(kit):
        done(o, base, .012)
    line = bezier(SPINE, 120)
    done(kit.tube(line, lambda t: .1 - .045 * t, 28), second)
    for t in range(4, 118, 3):
        d = (line[t + 1] - line[t]).normalized() * .012
        done(kit.tube([line[t] - d, line[t] + d], .116 - .045 * t / 120, 28), metal if t % 9 == 1 else ink, .003)
    for k in range(COUNT):
        m, s, step = place(k)
        h = step * .5
        done(horn(kit, k, "shell"), accent if k == 3 else hull, .008)
        done(horn(kit, k, "funnel"), base if k in PALE else second)
        if k in PALE:
            turned(done(kit.loft([ring(.455 * s, h * .965, .2 * s), ring(.458 * s, h * .97, .28 * s), ring(.37 * s, h * .73, .286 * s), ring(.35 * s, h * .7, .22 * s)], caps=(False, False)), pale, .006), m)
        if k == LIT:
            rows = [ring(.22 * s, h * .52, THROAT + .006 + (.27 * s - THROAT) * .32), ring(.108 * s, h * .41, THROAT + .006)]
            glow = kit.loft([[Vector((min(q.x, .03 * s), q.y, q.z)) for q in row] for row in rows], caps=(False, True))
            turned(done(glow, light), m)
            for i in range(5):
                turned(done(kit.spike((.03 * s, (i - 2) * h * .17, THROAT + .012), (1, .3 * (i - 2), .1), 0, .05 + .03 * (i % 2), .014, 5), light), m)
        # Rim and vanes of the funnel.
        for y in (-1, 1):
            turned(done(kit.box((0, y * h * .885, .272 * s), (.8 * s, h * .09, .014), bottom=True), metal, .004), m)
        for i in range(-2, 3):
            v = kit.loft([[Vector((i * .115 * s + dx, y * h * .74, .262 * s)) for dx, y in ((-.004, -1), (.004, -1), (.004, 1), (-.004, 1))],
                          [Vector((i * .034 * s + dx, y * h * .42, THROAT + .012)) for dx, y in ((-.004, -1), (.004, -1), (.004, 1), (-.004, 1))]])
            turned(done(v, second), m)
        # Back: driver pot with cooling rings, plates on the shell.
        for i in range(5):
            turned(done(kit.lathe([(-.012, .105 * s), (.012, .105 * s)], 48, (0, 0, -.215 * s - i * .022), top=True, bottom=True), metal if i % 2 else ink, .003), m)
        for side in (-1, 1):
            b.panels(.17 * s, step * .62, 4, 4, .003, .014, lambda x, y, z, m=m, s=s, side=side: m @ Vector((side * (.335 * s + x * .74 + z * .6), y, (.115 + .0) * s + x * side * side * .68 - z)), (hull, ink, metal))
        b.bolts([m @ Matrix.Translation((x * .435 * s, y * h * .72, .272 * s)) for x in (-1, 1) for y in (-1, 1)], .03, metal)
        for o in ears(kit, k):
            done(o, base if k % 3 else second, .005)
    for i, (p, r) in enumerate(CABLES):
        host = done(kit.tube(bezier(p, 80), r, 20), ink)
        b.wind(host, (ink, second, accent), seed + i)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    foot(kit)
    kit.tube(bezier(SPINE, 16), lambda t: .118 - .045 * t, 8)
    for k in range(COUNT):
        m, s, step = place(k)
        horn(kit, k, "shell")
        horn(kit, k, "funnel")
        ears(kit, k)
        turned(kit.lathe([(-.33 * s, .1 * s), (-.19 * s, .108 * s)], 9, bottom=True, top=False), m)
        for i in (-2, 0, 2):
            v = kit.shard([(i * .115 * s, -step * .37, .262 * s), (i * .115 * s, step * .37, .262 * s), (i * .034 * s, step * .2, THROAT + .01), (i * .034 * s, -step * .2, THROAT + .01)], .008)
            turned(v, m)
    for p, r in CABLES:
        kit.tube(bezier(p, 9), r * 1.2, 5, tip=False)
