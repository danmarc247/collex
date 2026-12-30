"""Furnace husk, look study for the enemies of Sector II: a blank cracked head sunk forward on a neck of overlapping plates.

blender -b -t 12 -P assets-src/figures/furnace_husk.py -- <out dir> [scale 0.5] ; then python3 scripts/ink-figure.py <out dir>
Own design after the principles of style-refs/ref-80 to ref-86. Dense master, metres, Z up, front to -Y.
"""
import os
import sys
from math import pi

import bpy
import numpy as np

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from sdf_kit import *

args = sys.argv[sys.argv.index("--") + 1:]
OUT, SCALE = args[0], float(args[1]) if len(args) > 1 else 1
FAST = 1.6 if SCALE < .7 else 1
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

clay = bpy.data.materials.new("Clay")
clay.use_nodes = True
nt = clay.node_tree
nt.nodes.clear()
dif, res = nt.nodes.new("ShaderNodeBsdfDiffuse"), nt.nodes.new("ShaderNodeOutputMaterial")
dif.inputs["Color"].default_value = (.8, .8, .8, 1)
nt.links.new(dif.outputs[0], res.inputs[0])

CLOTH, PLATE, HELM, SINEW, WEB, PIPE, EMBER, WALL, WIRE, NEON = range(1, 11)
SPINE = [(0, .10, 1.34), (0, .06, 1.49), (-.004, -.035, 1.60), (-.012, -.135, 1.665)]
HEAD, TILT = vec((-.02, -.215, 1.755)), turn(20, 10, -24)
SHOULDER = {-1: vec((-.245, .0, 1.505)), 1: vec((.235, .035, 1.475))}
ELBOW = {-1: vec((-.335, .045, 1.215)), 1: vec((.315, .10, 1.19))}
WRIST = {-1: vec((-.345, -.07, .95)), 1: vec((.33, .03, .92))}


def torso(p):
    d = egg(p, (0, .015, 1.36), (.185, .135, .215))
    d = smin(d, egg(p, (0, .02, 1.13), (.14, .108, .16)), .09)
    d = smin(d, egg(p, (0, .03, .96), (.175, .13, .17)), .08)
    d = smin(d, cone(p, SHOULDER[-1], SHOULDER[1], .078, .07), .07)
    d = smin(d, cone(p, (0, .09, 1.45), (0, .06, 1.56), .125, .10), .08)
    return d


def neck(p):
    return path(p, SPINE, [.115, .108, .094, .08])


def arm(p, s):
    d = smin(ball(p, SHOULDER[s], .088), cone(p, SHOULDER[s], ELBOW[s], .07, .058), .04)
    return smin(d, cone(p, ELBOW[s], WRIST[s], .064, .052), .03)


def body(p):
    return smin(smin(torso(p), neck(p), .06), np.minimum(arm(p, -1), arm(p, 1)), .045)


def folds(p, drop):
    """Cloth: long folds that hang and gather, from warped noise stretched along the pull"""
    q = p.copy()
    q[..., 2] = q[..., 2] * F(.36) + F(.16) * noise(p, 7, 4) + p[..., 0] * F(drop)
    n = noise(q, 17, 1)
    r = 1 - np.abs(n) * F(1.9)
    return F(.019) * np.maximum(r, 0) ** 2 * (F(.6) + F(.5) * noise(p, 5, 8)) + F(.0035) * (1 - 2 * np.abs(noise(q, 38, 5))) - F(.004)


def cloth(p):
    d = body(p)
    # Coat skirt, open in front, and wide sleeves that break at the elbow.
    skirt = path(p, [(0, .03, 1.12), (0, .04, .8), (0, .05, .5)], [.15, .235, .29])
    split = np.abs(p[..., 0] + F(.05) + F(.03) * noise(p, 6)) - (F(1.08) - p[..., 2]) * F(.22)
    skirt = smax(np.abs(skirt) - F(.012), -np.maximum(split, p[..., 1] - F(.02)), .02)
    d = smin(d, skirt, .02)
    for s in (-1, 1):
        d = smin(d, cone(p, ELBOW[s] + vec((0, .01, .05)), WRIST[s] + vec((0, 0, .06)), .066, .083), .03)
        d = smin(d, cone(p, SHOULDER[s] + vec((s * .01, 0, -.06)), ELBOW[s] + vec((0, .015, .02)), .083, .076), .03)
    d = d - folds(p, .3) - F(.004)
    for s in (-1, 1):
        d = np.maximum(d, -(cone(p, WRIST[s] + vec((0, 0, .02)), WRIST[s] + vec((0, -.02, -.2)), .058, .07)))
    return d


