"""Floor devices of Sector III, side by side: pillar and beam of the tall arches (the pillar also frames the light gate
of the Triptych Monolith), pillar and head of the Zone portals, display plinth, prism pedestal, gate console.

Detailed master, metres, Z up, front to -Y. From the checkout root:
blender-game-assets compose assets-src/machines/devices_gallery.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,boltfactory --seed 61
CUDA_VISIBLE_DEVICES= blender -b -t 6 -P scripts/blender/machine_bake.py -- assets-src/machines/devices_gallery.py <dir> devices_gallery
node scripts/forge-devices.mjs gallery
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_dais import dais
from machine_row import game_models, master, rect

# The beam of the arch is 6.8 m long.
STEP = 8.0
LIMIT = 7 * 3000
EFFORT = .5
WORN = .22


def pillar(b, w, d, h, slats, seed):
    """A shaft of offset blocks with an open front: slats of unequal length, a dead and a lit edge, hoses at the back.
    w, d: half width and half depth."""
    out = lambda k, z, dx=0.0, dy=0.0: [(x * w * k + dx, y * d * k + dy, z) for x, y in ((-.78, -1), (.70, -1), (1, -.70), (1, .72), (.74, 1), (-.80, 1), (-1, .78), (-1, -.66))]
    b.loft([out(1, 0), out(1, .10), out(.90, .19), out(.80, .24)], "ink", .010, caps=(False, True))
    # Three blocks that slipped against each other; the joints stay open and dark.
    b.loft([out(.62, .2), out(.62, h - .1)], "ink", .008, caps=(False, False))
    cuts = ((.22, .37 * h, .84, .00, .0), (.385 * h, .70 * h, .80, .05 * w, -.02 * d), (.715 * h, h - .20, .86, -.05 * w, .02 * d))
    for i, (z0, z1, k, dx, dy) in enumerate(cuts):
        # A block is a channel: two cheeks and a back, open to the front.
        for s in (-1, 1):
            x0, x1 = s * w * k * .52 + dx, s * w * k + dx
            lean = b.rnd.uniform(-.03, .03) * w
            cheek = lambda z, q, y0: [(x0 + lean, y0, z), (x1 * q + lean, y0 * .94, z), (x1 * q + lean, d * k * .8 + dy, z), (x0 + lean, d * k * .8 + dy, z)][::s]
            top = z1 - (.18 * h if (i, s) == (1, 1) else .0)
            b.loft([cheek(z0, .97, -d * k), cheek(z0 + .05, 1, -d * k * 1.03), cheek(top - .07, 1, -d * k * 1.03), cheek(top, .90, -d * k * .84)], "hull" if (i + (s > 0)) % 2 else "second", .010)
        b.loft([[(x * w * k + dx, y, z) for x, y in ((-.9, d * .60), (.9, d * .60), (.72, d * .98), (-.72, d * .98))] for z in (z0 + .02, z1 - .04)], "second", .010)
    # Slats in the channel: louvres that no longer close.
    z, step = .30, (h - .62) / slats
    for i in range(slats):
        hang = b.rnd.uniform(-.05, .05)
        if i % 7 != 4:
            long = w * (.92 if i % 3 else .70)
            x = b.rnd.uniform(-.08, .08) * w
            tilt = .30 if i % 5 == 2 else 0
            o = b.loft([[(px, -d * q, pz) for px, pz in ((-long / 2, zz), (long / 2, zz), (long / 2, zz + .035), (-long / 2, zz + .035))] for q, zz in ((.30, step * .5), (.78, 0), (.88, -.012))], "metal" if i % 4 == 1 else "hull", .004)
            o.matrix_world = Matrix.Translation((x, 0, z)) @ Euler((0, tilt + hang, 0)).to_matrix().to_4x4()
        z += step
    # A hose bundle runs through the gap where the cheek has broken off.
    for j in range(3):
        y = d * (.1 - .42 * j)
        b.tube([(w * .72, y, h * .30), (w * (.98 - .1 * j), y - .02, h * .48), (w * (.95 - .06 * j), y + .03, h * .64), (w * .66, y, h * .80)], .030 - .006 * j, "rubber", 6, 5, 22)
    # Plates over the outer side, one chipped, and clamps around the joints.
    for i, (z0, hh, m) in enumerate(((.30, .24 * h, "second"), (.43 * h, .20 * h, "hull"), (.735 * h, .17 * h, "second"))):
        b.scale(d * 1.42, hh, .030, m, (-w * .89, 0, z0), (-.03, 0, -pi / 2), thick=.035, cut=.4 if i == 1 else 0)
    for i, z0 in enumerate((.378 * h, .708 * h)):
        k = .93
        b.loft([out(k * .96, z0 - .035, .02 * w, 0), out(k, z0 - .02, .02 * w, 0), out(k, z0 + .03, .02 * w, 0), out(k * .94, z0 + .045, .02 * w, 0)], "metal" if i else "forged", .006)
    # Head: a cap that sits askew.
    b.loft([out(.82, h - .22), out(1, h - .15), out(1, h - .05), out(.93, h)], "hull", .010)
    # The signal: lit strokes down one edge of the channel, broken off below the middle.
    x = -w * .505
    for a, c, on in ((.735, .925, 1), (.69, .70, 1), (.55, .665, 1), (.515, .53, 1), (.40, .49, 0), (.10, .36, 0)):
        b.glow(rect(x - .010, a * h, x + .012, c * h), -d * .93, "violet" if on else "ink")
    if b.hi:
        b.greebles(w * 1.0, h * .26, 5, 9, .004, .05, lambda x, y, z: Vector((x, -d * .22 - z, h * .54 + y)))
        b.strands((w * .8, -d * .5, h * .70), (.8, -.6, .5), 9, .010)
        b.comb((0, -d * .90, .13), w * 1.1, .10)
        for z0 in (.14, h - .10):
            for s in (-1, 1):
                b.bolt((s * w * .62, -d * 1.0, z0), .024)
        for i in range(5):
            b.bolt((-w * .97, d * (-.5 if i % 2 else .5), h * (.16 + .16 * i)), .016, (0, -pi / 2, 0))


def beam(b, half, h, d0, d1, crack, drop, ribs):
    """Two girders that parted at x = crack; the right one hangs lower, clamps and cables hold it. d0: front, d1: back."""
    depth = d1 - d0
    prof = lambda x, k, dz, q=1.0: [(x, d0 + depth * v, dz + h * (.5 + (u - .5) * k) * q) for v, u in ((.16, 0), (.10, .10), (.10, .34), (.0, .40), (.0, .70), (.26, 1), (.80, 1), (1, .74), (1, .10), (.90, 0))]
    b.loft([prof(-half, .62, 0), prof(-half + .10, .92, 0), prof(-half * .62, .92, 0), prof(-half * .60, 1, 0), prof(crack - .32, 1, 0), prof(crack - .20, .86, 0), prof(crack - .07, .70, 0)], "hull", .012)
    b.loft([prof(crack + .05, .66, -drop), prof(crack + .16, .90, -drop), prof(crack + .34, .95, -drop * .9), prof(half * .70, .95, -drop * .4), prof(half * .72, .84, -drop * .4), prof(half - .08, .84, 0), prof(half, .56, 0)], "second", .012)
    b.loft([prof(crack - .22, .5, 0), prof(crack + .22, .5, -drop)], "ink", 0, caps=(False, False))
    # Saddles of unequal width grip both girders; they give the beam its broken outline.
    for i, (x, ww, up, dz) in enumerate(((-half * .93, .16, .0, 0), (-half * .66, .11, .035, 0), (-half * .14, .20, .06, 0), (crack + (half - crack) * .30, .12, .05, -drop), (half * .86, .20, .02, 0))):
        grip = lambda q, y0, y1, z0, z1: [(x - ww * q, y0, z0 + dz), (x + ww * q * .8, y0, z0 + dz), (x + ww * q, y1, z1 + dz), (x - ww * q * .9, y1, z1 + dz)]
        b.loft([grip(.7, d0 + .01, d0 + .05, h * .06, h * .04), grip(1, d0 - .022, d0 + .05, h * .20, h * .20), grip(1, d0 - .022, d0 + .06, h * .72, h * .66), grip(1, d0 + depth * .22, d0 + depth * .26, h + up, h * .9), grip(.9, d1 - depth * .16, d1 - depth * .20, h + up, h * .9), grip(.7, d1, d1 - .05, h * .66, h * .6)], "metal" if i == 1 else "second" if i % 2 == 0 else "hull", .010)
    # Ribs over the front, closer towards the crack; two are gone.
    for i in range(ribs):
        t = i / (ribs - 1)
        x = -half * .56 + (crack - .42 + half * .56) * t ** .8
        if i in (2, ribs - 3):
            continue
        o = b.loft([[(px * k, py, pz) for px, pz in ((-.030, h * .16), (.034, h * .16), (.026, h * .84), (-.024, h * .80))] for py, k in ((d0 + .05, 1), (d0 - .014, 1), (d0 - .020, .7))], "metal" if i % 4 == 1 else "second", .004)
        o.matrix_world = Matrix.Translation((x, 0, 0)) @ Euler((0, b.rnd.uniform(-.07, .07), 0)).to_matrix().to_4x4()
    # Shells over the longer girder and the hanging one.
    for i, (x, ww) in enumerate(((-half * .82, half * .30), (crack + (half - crack) * .42, half * .24), (crack + (half - crack) * .80, half * .22))):
        b.scale(ww, h * .66, .02, "second" if i == 0 else "hull", (x, d0 - .004, h * .16 - (drop * .5 if i else 0)), (-.05, (0, .05, -.03)[i], 0), thick=.03, cut=.5 if i == 1 else 0)
    # Clamps bridge the break at different heights.
    for i, (z, ww, y) in enumerate(((h * .80, .30, d0 + depth * .10), (h * .30, .22, d0 - .005), (h * .98, .34, d0 + depth * .5))):
        o = b.slab(rect(-ww, -.030, ww, .030, .012), y - .012, y + .05, "metal" if i % 2 else "forged", bevel=.005)
        o.matrix_world = Matrix.Translation((crack, 0, z - drop * .5)) @ Euler((0, drop * 1.6, 0)).to_matrix().to_4x4() @ o.matrix_world
        if b.hi:
            for s in (-1, 1):
                b.bolt((crack + s * ww * .8, y - .014, z - drop * .5 - s * ww * drop * 1.2), .020)
    # Cables fall out of the break and climb back in.
    for j in range(4):
        y = d0 + depth * (.05 + .2 * j)
        b.tube([(crack - .26 - .05 * j, y, h * .40), (crack - .12, y - .03, -.01 + .02 * j), (crack + .16 + .03 * j, y - .03, .0 + .02 * j), (crack + .34 + .05 * j, y, h * .40)], .024 - .003 * j, "rubber", 6, 5, 16)
    b.tube([(-half * .9, d1 - .03, h * .9), (-half * .4, d1 - .06, h * 1.0 - .02), (half * .3, d1 - .05, h * .92), (half * .9, d1 - .04, h * .74)], .030, "rubber", 8, 5, 40)
    # The edge light runs along the longer girder and tears before the crack.
    x, z = -half * .93, h * .105
    for ln, on in ((.40, 1), (.03, 1), (.22, 1), (.02, 1), (.10, 0), (.05, 1), (.10, 0)):
        x1 = x + ln * (crack - .2 + half * .93)
        b.glow(rect(x, z - .010, x1, z + .010), d0 + depth * .055, "violet" if on else "ink")
        x = x1 + .03
    if b.hi:
        b.greebles(half * .34, depth * .36, 8, 4, .004, .04, lambda x, y, z: Vector((-half * .40 + x, d0 + depth * .5 + y, h * .985 + z * .6)))
        b.strands((crack + .02, d0 + .04, h * .5), (.5, -.7, -.6), 12, .014)
        b.comb((crack + (half - crack) * .60, d0 - .004, h * .42 - drop * .4), .34, h * .4)


def arch_pillar(b):
    pillar(b, .335, .325, 4.4, 20, 1)


def arch_beam(b):
    # The middle hangs a projector head beside the crack.
    beam(b, 3.4, .512, -.33, .33, .62, .05, 15)
    b.drum([(-.05, .13), (.02, .20), (.16, .21), (.20, .17), (.20, .13), (.10, .11)], "forged", (-.92, -.17, .25), (pi / 2, 0, 0), n=11, bottom=True)
    b.drum([(0, .125), (.03, .05)], "gloss", (-.92, -.29, .25), (pi / 2, 0, 0), n=11, bevel=0)


def portal_pillar(b):
    pillar(b, .232, .275, 3.4, 15, 2)


def portal_head(b):
    beam(b, 1.6, .405, -.30, .28, -.42, .045, 6)
    b.scale(.62, .30, .06, "second", (.75, -.285, .10), (-.25, .06, 0), thick=.04, cut=.4)


def plinth(b):
    dais(b, 1.33, .55, 11, 1, "violet", .30)


def pedestal(b):
    dais(b, .755, .45, 7, 1, "violet", .36)


def console(b):
    """A leaning desk trunk with a torn flank and the cradle of a screen; the screen itself is drawn by the game."""
    foot = [(-.50, -.34), (.46, -.36), (.59, -.20), (.57, .26), (.44, .36), (-.46, .36), (-.59, .22), (-.58, -.18)]
    at = lambda k, z, dy=0.0, q=1.0: [(x * k, y * k * q + dy, z) for x, y in foot]
    b.loft([at(1, 0), at(1, .06), at(.90, .12), at(.84, .14)], "ink", .010, caps=(False, True))
    b.loft([at(.62, .12), at(.50, .34, .02), at(.52, .60, .04), at(.78, .80, .04)], "ink", .010, caps=(False, False))
    b.loft([at(.92, .76, .04, .8), at(1, .80, .03, .85), at(1, .86, .02, .85), at(.94, .90, .02, .8)], "second", .008)
    b.scale(.62, .56, .07, "hull", (-.20, -.235, .14), (.02, .03, 0), thick=.05, cut=.22)
    b.scale(.36, .30, .045, "second", (.30, -.225, .14), (-.05, -.10, 0), thick=.045, cut=.45)
    for s, m in ((-1, "second"), (1, "hull")):
        b.scale(.40, .58, .05, m, (s * .43, .03, .15), (-.10, 0, s * pi / 2), cut=.3 if s > 0 else 0)
    for j in range(4):
        x = .20 + .075 * j
        b.tube([(x, -.20, .12), (x + .05, -.31, .34), (x - .03, -.30, .58), (x + .01, -.22, .78)], .026 - .004 * j, "rubber", 5, 5, 14)
    tilt = Matrix.Translation((0, -.355, 1.02)) @ Euler((-.22, 0, 0)).to_matrix().to_4x4()

    def put(o):
        o.matrix_world = tilt @ o.matrix_world
        return o
    # Cradle: a deep back, a chipped rim, a hood that has lost its right half.
    put(b.loft([[(x * k, y, z * k) for x, z in rect(-.54, -.335, .54, .33, .05)] for y, k in ((.30, .50), (.20, .78), (.06, 1), (.012, 1), (.004, .97))], "ink", .008))
    for o in ((rect(-.555, -.36, .30, -.29, .015), "metal"), (rect(-.555, -.27, -.492, .35, .015), "hull"), (rect(.492, -.36, .555, .20, .015), "hull"), (rect(-.50, .285, .12, .35, .015), "second")):
        put(b.slab(o[0], -.035, .05, o[1], bevel=.006, shrink=.97))
    put(b.slab([(-.58, .30), (.10, .33), (.04, .42), (-.52, .40)], -.12, .14, "hull", bevel=.008, shrink=.97))
    put(b.tube([(.30, .02, .33), (.36, -.03, .40), (.47, -.02, .36), (.52, .02, .22)], .014, "rubber", 5, 4))
    b.drum([(1.06, .10), (1.10, .155), (1.155, .155), (1.17, .12), (1.17, .06)], "metal", n=11)
    b.tube([(-.40, .22, .84), (-.50, .30, 1.05), (-.36, .24, 1.20), (-.20, .12, 1.12)], .022, "rubber", 6, 5, 16)
    b.glow(rect(-.46, .842, -.10, .858), -.292, "violet")
    b.glow(rect(-.07, .842, -.03, .858), -.292, "teal")
    if b.hi:
        b.greebles(.34, .44, 5, 6, .004, .04, lambda x, y, z: Vector((.30 + x, -.16 - z, .46 + y)))
        b.strands((.42, -.30, .60), (.4, -.8, -.2), 8, .009)
        b.comb((-.24, -.318, .56), .26, .10, (.02, 0, 0))
        for s in (-1, 1):
            b.bolt((s * .50, -.31, .09), .022)
            b.bolt(tilt @ Vector((s * .523, -.040, -.16)), .014, (pi / 2 - .22, 0, 0))


DEVICES = (arch_pillar, arch_beam, portal_pillar, portal_head, plinth, pedestal, console)

# Colours of the outpost of Sector III (zonePalettes.ts, hub_gallery); each Zone tints them (deviceModels.ts).
FINISHES = (
    ("hull", "base:forged", 0x423c50, .7, .4, 0), ("second", "second:painted", 0x25212d, .6, .45, 0), ("metal", "metal:brushed", 0x9c95ab, 1, .30, 0),
    ("forged", "anvil:slag", 0x423c50, .4, .6, 0), ("ink", "ink:rubber", 0x100e14, .1, .6, 0), ("rubber", "hose:rubber", 0x100e14, .1, .6, 0),
    ("gloss", "screen:none", 0x100e14, .2, .10, 0), ("violet", "light:none.violet", 0xa58fdc, 0, .5, 3), ("teal", "light:none.teal", 0x3fa39a, 0, .5, 3),
)


def assemble(run, seed, modules, image):
    master(run, 61, modules, FINISHES, DEVICES, STEP)


def game(kit):
    game_models(kit, DEVICES, STEP, 61)
