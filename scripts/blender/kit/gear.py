"""What the player wears on top of the suit: ear units, cuffs, shin plates, badge, and one piece per chassis.

Each piece is mounted by src/game/view/actors/heroLoadout.ts, so origins and reach stay as they are. Finish `tier`
is white and takes the colour of the item's tier in the game. One break per piece."""
from math import cos, pi, sin

import paints
from bench import *

paints.PAINTS.setdefault('tier', ('Tier', 0xffffff, .18, .34, .4))


def arc(finish, a0, a1, rows, thick, n=4, axis='y', skew=0.0):
    """Part of a cuff. a0, a1: degrees, 0 is the front (+z), 90 the right. rows: (height, radius). skew: degrees the
    far row is turned against the first one."""
    skins = []
    for k, (h, r) in enumerate(rows):
        turn = skew * k / max(1, len(rows) - 1)
        line = [(a0 + (a1 - a0) * i / n + turn) * pi / 180 for i in range(n + 1)]
        ring = [(r, a) for a in line] + [(r - thick, a) for a in reversed(line)]
        skins.append([(q * sin(a), h, q * cos(a)) if axis == 'y' else (q * sin(a), q * cos(a), h) for q, a in ring])
    grid(finish, skins)


def slab(finish, points, z0, z1, edge=4, wear=.5):
    with at(z=z0):
        plate(finish, points, z1 - z0, edge, wear, most=0)


# ---- ears: two units that do not match, a cooler at the back, one lead between them
begin('head')
lathe('ink', [(-128, 46), (-140, 50), (-152, 44)], 9, 'x', caps=(False, True))
with at(-150, -9, -18, ry=-pi / 2):
    plate('shell', [(30, -34), (38, 12), (16, 40), (-22, 36), (-40, 4), (-26, -36)], 14, 5, .5, most=0)
    slab('tier', [(20, 16), (12, 27), (-18, 24), (-20, 15)], 13, 16, 1, 0)
    slab('rubber', [(18, -22), (22, 4), (-22, 2), (-14, -24)], 13, 16, 1, 0)
with at(134, -9, -22, ry=pi / 2):
    plate('cover', [(46, -40), (48, 22), (30, 42), (-26, 48), (-44, 30), (-40, -46), (12, -53)], 26, 7, .6, most=0)
    with at(4, -4, 26):
        plate('ink', rounded(52, 46, 9, 1), 7, 3, .3, most=0)
        part('tier', [(-20, 8, 8), (18, 8, 8), (14, 14, 8), (-20, 14, 8)], [(0, 1, 2, 3)])
        part('tier', [(-20, -4, 8), (2, -4, 8), (-1, 2, 8), (-20, 2, 8)], [(0, 1, 2, 3)])
    # A blade that listens, bent back.
    with at(34, 24, 12, rz=-.5):
        plate('bare', [(-6, -20), (7, -20), (5, 34), (-2, 40)], 5, 2, 0, most=0, back=True)
with at(0, -12, -122, ry=pi):
    plate('shell', [(56, -30), (50, 26), (-40, 34), (-58, 12), (-54, -32)], 24, 6, .5, most=0)
    for j in range(4):
        with at(-34 + j * 21, 0, 24, rz=-.16):
            plate('ink' if j != 2 else 'danger', [(6, -20), (6, 19), (-6, 19), (-6, -20)], 10, 3, .3, most=0)
hose([(-140, -40, -34), (-116, -58, -92), (-50, -50, -140)], 7, 4, 3)
torn([(132, 12, -62), (112, 26, -104), (76, 22, -128)], 6, steps=2, n=4)

# ---- cuff of the glove, y up to the elbow
begin('gloves')
arc('ink', 0, 360, [(-62, 47), (-20, 52), (40, 55), (62, 49)], 8, 10)
arc('shell', -118, -34, [(-54, 58), (4, 66), (56, 63)], 9, 3, skew=8)
arc('cover', 40, 168, [(-40, 58), (12, 67), (58, 64)], 9, 4, skew=-10)
arc('danger', 172, 226, [(-50, 57), (30, 63)], 8, 2, skew=6)
arc('tier', -120, -34, [(-44, 61), (-36, 62)], 6, 3)
arc('tier', 60, 158, [(44, 68), (51, 67)], 6, 3)
with at(0, 4, 49):  # a small screen, split by a crack
    plate('ink', [(27, -38), (29, 24), (17, 40), (-26, 40), (-29, -20), (-18, -38)], 16, 4, .5, most=0)
    slab('glass', [(19, -26), (20, 26), (-18, 28), (-20, -14)], 15, 18, 1, 0)
    part('arc', [(-14, 10, 18.6), (12, 14, 18.6), (12, 18, 18.6), (-14, 14, 18.6)], [(0, 1, 2, 3)])
    part('arc', [(-14, 0, 18.6), (2, 2, 18.6), (2, 5, 18.6), (-14, 3, 18.6)], [(0, 1, 2, 3)])
    part('bare', [(-20, -14, 18.8), (1, -4, 18.8), (20, -22, 18.8), (3, -8, 18.8)], [(0, 1, 2), (0, 2, 3)])