# ---------------------------------------------------------------- neck: roofs of plate that climb to the skull
def climb(i, side):
    t0 = .085 + i * .047
    wide = (.23, .25, .265, .27, .265, .255, .24)[i]
    lift = .036 - i * .0016

    def f(p):
        t, th, r = along(p, SPINE)
        arc = th * r * side
        dn = smin(neck(p), torso(p) + F(.012), .05)
        # Each plate stands off at its lower edge and runs down towards the front.
        t = t + F(.12) * np.abs(arc) - F(.014) * noise(p, 13, i)
        gap = F(.010 + .008 * (i % 2)) + F(.012) * noise(p, 15, 77)
        region = np.maximum(np.abs(t - t0) - F(.0285), np.maximum(gap - arc, arc - F(wide + (.02 if side < 0 else -.012))))
        notch = np.maximum(np.abs(arc - F(wide * .55)) - F(.011), t0 - .012 - t)
        region = np.maximum(region, -notch) if (i + (side > 0)) % 3 == 1 else region
        d = slab(dn, lift + (t0 - t) * F(.34), .013, region + bite(p, .0085, 30, i * 3 + side), .010)
        hole = np.hypot(arc - F(wide * .82), t - t0 + F(.004)) - F(.0058)
        rim = np.abs(hole - F(.004)) - F(.0026)
        d = np.maximum(d, -hole)
        return smin(d, smax(rim, np.abs(dn - F(lift + .008)) - F(.004), .003), .004)
    return f


def scruff(p):
    """The nape: one long plate from the back up behind the head, bitten off"""
    t, th, r = along(p, SPINE)
    back = (pi - np.abs(th)) * r
    dn = smin(neck(p), torso(p) + F(.012), .05)
    region = np.maximum(np.abs(t - F(.27)) - F(.155), back - F(.052) + F(.10) * np.maximum(t - F(.3), 0)) + bite(p, .011, 24, 41)
    return slab(dn, .05, .016, region, .012)


# ---------------------------------------------------------------- chest, flank, belly
def breast(side):
    def f(p):
        x = p[..., 0] * side
        d = torso(p)
        z = p[..., 2] + F(.012) * noise(p, 12, side + 5)
        low = F(1.335 if side < 0 else 1.375)
        region = np.maximum(np.maximum(F(.014) - x, x - F(.165) - (z - F(1.4)) * F(.35)), np.maximum(low + x * F(.42) - z, z - F(1.475) + x * F(.20)))
        cut = np.maximum(np.abs(z - x * F(.42) - low - F(.052)) - F(.0085), np.abs(x - F(.088)) - F(.05))
        region = np.maximum(region, -cut)
        front = p[..., 1] - F(.03)
        dd = slab(d, .027 + .0 * x, .017, np.maximum(region + bite(p, .009, 26, 60 + side), front), .012)
        # A pressed step follows the lower rim.
        step = np.abs(z - x * F(.42) - low - F(.03)) - F(.0025)
        dd = np.maximum(dd, -np.maximum(step, F(.029) - d))
        for hx, hz in ((.04, 1.445), (.135, 1.44)):
            dd = np.maximum(dd, -(np.hypot(x - F(hx), z - F(hz)) - F(.0062)))
        return dd
    return f


def lamella(i, side):
    """Flank: broad slats that overlap downwards like a shutter, cut to a slant in front. The third on the near side is torn off."""
    z0, start = 1.31 - i * .050, (.035, .045, .06, .08)[i]
    reach = .235 if not (i == 2 and side < 0) else .13

    def f(p):
        d = torso(p)
        arc = np.arctan2(p[..., 0] * side, F(.015) - p[..., 1]) * F(.158)
        z = p[..., 2] - F(z0) - F(.16) * arc
        region = np.maximum(np.abs(z) - F(.031), np.maximum(F(start) - arc - z * F(.7), arc - F(start + reach)))
        region = region + bite(p, .0045, 22, 80 + i)
        dd = slab(d, F(.023) - z * F(.36), .015, region, .006)
        groove = np.maximum(np.abs(z + F(.014)) - F(.0016), F(.0245) - z * F(.36) - d)
        dd = np.maximum(dd, -groove)
        return np.maximum(dd, -(np.hypot(arc - F(start + .035), z - F(.008)) - F(.0042)))
    return f


