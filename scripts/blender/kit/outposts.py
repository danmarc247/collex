"""Lamp heads and posts of the four later outposts. Each outpost has one idea: heat, folds, one clean wing, a burst."""
from math import cos, pi, sin, tau

from bench import *


def pane(finish, w, y0, y1, z, lean=0):
    part(finish, [(-w / 2, y0, z), (w / 2, y0, z), (w / 2, y1, z - lean), (-w / 2, y1, z - lean)], [(0, 1, 2, 3)])


def heads(name):
    """Each head exists as a tall flood lamp and as a low strip."""
    for kind, y0, y1 in (('flood', -323, 73), ('sodium', -85, 105)):
        begin('fixture_%s_%s' % (name, kind))
        yield y0, y1, y1 - y0, kind == 'flood'


for y0, y1, h, tall in heads('foundry'):
    # A cowl like an exhaust: thick fins around a glowing coil.
    prof = [(-.95, .25), (-1, .6), (-.62, .97), (.1, 1), (.85, .82), (.88, .66), (0, .80), (-.7, .55)]
    beam('ink', [[(x, y0 + h * v, u * 185) for u, v in prof] for x in (-400, 400)], wear=.4, chips=(2, 3, 4))
    n = 6
    for i in range(n):
        x = -390 + 780 * i / (n - 1)
        k = 1.05 if i % 2 else 1
        o = [(-1.05, .06), (-1.08 * k, .62), (-.66, 1.0), (.15, 1.0), (1.0, .84), (1.08, .60), (.86, .62), (.1, .80), (-.72, .5), (-.8, .06)]
        beam('shell' if i not in (0, n - 1) else 'cover', [[(x + s * (26 if i in (0, n - 1) else 13), y0 + h * v, u * 196) for u, v in o] for s in (-1, 1)], wear=.35, chips=(2, 3, 4))
    loops = 3 if tall else 1
    line = []
    for i in range(loops):
        y = y0 + h * (.62 - .46 * i / max(1, loops - 1) if tall else .42)
        line += [(-340, y, 40), (340, y, 40)][::1 if i % 2 else -1]
    tube('lamp', line, 24, 5)
    pane('ink', 780, y0 + h * .08, y0 + h * .78, -30, 20)
    pane('lamp', 640, y0 + h * .10, y0 + h * .16, 60)
    for s in (-1, 1):
        hose([(s * 330, y0 + h * .5, -190), (s * 250, y0 - (18 if tall else 8), -120), (s * 60, y0 + 4, -20)], 22, 5, 2, 'rubber')
begin('pole_foundry')
for s, r in ((-1, 44), (1, 34)):
    lathe_r = [(0, r * 1.5), (60, r * 1.5), (90, r), (470, r), (480, r * 1.25), (520, r * 1.25), (530, r * .92), (1000, r * .85)]
    with at(x=s * 62):
        lathe('shell' if s < 0 else 'ink', lathe_r, 8, caps=(False, True))
for y in (190, 330, 700, 850):
    beam('cover', [[(x, y + d, z) for x, z in ((-128, -60), (128, -48), (118, 62), (0, 80), (-128, 66))][::-1] for d in (0, 26)], wear=.5)
hose([(0, 20, 60), (22, 260, 66), (-16, 600, 60), (10, 960, 40)], 14, 4, 3, 'bare')
lathe('ink', [(0, 122), (24, 122), (44, 92)], 8, squash=.68)