hose([(38, -48, 40), (58, -14, 32), (54, 34, 36)], 6, 4, 3)

# ---- shin: three plates like shingles, the middle one split
begin('boots')
with at(0, 0, 24):
    plate('ink', [(30, -106), (44, -30), (56, 34), (54, 92), (16, 104), (-50, 88), (-54, 22), (-36, -40), (-34, -92)], 18, 5, .3, most=0)
with at(0, 0, 40, rx=.05):
    plate('cover', [(34, 34), (48, 62), (34, 105), (-26, 102), (-46, 70), (-36, 30)], 26, 7, .7, most=0)
    part('tier', [(-34, 70, 26.8), (30, 78, 26.8), (30, 86, 26.8), (-34, 78, 26.8)], [(0, 1, 2, 3)])
    part('tier', [(-30, 55, 26.8), (-4, 58, 26.8), (-6, 64, 26.8), (-32, 61, 26.8)], [(0, 1, 2, 3)])
with at(0, 0, 38, rx=.07):
    plate('shell', [(38, -44), (44, 26), (8, 44), (4, -4), (14, -46)], 26, 6, .6, most=0)
    plate('shell', [(4, -48), (-6, -6), (-1, 38), (-43, 20), (-36, -36)], 21, 6, .6, most=0)
with at(0, 0, 36, rx=.08):
    plate('cover', [(24, -107), (36, -56), (-32, -48), (-30, -94)], 24, 6, .7, most=0)
for s in (1, -1):
    hose([(s * 44, 74, 38), (s * 54, 10, 40), (s * 38, -76, 42)], 6, 4, 2)
bolt(20, 92, 62, 6, 4)
bolt(-20, -84, 56, 6, 4)

# ---- badge: a snapped card in a frame, its lead cut
begin('lanyard')
with at(0, 0, -7, rz=-.16):
    plate('ink', [(27, -38), (27, 28), (18, 36), (-25, 36), (-27, -30), (-20, -38)], 13, 3, .5, most=0)
    slab('ceramic', [(21, -8), (21, 29), (-20, 30), (-21, 6), (-4, -2), (4, 5)], 12, 16, 1.5, 0)
    slab('shell', [(20, -32), (21, -15), (5, -2), (-4, -9), (-21, -1), (-19, -32)], 12, 15, 1.5, .3)
    part('tier', [(-17, 17, 16.6), (18, 16, 16.6), (18, 24, 16.6), (-17, 25, 16.6)], [(0, 1, 2, 3)])
    part('danger', [(-15, -24, 15.6), (8, -24, 15.6), (6, -18, 15.6), (-15, -18, 15.6)], [(0, 1, 2, 3)])
with at(-5, 46, -4, rz=.19):
    plate('bare', [(13, -12), (10, 11), (-10, 13), (-13, -12)], 10, 3, .2, most=0)
torn([(12, 34, 0), (22, 46, 2), (20, 54, 4)], 3, steps=2, n=3)

# ---- breacher: blast guard on the shoulder, louvres that let the shock out
begin('breacher')
with at():
    arc('ink', -52, 96, [(-126, 74), (126, 74)], 12, 4, 'z')
    arc('shell', -58, 6, [(-136, 88), (-30, 96), (58, 92)], 12, 3, 'z', 6)
    arc('cover', 12, 58, [(-110, 98), (0, 108), (130, 102)], 12, 3, 'z', -5)
    arc('danger', -50, 2, [(74, 92), (136, 86)], 10, 3, 'z', 7)
    arc('shell', 64, 104, [(-128, 92), (40, 104), (108, 98)], 12, 2, 'z', 5)
for j in range(4):  # slits between the plates, one of them dead
    a = (9 if j < 2 else 61) * pi / 180
    z = (-84, 36, -70, 48)[j]
    with at(88 * sin(a), 88 * cos(a), z, rz=-a):
        part('pilot' if j != 2 else 'ink', [(-4, 0, -30), (-4, 0, 30), (4, 0, 26), (4, 0, -34)], [(0, 1, 2, 3)])