def pauldron(p):
    """The heavy side: two shells that have slipped over each other, the upper one with a stepped window"""
    c = SHOULDER[-1] + vec((-.012, .0, .005))
    q = (p - c) @ turn(4, -24, 8)
    d = egg(q, (0, 0, 0), (.115, .125, .118))
    # Facets: planes that shave the ball into a cast shell.
    for n, o in (((-.6, -.75, .28), .103), ((-.93, .1, .35), .1), ((-.25, -.5, .83), .102), ((-.4, .6, .69), .106), ((.1, -.97, -.2), .108)):
        n = vec(n) / np.linalg.norm(n)
        d = smax(d, q @ n - F(o), .012)
    region = np.maximum(-q[..., 2] - F(.012) + F(.5) * np.maximum(q[..., 0], 0), q[..., 0] - F(.075))
    step = np.maximum(np.maximum(np.abs(q[..., 1] + F(.052)) - F(.040), F(.012) - q[..., 2] + F(.022) * (q[..., 1] > F(-.045))), q[..., 2] - F(.052) - F(.5) * np.maximum(q[..., 1] + F(.055), 0))
    up = slab(d, .014, .022, region + bite(p, .012, 22, 90), .013)
    up = np.maximum(up, -np.maximum(step, F(.014) - d))
    low = slab(d, -.008, .018, np.maximum(q[..., 2] + F(.004), -q[..., 2] - F(.085) - F(.35) * q[..., 0]) + bite(p, .014, 24, 91), .012)
    # A cast ledge and two parting lines take the egg out of it.
    ledge = np.abs(q[..., 2] - F(.030) - F(.25) * q[..., 1]) - F(.0022)
    seam = np.abs(q[..., 1] - F(.022) + F(.3) * q[..., 2]) - F(.0016)
    up = np.maximum(up, -np.maximum(np.minimum(ledge, np.maximum(seam, F(.030) + F(.25) * q[..., 1] - q[..., 2])), F(.0195) - d))
    dd = np.minimum(up, low)
    for y, z, r in ((.045, .03, .010), (-.01, -.05, .007), (-.085, -.012, .006)):
        dd = np.maximum(dd, -(np.hypot(q[..., 1] - F(y), q[..., 2] - F(z)) - F(r)))
    return dd


def stump(p):
    """The light side: only a torn rest of the shell"""
    c = SHOULDER[1]
    q = (p - c) @ turn(0, 20, -6)
    d = egg(q, (0, 0, 0), (.1, .108, .1))
    region = np.maximum(F(.028) - q[..., 2] - F(.4) * q[..., 1], -q[..., 0] - F(.06))
    return slab(d, .012, .017, region + bite(p, .02, 19, 95), .011)


def hip(p):
    """Two tassets on the near hip, narrow blades that have slipped over each other"""
    out = None
    for at, rot, l, w, k in (((-.165, -.105, 1.015), turn(-7, 9, -48), .115, .052, 1), ((-.205, -.045, .985), turn(-4, 13, -74), .15, .046, 2)):
        q = (p - vec(at)) @ rot
        x, z = q[..., 0], q[..., 2]
        edge = np.maximum(np.abs(x + F(.012) * np.sin(z * F(17))) - F(w) * (F(.72) + z * F(2.2)), np.abs(z) - F(l))
        edge = np.maximum(edge, (x - z) * F(.707) - F(l * .78))
        d = smax(np.abs(q[..., 1] + F(3.2) * x * x) - F(.0085), edge + bite(p, .009, 26, 98 + k), .009)
        ridge = np.maximum(np.abs(np.abs(x) - F(w * .42)) - F(.0018), np.abs(z) - F(l * .7))
        d = np.maximum(d, -np.maximum(ridge, q[..., 1] + F(3.2) * x * x + F(.0045)))
        d = np.maximum(d, -(np.hypot(x - F(.012), z - F(l * .74)) - F(.006)))
        out = d if out is None else np.minimum(out, d)
    return out