for y0, y1, h, tall in heads('gallery'):
    # Folded blades that open downwards; the light sits in the fold.
    m = (y0 + y1) / 2
    for i, (x, turn, k) in enumerate(((-300, .30, 1), (-20, -.16, 1.1), (270, .24, .95))):
        with at(x, y1, -30, ry=turn):
            w = 330
            o = [(-w / 2, 0, -130), (w / 2, 10, -130), (w / 2 + 14, 46 * k, 30), (0, 62 * k, 70), (-w / 2, 34, 40)]
            low = [(-w * .44, -h * .55, 120), (w * .30, -h * .62, 150), (w * .55, -h * .30, 190)]
            f = [(0, 4, 3, 1), (1, 3, 2), (4, 5, 6, 3), (3, 6, 7, 2)]
            v = [*o, *low]
            part('shell' if i != 1 else 'cover', v, f)
            part('shell' if i != 1 else 'cover', [(a, b - 12, c - 14) for a, b, c in v], [q[::-1] for q in f])
            tube('bare', [Vector(v[4]) + Vector((0, 3, 4)), Vector(v[3]) + Vector((0, 4, 4)), Vector(v[2]) + Vector((0, 3, 2))], 6, 4, (False, False))
    for s in (-1, 1):
        beam('ink', [[(x * s, y, z) for y, z in ((y0 - 34, -60), (y0 + h * .3, -190), (y1 + 46, -90), (y1 + 20, 60), (y0 + h * .5, 120), (y0 - 20, 60))][::s] for x in (430, 482)], wear=.7)
    pane('ink', 840, y0 + 6, y1 - 20, -60, 40)
    for i, (a, b) in enumerate(((-346, -120), (-90, 150), (190, 346))):
        if i == 2:
            tube('glass', [(a, m, 20), (b, m, 20)], min(30, h * .18), 5)
            tube('lamp', [(b - 26, m, 20), (b, m, 20)], min(32, h * .19), 5)
        else:
            part('lamp', [(a, y0 + h * .14, 10), (b, y0 + h * .10, 26), (b, y1 - h * .32, 0), (a, y1 - h * .28, -16)], [(0, 1, 2, 3)])
    hose([(-420, m, -170), (-240, y0 - 20, -180), (20, y0 - 26, -80)], 15, 4, 3)
begin('pole_gallery')
for s in (-1, 1):
    line = curve([(s * 118, 0, 0), (s * 146, 230, 12), (s * 40, 480, 0), (-s * 60, 700, -14), (-s * 74, 1000, 0)], 2)
    rows = []
    for i, p in enumerate(line):
        t = i / (len(line) - 1)
        w, d = 32 - 10 * t, 52 - 18 * t
        rows.append([p + Vector((u * w, 0, v * d + s * 14)) for u, v in ((-1, -.6), (1, -.9), (1, .5), (0, 1), (-1, .6))])
    beam('shell' if s < 0 else 'ink', [[tuple(q) for q in r][::-1] for r in rows], wear=.45, chips=(1, 2, 3))
with at(0, 590, 0):
    lathe('cover', [(-46, 70), (-30, 92), (30, 92), (46, 66)], 7, caps=(True, True), squash=.8)
hose([(-80, 60, -50), (-30, 400, -62), (60, 640, -60), (20, 960, -40)], 13, 4, 3)
beam('ink', [[(x * k, y, z * k) for x, z in ((-168, -84), (168, -84), (150, 70), (-150, 70))][::-1] for y, k in ((-14, 1), (20, 1), (40, .8))], wear=.8)

for y0, y1, h, tall in heads('bleach'):
    # One unbroken wing; a thin slit of light under it.
    top = []
    for x, k, drop in ((-486, .30, .34), (-430, .72, .20), (-200, 1, .04), (180, 1, 0), (420, .84, .12), (486, .4, .28)):
        top.append([(x, y1 + 28 - h * (drop + v * .34), -190 + u * 460 * k + 30 * (1 - k)) for u, v in ((0, .55), (.05, .14), (.42, 0), (.92, .30), (1, .48), (.5, .62))])
    grid('ceramic', top)
    grid('gloss', [[(x * .86, y0 + (y - y0) * .86 - 10, z * .72 - 6) for x, y, z in r] for r in top])
    tube('lamp', [(-386, y0 + h * .30, 70), (386, y0 + h * .30, 70)], min(26, h * .16), 6)
    pane('lamp', 700, y0 + h * .06, y0 + h * .13, 40)
    tube('ink', [(0, y0 - 6 if tall else y0, -20), (0, y0 + h * .5, -60)], 40, 8)
