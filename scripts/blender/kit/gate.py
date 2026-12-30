"""The gate of a Zone, and the small housing that stands in for a station whose file is missing."""
from math import cos, pi, sin, tau

from bench import *


def scale(finish, w, h, depth, bow, wear=.5, notch=0, sunk=0):
    """An armour slab that bulges forward; its lower corner may be broken away. Origin at the middle of its foot."""
    o = [(w / 2, 0), (w / 2, h), (w / 2 - 40, h + 34), (-w / 2 + 40, h + 34), (-w / 2, h), (-w / 2, notch), (-w / 2 + notch * 1.5, 0)]
    if not notch:
        o = o[:5] + [(-w / 2, 0)]
    plate(finish, o, depth, edge=14, wear=wear, bend=lambda x, y: bow * (1 - (2 * x / w) ** 2), most=w * .6, sunk=sunk)


begin('station_gate')
# Two unequal jambs: a dark spine, scales that overlap downwards, and hoses in the gap towards the door.
for side, wide in ((-1, 470), (1, 400)):
    x = side * (2215 - wide / 2)
    o = [(-wide / 2, -270), (wide / 2, -270), (wide / 2, 60), (wide * .28, 190), (-wide * .28, 190), (-wide / 2, 60)]
    beam('ink', [[(x + u * k, y, v * k) for u, v in o][::-1] for y, k in ((0, 1), (260, 1), (330, .9), (3020, .82), (3200, .95))], wear=.35, chips=(1, 2, 3, 4))
    for i in range(5):
        y = 300 + 560 * i
        if side > 0 and i == 3:
            continue
        with at(x + side * 6 * (i % 2), y, 150, rx=-.055, rz=.05 if side < 0 and i == 1 else 0):
            scale('shell' if i % 2 else 'cover', wide * (.96 - .035 * i), 545, 60, 62, wear=.55, notch=90 if i == 2 else 0)
            bolt(wide * .32, 90, 96, 18, 12, n=5)
    # Shoe that takes the knocks.
    beam('shell', [[(x + u * k, y, v * k + 14) for u, v in [(-wide * .5, -280), (wide * .5, -280), (wide * .53, 120), (wide * .3, 290), (-wide * .3, 290), (-wide * .53, 120)]][::-1] for y, k in ((0, 1), (170, 1), (280, .84))], wear=.9)
    inner = x - side * (wide / 2 + 28)
    for j in range(3):
        hose([(inner - side * 34 * j, 40, 40), (inner - side * 34 * j + 12, 900 + 200 * j, 66 - 18 * j), (inner - side * 30 * j, 2100, 50), (inner + side * 40, 3050, 100)], 24 - 4 * j, 3, 1, 'rubber' if j != 1 else 'bare')
# Bare socket where a scale is missing: ribs and a cut bundle.
for j in range(4):
    with at(2015, 2000 + 95 * j, 172):
        box('bare' if j % 2 else 'ink', 230, 40, 40, 7, .4)
for j in range(3):
    torn([(1930 + 60 * j, 2460, 150), (1920 + 60 * j, 2330, 260), (1900 + 80 * j, 2190 - 50 * j, 290 + 20 * j)], 17, wires=2, steps=2, n=4)

# The door: heavy lids that shut over one another from both sides and leave a crooked seam.
part('ink', [(-1790, 0, -60), (1840, 0, -60), (1840, 3100, -60), (-1790, 3100, -60)], [(0, 1, 2, 3)])
seam = (190, -130, 230, -60, 160)
high = 3000 / 5
for i, s in enumerate(seam):
    y = 70 + high * i
    left, right = -1740, 1790
    t = high + 70
    skew = 120 if i % 2 else -110
    for k, (a, b) in enumerate(((left, s - 14), (s + 14, right))):
        w = b - a
        sk = (0, skew) if k == 0 else (skew, 0)
        o = [(b + sk[1] * .5, y), (b - sk[1] * .5, y + t), (a - sk[0] * .5, y + t), (a + sk[0] * .5, y)]
        z = 26 * (i % 2) + 12 * k
        dent = i == 1 and k == 1
        def bend(x, v, a=a, b=b, dent=dent):
            u = (x - a) / (b - a)
            dip = -95 * max(0, 1 - ((x - 900) / 480) ** 2 - ((v - 960) / 330) ** 2) if dent else 0
            return 46 * sin(pi * min(1, max(0, u))) + dip - (v - y) * .05
        with at(z=z - 20):
            plate('cover' if (i + k) % 2 else 'shell', o, 74, edge=16, wear=.55, bend=bend, most=700 if not dent else 300, sunk=12 if i in (2, 4) else 0)
        # A stiffening rib and its rivets.
        if i in (0, 3) or (i == 2 and k):
            with at((a + b) / 2, y + t * .40, z + 108):
                box('ink', w * .62, 78, 46, 10, .7)
            for q in (-1, 1):
                bolt((a + b) / 2 + q * w * .24, y + t * .40, z + 130, 17, 12, n=5)