def claw(s):
    """No hand: a dark cuff that ends in three straight blades of uneven length"""
    w = WRIST[s]
    rot = turn(-7, s * 5, 0)

    def g(p):
        q = (p - w) @ rot
        d = box(q, (0, -.005, -.035), (.036, .043, .055), round=.010)
        d = np.maximum(d, -np.maximum(np.abs(np.abs(q[..., 2] + F(.045)) - F(.012)) - F(.0016), -box(q, (0, -.005, -.035), (.0335, .0405, .06))))
        for y, l, k in ((-.034, .15, 0), (-.004, .20, 1), (.024, .115, 2)):
            t = np.clip((-q[..., 2] - F(.085)) / F(l), 0, 1)
            half = F(.0125) * (1 - t) ** F(.8) + F(.0004)
            blade = np.maximum(np.abs(q[..., 1] - F(y) + F(.10) * t * t * F(.35)) - half, np.abs(q[..., 0]) - F(.0085) * (1 - t * F(.75)))
            blade = np.maximum(blade, np.maximum(-q[..., 2] - F(.085 + l), q[..., 2] + F(.06)))
            d = np.minimum(d, blade * F(.8))
        return d
    return g


# ---------------------------------------------------------------- the head
def dome(q):
    """A long cranium over a narrow wedge of a face, hollow at the temples"""
    d = egg(q, (0, .034, .022), (.086, .142, .102))
    d = smin(d, egg(q, (0, -.062, -.05), (.056, .058, .088)), .05)
    x = np.abs(q[..., 0])
    m = np.stack((x, q[..., 1], q[..., 2]), -1)
    d = smax(d, -egg(m, (.098, -.082, -.018), (.046, .05, .036)), .022)
    # Two flat cheeks that meet in a blunt keel, without features.
    return smax(d, x * F(.52) - q[..., 1] * F(.854) - F(.1), .02)


def crack(q):
    """Distance from the long break that runs from the crown over the brow to the jaw"""
    z = q[..., 2]
    zig = np.interp(z, [-.13, -.085, -.06, -.02, -.008, .022, .034, .07, .088, .12], [-.030, -.012, -.021, .006, -.012, .004, .020, .012, .027, .022]).astype(F)
    return q[..., 0] - zig - F(.0035) * noise(q, 90, 11)


def skull(p):
    q = (p - HEAD) @ TILT
    d = dome(q)
    shell = np.maximum(d, -(d + F(.013)))
    c = crack(q)
    front = q[..., 1] - F(.045) + F(.03) * noise(q, 11, 2)
    # The break, wide at the brow, and a missing piece where an eye would be.
    shell = np.maximum(shell, -np.maximum(np.abs(c) - F(.0016) - F(.004) * np.exp(-((q[..., 2] - F(.02)) / F(.04)) ** 2), front))
    hole = np.maximum(np.maximum(c, -c - F(.044) - F(.02) * noise(q, 30, 6)), np.abs(q[..., 2] - F(.002) + c * F(.55)) - F(.0085) - F(.007) * noise(q, 42, 9) + c * F(-.0) - F(.16) * np.maximum(c + F(.03), 0))
    shell = np.maximum(shell, -np.maximum(hole, q[..., 1]))
    # Second, finer crack on the other side.
    c2 = q[..., 2] - F(.045) - F(.25) * q[..., 1] + F(.018) * noise(q, 19, 21)
    shell = np.maximum(shell, -np.maximum(np.maximum(np.abs(c2) - F(.0012), F(-.012) - d), np.maximum(q[..., 0] + F(.02), q[..., 1] - F(.02))))
    # Lower rim: snapped off along straight lines, with a few cooling slots above it.
    zag = np.abs(np.mod(q[..., 0] * F(17) + F(.15), 1) - F(.5)) * F(.045) + F(.016) * np.sign(noise(q * vec((1, 1, .1)), 33, 31))
    low = -q[..., 2] - F(.088) + zag - F(.22) * np.maximum(q[..., 1], 0)
    shell = np.maximum(shell, low)
    side = np.abs(q[..., 0]) - F(.03)
    slot = np.maximum(np.abs(np.mod(q[..., 1] * F(.94) + q[..., 2] * F(.34), F(.013)) - F(.0065)) - F(.0017), np.maximum(np.abs(q[..., 2] + F(.036) - F(.3) * q[..., 1]) - F(.017), np.maximum(-side, np.abs(q[..., 1] + F(.012)) - F(.034))))
    shell = np.maximum(shell, -np.maximum(slot, F(-.009) - d))
    # Screws and a pressed line round the crown.
    n = q / np.maximum(length(q), 1e-6)[..., None]
    for a, r in (((-.75, -.55, .25), .0062), ((-.9, .1, .05), .0068), ((-.45, -.8, .52), .0045), ((.7, -.5, .5), .006), ((-.72, -.1, .7), .0045)):
        a = vec(a) / np.linalg.norm(a)
        far = length(n - a) * F(.1)
        shell = np.maximum(shell, -np.maximum(far - F(r), F(-.006) - d))
        shell = np.minimum(shell, np.maximum(np.abs(far - F(r + .0022)) - F(.0014), np.abs(d) - F(.0022)))
    seam = np.abs(q[..., 1] - F(.055) + F(.22) * q[..., 2]) - F(.0011)
    return np.maximum(shell, -np.maximum(seam, F(-.0035) - d))


