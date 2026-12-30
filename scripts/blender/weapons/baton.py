"""Arc-Baton: a coil in an open cage, three tines at the tip, one of them broken off. One hand, palm at the origin, long axis y."""
from bench import *


def baton(b, plug):
    # Grip with finger swells, a hooked pommel.
    cuts = [c for i in range(13) for c in b.cutter(lambda: b.box("rubber", (0, -78 + i * 13, 0), (80, 3.4, 80), 0, (0, 0, .28)))]
    b.loft("rubber", [(-98, 0, 0, 18, 18, 2.8), (-78, 1, 0, 23, 21, 2.8), (-30, 2, 0, 20, 19, 2.6), (20, 1, 0, 22, 20, 2.6), (76, 0, 0, 21, 20, 2.6), (96, 0, 0, 18, 18, 2.6)], 8, 5, axis="y", cuts=cuts)
    b.loft("shell", [(-122, 6, 0, 13, 15, 3), (-114, 4, 0, 24, 23, 3.4), (-98, 0, 0, 25, 24, 3.4), (-88, 0, 0, 20, 20, 3)], 8, 3, axis="y", bevel=1.4, cuts=b.slots(-10, -108, 2, 20, (10, 5, 70), 0))
    b.plate("bone", [(14, -120, 5), (34, -112, 8), (36, -72, 10), (28, -52, 6), (24, -56, 5), (28, -84, 8), (20, -104, 6)], -8, 8, edge=3, both=True)
    b.lathe("steel", (0, 104, 0), [(-8, 22), (-4, 27), (5, 27), (9, 22)], 8, axis="y", bevel=1)
    # Transformer above the hand: a hunched shell, open at one side.
    window = b.cutter(lambda: b.plate("rubber", [(-20, 134, 6), (14, 128, 6), (22, 178, 10), (-14, 190, 8)], -70, 70, edge=1))
    b.loft("gloss", [(110, 0, 0, 24, 24, 3), (126, 0, 0, 38, 36, 3.4), (164, 2, 0, 44, 40, 3.8), (200, 2, 0, 38, 36, 3.6), (216, 2, 0, 28, 28, 3)], 8, 4, axis="y", bevel=1.8, cuts=window + b.groove([(-50, 200), (-24, 196), (-8, 208), (50, 204)], 38) + b.groove([(-50, 200), (-24, 196), (-8, 208), (50, 204)], -38))
    b.box("rib", (0, 160, 0), (46, 66, 56), 2)
    b.box("ice", (6, 158, 28.5), (6, 32, 4), 1, (0, 0, -.12))
    # Coil: a lit core in ribs of steel, wound tighter towards the tip.
    b.lathe("rib", (2, 0, 0), [(212, 22), (478, 18)], 8, axis="y")
    b.lathe("ice", (2, 0, 0), [(226, 23), (300, 22.4)], 8, axis="y")
    b.lathe("ice", (2, 0, 0), [(362, 21), (424, 20)], 8, axis="y")
    # The mark of the class: two lit rings around the coil.
    for y in (334, 446):
        b.lathe("ice", (2, 0, 0), [(y - 9, 26), (y - 7, 34), (y + 7, 34), (y + 9, 26)], 9, axis="y")
    for i in range(13):
        y = 230 + i * 20.6 - i * i * .1
        lost = i in (7, 8)
        b.lathe("rib" if lost else "steel" if i % 4 else "frame", (2, y, 0), [(-6, 29 - i * .5), (-3.5, (30 if lost else 37) - i * .8), (3.5, (30 if lost else 37) - i * .8), (6, 29 - i * .5)], 9, axis="y", bevel=1)
    # Cage: two bent spars, uneven, and a hand guard that sweeps down over the knuckles.
    b.plate("shell", [(34, 196, 8), (54, 214, 20), (52, 330, 40), (42, 470, 20), (34, 494, 6), (30, 480, 6), (40, 330, 40), (42, 226, 16)], -11, 11, edge=4, both=True, cuts=b.slots(47, 236, 1, 1, (5, 46, 40), 0) + b.slots(45, 300, 1, 1, (5, 46, 40), 0) + b.slots(41, 366, 1, 1, (5, 46, 40), 0))
    b.plate("frame", [(-32, 196, 8), (-48, 212, 14), (-50, 330, 30), (-42, 398, 6), (-36, 390, 3), (-34, 402, 3), (-38, 330, 30), (-38, 226, 14)], -10, 10, edge=4, both=True)
    b.plate("steel", [(40, 208, 8), (62, 186, 24), (70, 120, 40), (56, 44, 20), (36, 26, 6), (32, 34, 5), (48, 54, 20), (58, 120, 36), (50, 176, 20), (32, 190, 6)], -9, 9, edge=3.5, both=True)
    b.plate("bone", [(56, 178, 8), (68, 150, 16), (70, 104, 12), (63, 74, 6), (60, 104, 10), (60, 146, 12)], -13, 13, edge=4, both=True)
    # Neck: a dark ceramic insulator, then the head.
    b.lathe("glass", (2, 0, 0), [(478, 22), (484, 31), (491, 22), (497, 30), (504, 22)], 9, axis="y")
    b.loft("gloss", [(500, 2, 0, 26, 26, 3), (512, 2, 0, 40, 36, 3.6), (536, 2, 0, 43, 39, 3.8), (552, 2, 0, 30, 30, 3)], 9, 3, axis="y", bevel=1.8, cuts=b.slots(-22, 524, 3, 24, (12, 6, 100), 0))
    # Three tines around the arc. The front one is broken off.
    for k, a in enumerate((.3, 2.45, 4.45)):
        top = (651, 638, 584)[k]
        c, s = cos(a), sin(a)
        rows = [(540, 27, 11, 8), (566, 36, 10, 7), (602, 31, 8, 6), (top, 15 if k < 2 else 34, 2 if k < 2 else 6, 2 if k < 2 else 5)]
        b.loft("steel" if k != 1 else "frame", [(y, 2 + r * c, r * s, w, d, 3) for y, r, w, d in rows], 5, 4, axis="y", bevel=1)
        b.lathe("rib", (2 + 32 * c, 0, 32 * s), [(544, 13), (548, 16), (558, 16), (562, 13)], 6, axis="y", bevel=1)
    b.torn((2 + 34 * cos(4.45), 582, 34 * sin(4.45)), (0, 1, -.3), 5)
    b.tube("ice", [(2, 546, 0), (6, 580, 3), (-1, 604, -2), (3, 628, 0)], lambda t: 9 - 6.5 * t, 5, 4)
    # Cables: one patched, one torn.
    hose = b.tube("rubber", [(-14, 122, 34), (-40, 176, 40), (-46, 262, 30), (-34, 344, 32), (-26, 430, 26), (-20, 506, 28)], 6.5, 5, 7, ribbed=6)
    b.tube("ember", [(16, 130, -36), (36, 178, -44), (30, 238, -44), (12, 284, -44)], 5, 4, 5)
    b.torn((12, 284, -44), (-.7, .6, -.3), 5)
    b.screws([(-30, 138), (32, 142), (-28, 190)], 38, 4.5)
    b.screws([(48, 218), (38, 470), (-44, 218)], 11, 3.6)
    b.screws([(-26, 536), (30, 536)], 37, 4)
    if plug:
        plug.greebles((-18, 134, 27), (36, 52), 5, 7, 1, 6, ("rib", "steel", "frame"))
        plug.wind(hose, 4, 1.4, ("rubber", "ember", "frame"))