# Warning strokes on the lowest lid, half scraped off.
for i in range(12):
    if i in (5, 9):
        continue
    x = -1500 + 250 * i
    h = 230 if i % 4 else 140
    u = (x + 1740) / 1916 if x < 190 else (x - 204) / 1586
    z = 58 + 46 * sin(pi * min(1, max(0, u))) + (12 if x > 190 else 0)
    if -190 < x < 190:
        continue
    part('mark', [(x, 112, z), (x + 120, 112, z), (x + 120 + h * .55, 112 + h, z - 7), (x + h * .55, 112 + h, z - 7)], [(0, 1, 2, 3)])
# Threshold with a rail that has been driven over.
beam('bare', [[(x, y, z) for y, z in ((0, -90), (46, -40), (46, 130), (0, 250))] for x in (-1760, -500, 700, 1810)], wear=.3)

# Lintel: a long low hood, thicker on the side of the drive.
def lintel(x, k):
    return [(x, 3040 + v * 600 * k, u) for u, v in ((-280, 0), (250, 0), (420, .22), (400, .55), (200, .92), (-120, 1), (-280, .8))]


beam('ink', [lintel(x, k) for x, k in ((-2230, .62), (-2050, .84), (-600, .80), (-420, .94), (1500, 1), (1700, .82), (2230, .66))][::-1], wear=.8, chips=(2, 3, 4))
with at(-1330, 3170, 398, rx=.10):
    louvres(1180, 220, 4, 34, 'ink', 'rubber', missing=(2,))
for i, (x, w) in enumerate(((-250, 330), (250, 520), (900, 620))):
    with at(x, 3130, 398, rx=-.10):
        plate('shell' if i != 1 else 'cover', [(w / 2, 0), (w / 2 - 30, 330), (-w / 2 + 60, 330), (-w / 2, 0)], 40, edge=12, wear=.6, most=320, sunk=10 if i else 0)
# Drive: a drum on the roof line with a belt of cables that hang across the front.
with at(1180, 3480, 60):
    lathe('cover', [(-420, 150), (-390, 185), (-60, 185), (-50, 165), (50, 165), (60, 185), (390, 185), (420, 150)], 10, 'x', caps=(True, True))
    for x in (-250, 230):
        lathe('bare', [(x - 24, 196), (x + 24, 196)], 10, 'x')
for j in range(4):
    hose([(820 - 70 * j, 3470, 230), (300 - 80 * j, 3360 - 20 * j, 440), (-420 - 60 * j, 3010 - 60 * j, 430), (-1200 - 60 * j, 3070 - 30 * j, 440), (-1870 + 30 * j, 2860, 260)], 27 - 3 * j, 4, 2, 'rubber')
# The warning lamp keeps its place on top: a cage around the light, one bar gone.
lathe('ink', [(3390, 190), (3440, 160)], 10, caps=(False, True))
lathe('pilot', [(3440, 118), (3600, 118), (3640, 70)], 10, caps=(False, True))
for k in range(5):
    if k == 1:
        continue
    a = tau * k / 5 + .3
    tube('bare', [(146 * sin(a), 3420, 146 * cos(a)), (150 * sin(a), 3590, 150 * cos(a)), (60 * sin(a), 3676, 60 * cos(a))], 11, 4, (False, False))
lathe('ink', [(3660, 74), (3688, 60)], 8, caps=(True, True))

begin('station_fallback')
beam('shell', [[(x * k, y, z * k + s) for x, z in ((-850, -400), (850, -400), (850, 250), (640, 430), (-700, 430), (-850, 300))][::-1] for y, k, s in ((0, .97, 0), (120, 1, 0), (820, .96, -8), (1060, .74, -70), (1084, .66, -80))], wear=.7)
with at(-60, 420, 424, rx=-.03):
    louvres(1080, 420, 6, 30, 'ink', 'rubber', missing=(4,))
with at(610, 300, 420, rx=-.03):
    plate('cover', rounded(330, 420, 40), 26, 9, .5, most=0, sunk=8)
part('pilot', [(-585, 783, 437), (300, 783, 437), (300, 810, 436), (-585, 810, 436)], [(0, 1, 2, 3)])
for j in range(3):
    hose([(-760, 700 - 60 * j, 300), (-835 + 20 * j, 500, 420), (-700 + 60 * j, 200, 445), (-560 + 70 * j, 30, 430)], 30 - 5 * j, 5, 2)