def core(p):
    q = (p - HEAD) @ TILT
    d = dome(q) + F(.019)
    return d + F(.0035) * np.sin(q[..., 2] * F(420)) * F(.6)


# ---------------------------------------------------------------- what grows out of the gaps
def sinews(p):
    d = np.full(p.shape[:-1], 9, F)
    for i, x in enumerate((-.046, -.028, -.006, .014, .037)):
        d = np.minimum(d, path(p, [(x * 1.3, -.085, 1.40), (x * 1.2, -.092, 1.47), (x * 1.1 - .003, -.128, 1.555), (x - .012, -.205, 1.645), (x - .015, -.215, 1.70)], [.012, .0125, .0115, .0105, .010][:5]))
    th = np.arctan2(p[..., 0], -p[..., 1])
    return np.minimum(d, neck(p) - F(.004) - F(.003) * np.sin(th * F(18)))


def hose(pts, r, wave=520):
    def f(p):
        d = path(p, pts, r)
        s = (p @ vec((.3, .25, .9)))
        return d + F(.0028) * np.sin(s * F(wave))
    return f


def bend(a, b, c, e, n=9):
    a, b, c, e = map(vec, (a, b, c, e))
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e) for t in np.linspace(0, 1, n)]


def flue(a, b, r, seed):
    """Exhaust pipe on the back, torn open at the mouth"""
    a, b = vec(a), vec(b)
    ax = (b - a) / np.linalg.norm(b - a)

    def f(p):
        t = (p - a) @ ax
        rad = length(p - a - t[..., None] * ax)
        l = F(np.linalg.norm(b - a))
        d = np.maximum(np.abs(rad - F(r)) - F(.0045), np.maximum(-t, t - l + F(.05) * noise(p, 26, seed)))
        for k in (.25, .5, .58):
            d = np.minimum(d, np.maximum(np.abs(rad - F(r + .005)) - F(.006), np.abs(t - l * F(k)) - F(.007)))
        return d
    return f


def strap(p):
    """Webbing over the light shoulder with stitched pads"""
    d = np.minimum(torso(p), arm(p, 1) + F(.02))
    c = p[..., 0] - F(.125) - (F(1.5) - p[..., 2]) * F(.12)
    pad = np.abs(np.mod(p[..., 2] - p[..., 1] * F(.5), F(.062)) - F(.031)) - F(.027)
    a = slab(d, .02, .012, np.maximum(np.abs(c) - F(.034), F(1.19) - p[..., 2]), .006)
    b = slab(d, .031, .014, np.maximum(np.maximum(np.abs(c) - F(.027), pad), F(1.24) - p[..., 2]), .007)
    belt = slab(torso(p) - F(.012), .016, .012, np.abs(p[..., 2] - F(1.045) + F(.12) * p[..., 0]) - F(.021), .005)
    return np.minimum(np.minimum(a, b), belt)


def packs(p):
    d = None
    for c, h, rot in (((-.052, -.148, 1.085), (.046, .032, .058), turn(-4, 3, -14)), ((.055, -.146, 1.075), (.050, .036, .066), turn(-3, -4, 14))):
        q = (p - vec(c)) @ rot
        b = box(q, (0, 0, 0), h, round=.011) - F(.002) * noise(p, 30, 2)
        lid = box(q, (0, -.004, h[2] * .62), (h[0] + .003, h[1] + .003, h[2] * .42), round=.010)
        line = np.maximum(np.abs(q[..., 0]) - F(h[0] * .55), np.abs(q[..., 2] + F(h[2] * .35)) - F(.0025))
        b = np.maximum(np.minimum(b, lid), -np.maximum(line, -q[..., 1] - F(h[1] + .001)))
        d = b if d is None else np.minimum(d, b)
    return d


