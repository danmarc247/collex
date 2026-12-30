"""Floor devices of Sector II, side by side: the shelter post of the Zones and the map projector of the outpost.

Detailed master, metres, Z up, front to -Y. From the checkout root:
blender-game-assets compose assets-src/machines/devices_foundry.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,tech_cables,boltfactory --seed 53
CUDA_VISIBLE_DEVICES= blender -b -t 6 -P scripts/blender/machine_bake.py -- assets-src/machines/devices_foundry.py <dir> devices_foundry
node scripts/forge-devices.mjs foundry
"""
import os
import sys
from math import cos, pi, sin, tau

from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_dais import dais, turned
from machine_row import game_models, master, rect

STEP = 4.0
LIMIT = 2 * 3000
EFFORT = .5
WORN = .25


def post(b):
    """Shelter post: heat fins around a scorched core, torn open on one side, under a hood that hangs."""
    b.drum([(0, .20), (.05, .205), (.10, .15), (.17, .11)], "ink", n=9)
    for a, reach, m in ((.35, .275, "hull"), (2.35, .26, "second"), (4.35, .272, "hull")):
        turned(b.loft([[(x * w, y, z) for x, y, z in ((-.05, y0, z0), (.05, y0, z0), (.045, y0 + .02, z1), (-.045, y0 + .02, z1))] for y0, z0, z1, w in ((-reach, .0, .05, 1.0), (-reach * .8, .0, .10, 1.25), (-.13, .02, .24, 1.0), (-.06, .06, .42, .6))], m, .006), a)
    core = [(.02, 0, .1), (.0, .01, .7), (-.03, .015, 1.25), (.015, 0, 1.78)]
    b.tube(core, .078, "ink", 5, 8)
    # Fins: folded heptagons, none level. Two are gone, one hangs from its last bolt.
    z = .30
    for i in range(13):
        t = i / 12
        if i in (6, 7):
            z += .098
            continue
        r = (.245 - .055 * t) * (1 if i % 4 else .86)
        off = (b.rnd.uniform(-.014, .014), b.rnd.uniform(-.014, .014))
        tilt = (b.rnd.uniform(-.10, .10), b.rnd.uniform(-.10, .10), b.rnd.uniform(0, 1))
        if i == 8:
            tilt = (.42, .20, .3)
        rim = [(r * q * cos(tau * j / 7), r * q * sin(tau * j / 7)) for j, q in enumerate((1, .94, 1, 1.02, .9, 1, .97))]
        o = b.loft([[(x * k, y * k, zz) for x, y in rim] for zz, k in ((-.018, .80), (.0, 1), (.012, 1), (.030, .72))], "hull" if i % 3 else "second", .005)
        o.matrix_world = Matrix.Translation((off[0], off[1], z)) @ Euler(tilt).to_matrix().to_4x4()
        z += .098
    # The torn stretch: the core glows through a crack, hoses bulge out.
    for j, (za, zb, x) in enumerate(((.86, .93, -.012), (.945, 1.03, .012), (1.045, 1.075, -.004))):
        b.glow([(x - .012, za), (x + .014, za), (x + .004, zb), (x - .016, zb)], -.070, "amber")
    for j in range(3):
        a = .9 + 1.7 * j
        p = [(.10 * cos(a), .10 * sin(a), .72), (.25 * cos(a), .22 * sin(a), .88), (.24 * cos(a + .5), .24 * sin(a + .5), 1.02), (.09 * cos(a + .3), .09 * sin(a + .3), 1.18)]
        b.tube(p, .022 - .004 * j, "rubber", 5, 5, 10)
    # Two rails tie the fins together; one has snapped and bends outwards.
    b.tube([(.215, -.10, .10), (.225, -.11, .7), (.205, -.10, 1.3), (.165, -.06, 1.74)], .017, "metal", 5, 5)
    b.tube([(-.20, -.12, .10), (-.225, -.12, .42), (-.215, -.125, .66), (-.262, -.09, .86)], .017, "metal", 4, 5)
    b.tube([(-.165, -.06, 1.72), (-.19, -.08, 1.52), (-.195, -.10, 1.36), (-.17, -.17, 1.24)], .017, "metal", 4, 5)
    trunk = b.tube([(.06, .20, .06), (.10, .27, .6), (-.10, .25, 1.2), (.0, .14, 1.80)], .026, "rubber", 7, 5, 26)
    # Head: a collar, a lens and a hood in two unequal halves.
    b.drum([(1.70, .10), (1.74, .165), (1.80, .165), (1.84, .12)], "metal", n=9)
    b.drum([(1.82, .10), (1.87, .125), (1.96, .11), (2.0, .05)], "gloss", (0, 0, 0), (.06, .04, 0), n=9, bevel=0)
    for a, w, h, m, z0 in ((.5, .30, .30, "hull", 1.795), (2.5, .30, .26, "second", 1.80), (4.5, .28, .20, "hull", 1.78)):
        turned(b.scale(w, h, .05, m, (0, -.150, z0), (-.30, 0, 0), thick=.035, cut=.35 if m == "hull" else 0), a)
    b.tube([(.05, .10, 1.80), (.07, .13, 1.95), (.045, .10, 2.092)], .012, "metal", 2, 4)
    b.glow(rect(-.055, 1.752, .03, 1.772), -.166, "amber")
    b.glow(rect(.04, 1.752, .06, 1.772), -.164, "teal")
    if b.hi:
        b.wound(trunk, 53)
        for i in range(6):
            a = tau * i / 6 + .3
            b.bolt((.185 * cos(a), .185 * sin(a), .058), .016, (0, 0, 0))
        b.strands((-.262, -.09, .86), (-.5, -.2, 1), 6, .007)
        b.strands((.06, -.10, 1.10), (.3, -.8, -.4), 9, .008)
        b.comb((.0, -.112, 1.22), .10, .12)


def projector(b):
    dais(b, 1.05, .64, 9, 1, "amber")


DEVICES = (post, projector)

# Colours of the outpost of Sector II (zonePalettes.ts, hub_foundry); each Zone tints them (deviceModels.ts).
FINISHES = (
    ("hull", "base:forged", 0x5e4e3e, .7, .4, 0), ("second", "second:painted", 0x3a322b, .6, .45, 0), ("metal", "metal:brushed", 0xa08c70, 1, .32, 0),
    ("forged", "anvil:slag", 0x5e4e3e, .4, .6, 0), ("oxide", "accent:oxide", 0x2f8e84, .3, .6, 0), ("ink", "ink:rubber", 0x15110d, .1, .6, 0),
    ("rubber", "hose:rubber", 0x15110d, .1, .6, 0), ("gloss", "screen:none", 0x15110d, .2, .10, 0),
    ("amber", "light:none.amber", 0xd99a50, 0, .5, 3), ("teal", "light:none.teal", 0x2f8e84, 0, .5, 3),
)


def assemble(run, seed, modules, image):
    master(run, 53, modules, FINISHES, DEVICES, STEP)


def game(kit):
    game_models(kit, DEVICES, STEP, 53)