begin('pole_bleach')
rows = []
for y, k, tw in ((0, 1.0, 0), (30, .98, 0), (70, .60, 0), (420, .46, .10), (760, .40, .18), (1000, .44, .24)):
    ring_ = []
    for i in range(10):
        a = tau * i / 10
        u, v = 130 * k * cos(a), 85 * k * sin(a)
        ring_.append((u * cos(tw) - v * sin(tw), y, -(u * sin(tw) + v * cos(tw))))
    rows.append(ring_)
grid('shell', rows)
tube('gloss', [(8, 90, 52), (6, 420, 40), (0, 760, 36), (-6, 980, 38)], 8, 4)

for y0, y1, h, tall in heads('collapse'):
    # The housing has burst: one half still holds, the other half is ribs and torn sheet.
    sect = [(-.9, .05), (-1, .55), (-.6, .98), (.4, .98), (.8, .74), (.7, .66), (.3, .84), (-.6, .8), (-.82, .4)]
    beam('shell', [[(x, y0 + h * v * k + lift, u * 180) for u, v in sect] for x, k, lift in ((-420, .94, 0), (-390, 1, 0), (-60, 1, 0), (10, .97, 8))], wear=.9, chips=(1, 2, 3, 4))
    for i, x in enumerate((90, 200, 312, 410)):
        bend_ = 18 * sin(i * 2.1)
        tube('ink', [(x + bend_, y0 + h * .05, -165), (x, y0 + h * .55, -190), (x - bend_, y1 - h * .04, -80), (x + 8, y1 - h * .06 - (h * .2 if i == 1 else 0), 90), (x, y0 + h * .68, 150)], 12, 4)
    for i, (a, b, c) in enumerate((((0, .96, -110), (150, .90, -60), (40, .80, 120)), ((20, .97, 60), (190, .70, 200), (10, .74, 160)), ((330, 1.0, -120), (420, .84, -60), (300, .86, 60)))):
        q = [(x, y0 + h * v, z) for x, v, z in (a, b, c)]
        part('cover', q, [(0, 1, 2), (2, 1, 0)])
    n = 3 if tall else 1
    for i in range(n):
        y = y0 + h * (.2 + .22 * i if tall else .4)
        r = min(30, h * .17)
        tube('lamp', [(-345, y, 40), (40 if i != 1 else -120, y, 40)], r, 5)
        if i != 2:
            tube('glass', [(150, y, 40), (330, y - 8, 46)], r * .9, 5)
    pane('ink', 800, y0 + h * .06, y1 - h * .22, -70, 30)
    for i in range(6):
        x = -350 + 120 * i
        out = 70 if i == 4 else 0
        tube('bare' if i == 2 else 'ink', [(x, y1 - h * .2, 165), (x + out, y0 + h * .45, 185 + out * .5), (x + out * .4, y0 + h * .02, 150)], 9, 4, (False, False))
    torn([(180, y0 + h * .6, -60), (260, y0 + h * .3, 60), (300, y0 + 4, 120)], 13, wires=2, steps=2, n=4)
    with at(-425, (y0 + y1) / 2, 0, ry=-pi / 2):
        bolt(0, 0, 0, 40, 14, 'bare', 7)
begin('pole_collapse')
# Snapped at half its height and splinted.
lathe('ink', [(0, 70), (470, 50), (520, 44)], 7)
with at(22, 500, 0, rz=.045):
    lathe('ink', [(-20, 46), (500, 40)], 7)
for i, (x, z, a) in enumerate(((-78, 26, .03), (70, 48, -.05), (30, -62, .02))):
    with at(x, 480, z, rz=a, ry=.6 * i):
        box('shell' if i else 'cover', 52, 640 - 90 * i, 26, 7, .8)
for y in (240, 380, 610, 740):
    with at(4, y, 0, rz=.1 if y == 380 else -.06):
        lathe('bare' if y == 610 else 'ink', [(-14, 96), (14, 96)], 8, caps=(True, True), squash=.86)
for k in range(3):
    with at(ry=tau * k / 3 + .4):
        beam('shell', [[(x, y, z) for x, z in ((-24, 40), (24, 40), (20, 140 - y), (-20, 140 - y))][::-1] for y in (0, 22, 70)], wear=.9)
torn([(-30, 540, 60), (-90, 480, 90), (-120, 380, 70)], 12, wires=2, steps=2, n=4)