def ember(p):
    q = (p - HEAD) @ TILT
    c = crack(q)
    return np.maximum(np.maximum(dome(q) + F(.0155), np.abs(q[..., 2] - F(.002) + c * F(.55)) - F(.0026)), np.maximum(c + F(.004), -c - F(.040)))


def make(fn, lo, hi, step, index, name):
    return sculpt(fn, lo, hi, step * FAST, clay, index, name)


make(cloth, (-.5, -.3, .62), (.5, .36, 1.62), .0042, CLOTH, "Coat")
make(sinews, (-.15, -.25, 1.34), (.15, .24, 1.78), .0022, SINEW, "Neck cables")
for i in range(7):
    t = .085 + i * .047
    y, z = np.interp(t, [0, .155, .29, .41], [.1, .06, -.035, -.135]), np.interp(t, [0, .155, .29, .41], [1.34, 1.49, 1.60, 1.665])
    for s in (-1, 1):
        make(climb(i, s), (-.24, y - .24, z - .15), (.24, y + .22, z + .17), .0024, PLATE, f"Neck plate {i} {s}")
make(scruff, (-.14, -.12, 1.38), (.14, .30, 1.90), .0026, PLATE, "Nape")
for s in (-1, 1):
    make(breast(s), (-.27, -.24, 1.27), (.27, .06, 1.53), .0022, PLATE, f"Breast {s}")
    for i in range(4):
        z = 1.31 - i * .050
        x = (-.27, .02) if s < 0 else (-.02, .27)
        make(lamella(i, s), (x[0], -.22, z - .07), (x[1], .22, z + .12), .0021, PLATE, f"Slat {i} {s}")
c = SHOULDER[-1]
make(pauldron, tuple(c - .17), tuple(c + .17), .0023, PLATE, "Heavy shoulder")
c = SHOULDER[1]
make(stump, tuple(c - .15), tuple(c + .15), .0024, PLATE, "Torn shoulder")
make(hip, (-.33, -.26, .86), (-.04, .08, 1.2), .0022, PLATE, "Hip plate")
for s in (-1, 1):
    make(claw(s), tuple(WRIST[s] + vec((-.12, -.17, -.29))), tuple(WRIST[s] + vec((.12, .08, .08))), .0017, PIPE, f"Claw {s}")
make(skull, tuple(HEAD - .175), tuple(HEAD + .175), .00125 * (1 if FAST == 1 else .9), HELM, "Skull")
make(core, tuple(HEAD - .16), tuple(HEAD + .16), .002, SINEW, "Core")
make(ember, tuple(HEAD - .13), tuple(HEAD + .13), .0014, EMBER, "Ember")
make(strap, (-.24, -.24, 1.0), (.3, .26, 1.62), .0024, WEB, "Webbing")
make(packs, (-.13, -.22, .98), (.14, -.07, 1.18), .0018, WEB, "Packs")
HOSES = [(bend((.10, .15, 1.36), (.24, .30, 1.62), (.19, .08, 1.78), (.055, -.13, 1.745)), .0115), (bend((.05, .17, 1.38), (.20, .36, 1.74), (.13, .10, 1.90), (.045, -.09, 1.80)), .009),
         (bend((-.10, .15, 1.34), (-.20, .30, 1.62), (-.20, .08, 1.76), (-.09, -.13, 1.72)), .010),
         (bend((.215, -.02, 1.52), (.30, -.16, 1.42), (.25, -.20, 1.24), (.12, -.15, 1.13)), .0095), (bend((.24, .0, 1.49), (.40, -.12, 1.40), (.34, -.17, 1.27), (.275, -.12, 1.17)), .0065)]
for i, (pts, r) in enumerate(HOSES):
    a = np.array(pts)
    make(hose(pts, r, 520 + 90 * i), tuple(a.min(0) - .03), tuple(a.max(0) + .03), .0018, SINEW, f"Hose {i}")
