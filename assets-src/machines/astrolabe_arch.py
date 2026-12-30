"""Claw of the Astrolabe Abyss: two measuring jaws of unequal length that closed on a lens until the lens cracked and one tip broke off.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/astrolabe_arch.py <new dir> \
  --plugins discombobulator,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from landmark_shapes import arc, facing, strands, tear, turned
from machine_kit import bezier

WORN, EFFORT = .35, .5
YAW = Matrix.Rotation(-.3, 4, "Z")
# Joints of each jaw from the foot to the tip, then width and depth of each bone.
LEFT = [(-.16, .52), (-1.02, 1.12), (-1.12, 2.02)]
RIGHT = [(.2, .5), (.98, .92), (1.1, 1.62)]
HOOK_L = [(-1.12, 2.02), (-1.2, 2.75), (-.72, 3.12), (.02, 2.72)]
HOOK_R = [(1.1, 1.62), (1.16, 1.95), (1.08, 2.2), (.94, 2.36)]
LENS = YAW @ Matrix.Translation((.24, -.02, 2.08)) @ Matrix.Rotation(.2, 4, "Z") @ Matrix.Rotation(-.16, 4, "X")
RIM = [(-.02, -.09), (.05, -.09), (.08, -.05), (.08, .05), (.05, .09), (-.02, .09)]
BITE = (.3, 1.1)  # the piece missing from the lens
WIRES = [([(-.1, .2, .4), (-.7, .5, .5), (-1.3, .34, 1.0), (-1.2, .2, 1.9)], .034), ([(.2, .22, .36), (.8, .5, .3), (1.36, .3, .9), (1.16, .18, 1.5)], .03)]
RAMS = [((-.44, .0, .3), (-1.13, 0, 1.5)), ((.5, 0, .28), (1.12, 0, 1.24))]


def bone(kit, a, b, w0, w1, d, n=1):
    a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1]))
    along = (b - a).normalized()
    side = Vector((along.z, 0, -along.x))
    rows = []
    for i in range(n + 1):
        t = i / n
        w = w0 + (w1 - w0) * t
        c = min(w, d) * .3
        rows.append([a + (b - a) * t + side * x + Vector((0, y, 0)) for x, y in
                     ((-w + c, -d), (w - c, -d), (w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c))])
    return turned(kit.loft(rows), YAW)


def hook(kit, p, w, d, n, sharp):
    """Curved last bone, a ridge along its outside."""
    line = bezier([(x, 0, z) for x, z in p], n)
    rows = []
    for i, q in enumerate(line):
        t = i / n
        along = (line[min(i + 1, n)] - line[max(i - 1, 0)]).normalized()
        side = Vector((-along.z, 0, along.x)) * (1 if p[0][0] < 0 else -1)
        k = (1 - t) ** .7 * (1 - sharp) + sharp
        rows.append([q + side * x * w * k + Vector((0, y * d * k, 0)) for x, y in ((1.25, 0), (.5, -.85), (-.7, -1), (-1, -.4), (-1, .4), (-.7, 1), (.5, .85))])
    return turned(kit.loft(rows), YAW)


def joints(kit, n, more=0.0):
    out = []
    for (x, z), r in ((LEFT[0], .27), (LEFT[1], .24), (LEFT[2], .2), (RIGHT[0], .25), (RIGHT[1], .22), (RIGHT[2], .18)):
        o = kit.lathe([(-.24, r * .72), (-.2, r), (.2, r), (.24, r * .72)], n, bottom=True)
        out.append(turned(o, YAW @ facing((x, 0, z), (0, -1, 0))))
    return out


def lens(kit, n, m):
    """Rim with a gap, and what is left of the glass."""
    out = [turned(arc(kit, .56, BITE[1] - .1, BITE[0] + .1 + tau, RIM, n), LENS)]
    ring = [Vector((sin(a) * .56, 0, cos(a) * .56)) for a in (BITE[1] + (BITE[0] - BITE[1] + tau) * i / m for i in range(m + 1))]
    glass = ring + [Vector((.16, 0, .3)), Vector((.05, 0, .04)), Vector((.3, 0, .02))]
    out.append(turned(kit.loft([[p + Vector((0, y, 0)) for p in glass] for y in (-.025, .025)]), LENS))
    return out


def foot(kit, n):
    out = [kit.lathe([(0, .78), (.1, .78), (.16, .7), (.24, .52), (.34, .48)], n)]
    for i in range(3):
        a = -pi / 2 + tau * (i + .5) / 3
        out.append(kit.box((cos(a) * .8, sin(a) * .8, .07), (.5, .3, .14), (0, 0, a), taper=.82))
    out.append(turned(kit.box((.02, 0, .44), (.74, .34, .26), taper=.8), YAW))
    return out


def rams(kit, n):
    out = []
    for a, b in RAMS:
        a, b = Vector(a) + Vector((0, .3, 0)), Vector(b) + Vector((0, .3, 0))
        out.append(turned(kit.tube([a, a.lerp(b, .58)], .075, n), YAW))
        out.append(turned(kit.tube([a.lerp(b, .55), b], .042, n), YAW))
        out.append(turned(kit.lathe([(-.1, .085), (.1, .085)], n, bottom=True), YAW @ facing(b, (0, 1, 0))))
    return out


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x40506a, .5, .4)
    second = b.finish("second:oxide", 0x252d3c, .5, .5)
    metal = b.finish("metal:brushed", 0x9fb0c6, 1, .26)
    accent = b.finish("accent:none", 0xb98d50, 1, .3)
    glass = b.finish("glass:none", 0x2c3c56, .1, .08)
    ink = b.finish("ink:rubber", 0x0b0f17, .1, .6)
    light = b.finish("light:none", 0xe6ecf4, 0, .4, 2.6)

    for i, o in enumerate(foot(kit, 96)):
        done(o, second if i in (0, 4) else hull, .012)
    b.bolts([Matrix.Translation((cos(tau * i / 12) * .74, sin(tau * i / 12) * .74, .1)) for i in range(12)], .05, metal)
    for i in range(48):
        a = tau * i / 48
        done(kit.box((cos(a) * .61, sin(a) * .61, .205), (.1 if i % 4 else .16, .012, .02), (0, .0, a)), metal if i % 4 else accent, .002)
    for jaw, w in ((LEFT, .2), (RIGHT, .18)):
        for i, (p, q) in enumerate(zip(jaw, jaw[1:])):
            done(bone(kit, p, q, w - .02 * i, w - .035 - .02 * i, .15, 8), hull, .012)
            p0, q0 = Vector((p[0], 0, p[1])), Vector((q[0], 0, q[1]))
            along = (q0 - p0).normalized()
            side = Vector((along.z, 0, -along.x))
            mid, long = p0.lerp(q0, .5), (q0 - p0).length
            m = YAW @ Matrix((side, along, Vector((0, -1, 0)))).transposed().to_4x4()
            for s in (1, -1):
                b.panels(.2, long * .52, 4, 9, .004, .02, lambda x, y, z, mid=mid, side=side, along=along, s=s: YAW @ (mid + side * x * s + along * y + Vector((0, -s * (.151 + z), 0))), (hull, ink, metal))
            # Scale of the measuring jaw.
            for k in range(26):
                at = p0.lerp(q0, .26 + .48 * k / 25) + side * .125 + Vector((0, -.153, 0))
                done(turned(kit.box((0, 0, 0), (.055 if k % 5 else .09, .007, .008), bottom=True), Matrix.Translation(YAW @ at) @ m.to_3x3().to_4x4()), accent if k % 5 == 0 else metal)
    done(hook(kit, HOOK_L, .19, .14, 70, .1), hull, .006)
    done(hook(kit, HOOK_R, .17, .13, 40, .62), hull, .006)
    for p, w in ((HOOK_L, .19), (HOOK_R, .17)):
        line = bezier([(x, 0, z) for x, z in p], 60)
        for t in range(6, 52, 5):
            k = (1 - t / 60) ** .7 * (.9 if p is HOOK_L else .38) + (.1 if p is HOOK_L else .62)
            done(turned(kit.ball(line[t] + Vector((0, -.135 * k, 0)), .022, 14, 10), YAW), accent if t % 10 == 1 else metal)
    end = YAW @ Vector((HOOK_R[3][0], 0, HOOK_R[3][1]))
    way = YAW.to_3x3() @ Vector((-.5, 0, .7))
    strands(b, end, way, .13, metal, seed, 20, .1)
    done(turned(kit.lathe([(-.03, .1), (.012, .09)], 24), facing(end, way)), second)
    for i, o in enumerate(joints(kit, 56)):
        done(o, metal if i in (1, 4) else second, .012)
    for (x, z), r in ((LEFT[0], .27), (LEFT[1], .24), (LEFT[2], .2), (RIGHT[0], .25), (RIGHT[1], .22), (RIGHT[2], .18)):
        for y in (-1, 1):
            at = YAW @ facing((x, y * .24, z), (0, y, 0))
            done(turned(kit.lathe([(0, r * .4), (.02, r * .4), (.03, r * .3)], 40), at), second, .003)
            b.bolts([at @ Matrix.Translation((cos(tau * i / 6) * r * .57, sin(tau * i / 6) * r * .57, 0)) for i in range(6)], .034, metal)
    rim, pane = lens(kit, 120, 60)
    done(rim, metal, .008)
    done(pane, glass, .004)
    # The cracks run from where the short jaw bites, and two of them still shine.
    for i, (a, far) in enumerate(((2.0, .5), (2.7, .53), (3.4, .5), (4.2, .53), (5.0, .48), (5.8, .5))):
        for y in (-.028, .028):
            pts = []
            for j in range(8):
                t = j / 7
                q = a + .22 * sin(j * 2.1 + i) * (1 - t)
                pts.append(LENS @ Vector((.05 + (sin(q) * far - .05) * t, y, .04 + (cos(q) * far - .04) * t)))
            done(kit.tube(pts, lambda t: .009 * (1.15 - t), 6), light if i in (1, 2) else ink)
    for i in range(36):
        a = BITE[1] + .1 + i * .148
        if a < BITE[0] + tau - .1:
            done(turned(kit.box((0, -.092, .575), (.01, .008, .06 if i % 3 else .1), bottom=True), LENS @ Matrix.Rotation(a, 4, "Y")), ink)
    for i, o in enumerate(rams(kit, 32)):
        done(o, (second, metal, hull)[i % 3], .005)
    for i, (p, r) in enumerate(WIRES):
        host = done(kit.tube(bezier([YAW @ Vector(q) for q in p], 80), r, 20), ink)
        b.wind(host, (ink, second, accent), seed + i)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    foot(kit, 18)
    for jaw, w in ((LEFT, .2), (RIGHT, .18)):
        for i, (p, q) in enumerate(zip(jaw, jaw[1:])):
            bone(kit, p, q, w - .02 * i, w - .035 - .02 * i, .154)
    hook(kit, HOOK_L, .19, .145, 12, .1)
    hook(kit, HOOK_R, .17, .135, 5, .62)
    tear(kit, YAW @ Vector((HOOK_R[3][0], 0, HOOK_R[3][1])), YAW.to_3x3() @ Vector((-.5, 0, .7)), .14)
    joints(kit, 14)
    lens(kit, 22, 16)
    rams(kit, 7)
    for p, r in WIRES:
        kit.tube(bezier([YAW @ Vector(q) for q in p], 9), r * 1.2, 5, tip=False)