hose([(-66, -20, 96), (-30, 40, 142), (20, 72, 140), (60, 40, 134)], 8, 4, 2)
bolt(-40, 60, 134, 9, 6)

# ---- capacitor: a stack of discharge plates between two rails, the upper end burnt open
begin('capacitor')
grid('ink', [[(-30, y, -34), (30, y, -34), (36, y, 14), (-36, y, 14)] for y in (-120, 236)])
for j in range(7):
    y = -104 + j * 42
    burnt = j == 5
    with at(2 if burnt else 0, y, 2, rz=.13 if burnt else 0, rx=-.1 if burnt else 0):
        grid('shell' if j % 2 else 'cover', [[(-w, h, -48), (w, h, -48), (w, h, 24), (w - 14, h, 42), (14 - w, h, 42), (-w, h, 24)] for h, w in ((0, 40), (20, 43))])
for j in (0, 1, 2, 4):
    y = -80 + j * 42
    part('arc', [(-26, y, 30), (22 if j != 2 else -4, y, 30), (22 if j != 2 else -4, y + 9, 30), (-26, y + 9, 30)], [(0, 1, 2, 3)])
for s in (1, -1):
    tube('bare', [(s * 42, -118, 0), (s * 42, 80, 4), (s * 38, 210 if s > 0 else 140, 0)], 5, 4)
lathe('rubber', [(232, 26), (252, 24), (264, 14)], 6, turn=.5)
torn([(16, 214, 24), (22, 150, 110), (20, 60, 176), (14, -20, 190)], 9, steps=2, n=4)

# ---- rangefinder: one flat housing with a slit for an eye, a thin tube above it
begin('rangefinder')
with at(0, -2, -100):
    beam('shell', [[(34 * k, -38 * k, z), (42 * k, 6 * k, z), (24 * k, 36 * k, z), (-28 * k, 34 * k, z), (-41 * k, -8 * k, z), (-26 * k, -39 * k, z)] for z, k in ((0, .72), (24, 1), (150, 1), (196, .86))], .5)
with at(0, -2, 94):
    plate('ink', [(28, -30), (35, 4), (18, 30), (-24, 28), (-34, -6), (-22, -32)], 14, 5, .5, most=0)
    part('pilot', [(-25, -6, 14.6), (28, 2, 14.6), (27, 9, 14.6), (-24, 2, 14.6)], [(0, 1, 2, 3)])
    part('glass', [(-18, 10, 14.6), (22, 15, 14.6), (14, 23, 14.6), (-17, 21, 14.6)], [(0, 1, 2, 3)])
for j in range(3):
    with at(0, 42 + j * 17, -26 + j * 5, rz=.04 * (j - 1)):
        box('ink' if j % 2 else 'cover', 44 - j * 6, 13, 78 - j * 12, 3, .4)
with at(4, 122, -80, rx=-.05):
    lathe('cover', [(0, 17), (12, 24), (118, 24), (128, 30), (170, 28)], 6, 'z', caps=(True, True))
    part('pilot', [(-16, -4, 170.6), (15, -4, 170.6), (15, 4, 170.6), (-16, 4, 170.6)], [(0, 1, 2, 3)])
hose([(-20, 106, -70), (-42, 64, -88), (-34, 14, -84)], 6, 4, 3)

# ---- antenna: a split blade with a kink, one lit gap
begin('antenna')
grid('ink', [[(-w, y, -w), (w, y, -w), (w, y, w), (-w, y, w)] for y, w in ((-180, 14), (-168, 19), (-96, 19), (-82, 12))])
grid('shell', [[(x - w, y, -5), (x + w, y, -5), (x + w, y, 5), (x - w, y, 5)] for y, x, w in ((-90, -5, 6), (20, -8, 5), (70, -13, 4), (190, -11, 2))])
grid('bare', [[(x - w, y, -4), (x + w, y, -4), (x + w, y, 4), (x - w, y, 4)] for y, x, w in ((-90, 7, 5), (30, 10, 4), (104, 15, 3))])
part('pilot', [(-2, -40, 3), (4, -40, 3), (6, 24, 3), (-3, 24, 3)], [(0, 1, 2, 3)])
part('pilot', [(4, -40, -3), (-2, -40, -3), (-3, 24, -3), (6, 24, -3)], [(0, 1, 2, 3)])
for y in (-62, 36):
    grid('rubber', [[(-17, h, -9), (17, h, -9), (17, h, 9), (-17, h, 9)] for h in (y, y + 13)])