for i, (a, b, r) in enumerate((((.085, .17, 1.36), (.30, .31, 1.86), .027), ((.03, .18, 1.36), (.155, .36, 1.99), .021), ((.15, .15, 1.34), (.385, .22, 1.70), .017), ((-.09, .18, 1.34), (-.23, .36, 1.83), .022))):
    e = np.array((a, b))
    make(flue(a, b, r, i), tuple(e.min(0) - .06), tuple(e.max(0) + .06), .0022, PIPE, f"Flue {i}")

# ---------------------------------------------------------------- the alley behind: machinery that is only drawn
rnd = np.random.default_rng(11)


def cube(at, size, index, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, rot, 0))
    o = bpy.context.object
    o.scale = size
    b = o.modifiers.new("Edge", "BEVEL")
    b.width, b.segments = .015, 2
    o.data.materials.append(clay)
    o.pass_index = index


def wire(pts, r, index):
    cu = bpy.data.curves.new("Wire", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", r, 4
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for q, v in zip(sp.points, pts):
        q.co = (*map(float, v), 1)
    o = bpy.data.objects.new("Wire", cu)
    cu.materials.append(clay)
    o.pass_index = index
    scene.collection.objects.link(o)


cube((.6, 2.45, 1.6), (6, .1, 5), WALL)
for i in range(44):
    w, h = rnd.uniform(.12, .75), rnd.uniform(.12, .9)
    cube((rnd.uniform(-1.1, 2.6), 2.36 - rnd.uniform(0, .16), rnd.uniform(.1, 3.1)), (w, rnd.uniform(.08, .34), h), WALL)
for i in range(13):
    # Great ribs that arch over the wall.
    x = -.9 + i * .28
    wire(bend((x, 2.1, .2), (x - .1, 1.8, 1.4), (x + .25, 1.72, 2.4), (x + .75, 2.2, 3.2), 24), .035 if i % 3 else .06, WIRE)
for i in range(24):
    x, z = rnd.uniform(-1, 2.4), rnd.uniform(1.4, 3.2)
    wire(bend((x, 2.05, z), (x + rnd.uniform(-.3, .3), 1.8, z - rnd.uniform(.3, 1.2)), (x + rnd.uniform(-.1, .7), 1.8, z - rnd.uniform(.4, 1.3)), (x + rnd.uniform(.2, 1), 2.05, z - rnd.uniform(0, .6)), 20), rnd.uniform(.008, .022), WIRE)
wire([(1.62, 1.72, 1.10), (1.56, 1.72, 2.02)], .018, NEON)
wire([(1.555, 1.72, 2.08), (1.70, 1.66, 2.27)], .018, NEON)

# ---------------------------------------------------------------- light, camera, passes
from mathutils import Vector


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


vl = scene.view_layers[0]
for name, kind, at, power, size in (("key", "AREA", (1.0, -1.9, 3.3), 95, .35), ("cold", "AREA", (-1.7, 1.5, 2.5), 85, .5), ("warm", "AREA", (1.5, 1.35, 1.75), 60, .35), ("wall", "AREA", (.6, .9, 3.4), 60, 1.2)):
    la = bpy.data.lights.new(name, kind)
    la.energy, la.size = power, size
    o = bpy.data.objects.new(name, la)
    o.location = at
    scene.collection.objects.link(o)
    aim(o, (0, 0, 1.5) if name != "wall" else (.6, 2.4, 1.6))
    vl.lightgroups.add(name=name)
    o.lightgroup = name
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
cam.data.lens = 80
cam.location = (-1.42, -2.75, 1.22)
aim(cam, (0, 0, 1.345))
scene.collection.objects.link(cam)
scene.camera = cam
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1500, 2100, int(100 * SCALE)
r.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 40 if SCALE > .7 else 12
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = True
scene.cycles.pixel_filter_type = "BOX"
vl.use_pass_z = vl.use_pass_normal = vl.use_pass_position = vl.use_pass_object_index = vl.use_pass_ambient_occlusion = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "source.blend"), compress=True)
r.image_settings.media_type = "MULTI_LAYER_IMAGE"
r.image_settings.file_format = "OPEN_EXR_MULTILAYER"
r.image_settings.color_depth = "32"
r.filepath = os.path.join(OUT, "passes.exr")
bpy.ops.render.render(write_still=True)
print("triangles", sum(len(o.data.polygons) * 2 for o in scene.objects if o.type == "MESH"))
