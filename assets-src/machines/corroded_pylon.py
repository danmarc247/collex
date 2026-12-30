"""Cable trunk of Corroded Noir: a neck of nineteen cables came up through the slab, was cut and spread open.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/corroded_pylon.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import random
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import bezier

WORN, EFFORT = .3, .5
CUT = 1.96  # above this height nothing holds the cables together
CLAMPS = [(.5, .435, .2), (1.16, .42, .15), (1.84, .41, .22)]  # height, radius, width
LOW = {8: (.62, .4), 9: (.52, .3), 4: (.6, .85), 0: (.5, .5)}  # cables that hang down: reach and height of the end
LIT = (3, 9, 14)  # cables whose core still burns
SLABS = [(.2, .75, .16), (1.35, .5, .34), (2.3, .82, .12), (3.35, .6, .44), (4.6, .78, .2)]  # turn, reach, lift


def middle(z):
    """The trunk leans back and comes forward again."""
    return Vector((.17 * sin(z * 1.5), .2 * sin(z * 1.7), z))


def cables():
    """(angle, distance from the middle, radius) of each cable, the outer ring first."""
    outer = [(tau * i / 12, .31, .082 + .012 * (i % 3 == 0)) for i in range(12)]
    return outer + [(tau * i / 6 + .2, .16, .085) for i in range(6)] + [(0, 0, .09)]


def path(i, low, trunk, crown):
    """Middle line of cable i from height low: twisted in the trunk, then falling open."""
    a, d, _ = cables()[i]
    rnd = random.Random(i * 7 + 5)

    def held(z):
        turn = a + z * .55
        pinch = 1 - .07 * sin(z * 4.6)
        return middle(z) + Vector((cos(turn), sin(turn), 0)) * d * pinch
    p = [held(low + (CUT - low) * k / trunk) for k in range(trunk + 1)]
    out = a + CUT * .55 + rnd.uniform(-.2, .2)
    way = Vector((cos(out), sin(out), 0))
    reach = (.4 + .32 * rnd.random()) if d > .3 else .12 + .16 * rnd.random() if d else .02
    rise = (.42 + .4 * rnd.random()) if d > .3 else .8 + .3 * rnd.random()
    fall = (.0 if i % 3 else .62) if d > .3 else 0
    top = p[-1]
    if i in LOW:
        reach, z = LOW[i]
        return p + bezier([top, top + way * .12 + Vector((0, 0, .5)), top + way * reach * 1.5 + Vector((0, 0, .35)), Vector((top.x, top.y, z)) + way * reach], crown)[1:]
    end = top + way * reach + Vector((0, 0, rise - fall))
    return p + bezier([top, top + Vector((0, 0, rise * .75)), top + way * reach * .7 + Vector((0, 0, rise * 1.15)), end], crown)[1:]


def slabs(kit, grow=0.0):
    """Pieces of the floor that the trunk pushed up."""
    out = []
    for k, (a, reach, lift) in enumerate(SLABS):
        w = .3 + .05 * (k % 3)
        flat = [(-w, .0), (-w * .55, reach * .62), (w * .3, reach * .7), (w * 1.05, reach * .28), (w * .7, -.05)]
        o = kit.shard([(x, y, 0) for x, y in flat][::-1], -.075 - grow)
        o.matrix_world = Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0, .4, .1)) @ Matrix.Rotation(lift, 4, "X")
        out.append(o)
    return out


def clamp(kit, z, r, wide, n):
    at = middle(z)
    rows = [(-wide / 2, r - .03), (-wide / 2 + .02, r), (wide / 2 - .02, r), (wide / 2, r - .03)]
    return kit.lathe(rows, n, at, top=False)


def locks(kit, z, r, wide):
    """The two bolted ears of a clamp and the screw between them."""
    m = Matrix.Translation(middle(z)) @ Matrix.Rotation(-.5 + z, 4, "Z")
    out = [kit.box((x, -r - .045, 0), (.05, .15, wide * 1.12), bottom=True) for x in (-.05, .05)]
    for o in out:
        o.matrix_world = m @ o.matrix_world
    return out


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x3b4046, .7, .4)
    stone = b.finish("base:slag", 0x50555b, .1, .7)
    sheath = b.finish("sheath:rubber", 0x24272c, .1, .5)
    second = b.finish("second:rubber", 0x4a5058, .1, .45)
    accent = b.finish("accent:rubber", 0x7e3541, .1, .45)
    metal = b.finish("metal:brushed", 0x8b9096, 1, .28)
    ink = b.finish("ink:rubber", 0x111214, .1, .6)
    light = b.finish("light:none", 0xe6e8ec, 0, .4, 2.8)

    for o in slabs(kit):
        done(o, stone, .012)
    done(kit.lathe([(0, .6), (.05, .54), (.11, .47), (.2, .455)], 64, top=False), hull, .004)
    done(kit.lathe([(.05, .43), (.21, .43)], 48), ink)
    for k, (a, d, r) in enumerate(cables()):
        line = path(k, .08, 60, 40)
        coat = accent if k in (5, 10) else second if k % 4 == 1 else sheath
        ribbed = k % 3 == 0
        host = done(kit.tube(line, lambda t, r=r: r * (1 + (.045 * sin(t * 520) if ribbed else 0)), 26), coat)
        if not ribbed and d > .3 and k % 2:
            b.wind(host, (ink, second, sheath), seed + k, count=4)
        # The sheath was cut: liner, screen and strands stand out of it.
        end, way = line[-1], (line[-1] - line[-2]).normalized()
        done(kit.tube([end - way * .02, end + way * .035], r * .82, 26), metal)
        done(kit.tube([end, end + way * .075], r * .66, 24), ink)
        side = way.orthogonal().normalized()
        up = way.cross(side)
        core = light if k in LIT else metal
        rnd = random.Random(k)
        for i in range(30):
            q = (i + .5) / 30
            at = side * cos(i * 2.4) + up * sin(i * 2.4)
            s = end + way * .06 + at * r * .58 * q ** .5
            long = (.08 + .1 * rnd.random())
            done(kit.tube(bezier([s, s + way * long * .5, s + way * long + at * .02, s + way * long + at * (.03 + .08 * q)], 5), r * .085, 6), core)
        for t in (.14, .26):
            j = int(len(line) * (1 - t))
            done(kit.tube([line[j], line[j] + (line[j + 1] - line[j]).normalized() * .028], r * 1.09, 26), pick(k, metal, ink))
    for z, r, wide in CLAMPS:
        done(clamp(kit, z, r, wide, 72), hull, .006)
        for s in (-1, 1):
            done(kit.lathe([(-.012, r + .012), (.012, r + .012)], 72, middle(z) + Vector((0, 0, s * wide * .33)), top=False), metal, .004)
        for o in locks(kit, z, r, wide):
            done(o, hull, .008)
        m = Matrix.Translation(middle(z)) @ Matrix.Rotation(-.5 + z, 4, "Z")
        b.bolts([m @ Matrix.Translation((.085, -r - .075, h)) @ Matrix.Rotation(pi / 2, 4, "Y") for h in (-wide * .3, wide * .3)], .05, metal)
        b.panels(.5, wide * .5, 9, 2, .003, .014, lambda x, y, h, z=z, r=r: middle(z) + Vector(((r + h) * cos(2.4 + z + x / r), (r + h) * sin(2.4 + z + x / r), y)), (hull, ink, metal))
    b.bolts([Matrix.Translation((.5 * cos(a), .5 * sin(a), .085)) for a in (tau * i / 9 for i in range(9))], .05, metal)
    b.close()


def pick(k, a, b):
    return a if k % 2 else b


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    slabs(kit)
    kit.lathe([(0, .6), (.11, .47), (.2, .455)], 14, top=False)
    for k, (a, d, r) in enumerate(cables()):
        line = path(k, .1, 5, 7 if k in LOW else 5) if d > .3 else path(k, 1.8, 1, 4)
        end, way = line[-1], (line[-1] - line[-2]).normalized()
        kit.tube(line + [end + way * .03], r * 1.06, 6 if d > .3 else 5, tip=False)
        side = way.orthogonal().normalized()
        up = way.cross(side)
        kit.spike(end, way, .03, .075, r * .95, 5)
        for i in range(3):
            at = side * cos(i * 2.1 + k) + up * sin(i * 2.1 + k)
            kit.spike(end + at * r * .35, way + at * .4, .03, .2, r * .3, 3)
    for z, r, wide in CLAMPS:
        clamp(kit, z, r + .012, wide, 15)
        locks(kit, z, r, wide)
