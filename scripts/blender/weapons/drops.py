"""What lies on the floor: money, ampoule, tape, black bar, gear case. Middle at the origin, y up, a few triangles each.

The lit parts are "seam": the game gives them the colour of the kind, on gear cases the colour of the tier."""
from bench import *


def scrip(b, plug):
    # Three stamped plates, fanned out and bent apart, held by a lit clip.
    for i, a in enumerate((.36, -.26, .7)):
        n = len(b.parts)
        b.box(("plate", "shell", "steel")[i], (0, i * 17 - 10, 0), (204, 11, 106), 2.5, (0, a, (i - 1) * .05), cuts=b.cutter(lambda: [b.box("rubber", (x, i * 17 - 10, z), (17, 60, 17), 0, (0, a, 0)) for x, z in ((82, 38), (-76, -46))]))
        del n
    b.box("seam", (0, 33, 0), (26, 8, 100), 1, (0, .7, .05))
    b.box("frame", (-58, 32, 48), (52, 9, 40), 2, (0, .7, .05))


def stim(b, plug):
    # A lit glass core between two caps, two bent guard bars, a needle guard broken at the tip.
    b.lathe("seam", (0, 0, 0), [(-46, 33), (40, 33)], 8)
    b.lathe("shell", (0, 0, 0), [(-94, 26), (-88, 44), (-52, 50), (-40, 40)], 8, bevel=2)
    b.lathe("ember", (0, 0, 0), [(34, 40), (44, 50), (62, 44), (74, 22)], 8, bevel=2)
    b.lathe("steel", (0, 0, 0), [(72, 14), (90, 12), (112, 3)], 6)
    for s in (1, -1):
        b.tube("steel", [(-60, 30, s * 36), (-4, 38, s * 40), (52, 28, s * 36)], 6, 4, 2)


def tape(b, plug):
    # An open reel: the upper flange is bitten off, the tape runs out over the edge.
    b.lathe("shell", (0, 0, 0), [(-34, 88), (-29, 102), (-20, 102), (-17, 88)], 14, axis="y", bevel=1.5)
    b.lathe("rubber", (0, 0, 0), [(-20, 80), (16, 80)], 14, axis="y")
    ring = [(100 * cos(.5 + i * .5), 100 * sin(.5 + i * .5)) for i in range(11)]
    n = len(b.parts)
    b.plate("steel", ring + [(30, -26)], 14, 24, edge=2, thin=True)
    for o in b.parts[n:]:
        for v in o.data.vertices:
            v.co = Vector((v.co.x, v.co.z, v.co.y))
    b.lathe("seam", (0, 0, 0), [(20, 52), (30, 50), (30, 38), (20, 36)], 12, axis="y")
    b.lathe("frame", (0, 0, 0), [(20, 34), (36, 30), (36, 12), (24, 10)], 6, axis="y", bevel=1.5)
    b.tube("rubber", [(76, 0, 20), (112, -6, 48), (128, -28, 84), (164, -30, 90)], 12, 4, 4, flat=.25)


def redaction(b, plug):
    # A heavy black bar, one end split off, a lit line where the words were.
    cut = b.slots(-120, 0, 5, 12, (4, 90, 200), 0, .3)
    b.loft("frame", [(-172, 0, 0, 22, 40, 5), (-160, 0, 0, 27, 47, 5), (62, 0, 0, 27, 47, 5), (78, -3, 0, 23, 41, 5)], 8, 3, bevel=2.5, cuts=cut)
    b.loft("frame", [(92, 4, 6, 22, 40, 5), (104, 6, 7, 27, 47, 5), (158, 9, 12, 27, 47, 5), (172, 9, 13, 20, 40, 5)], 8, 3, bevel=2.5)
    b.box("steel", (85, 2, 2), (26, 28, 60), 1)
    b.box("seam", (-44, 27, 0), (196, 7, 30), 1)
    b.box("seam", (132, 34, 9), (40, 7, 30), 1, (0, .05, .05))


def item(b, plug):
    # A battered field case: sloped lid that no longer closes, lit from inside, one lit strap over the top.
    b.loft("shell", [(-116, 0, 0, 150, 120, 14), (-100, 0, 0, 164, 132, 14), (4, 0, 0, 168, 136, 14), (14, 0, 0, 162, 130, 14)], 8, 3, axis="y", bevel=4,
           cuts=b.slots(-84, -52, 4, 22, (9, 66, 400), 0, .25))
    b.loft("seam", [(12, 0, 0, 156, 125, 14), (38, 0, 0, 156, 125, 14)], 8, 1, axis="y")
    n = len(b.parts)
    b.loft("plate", [(34, 0, 0, 162, 130, 14), (44, 0, 0, 168, 136, 14), (84, 0, 0, 166, 134, 14), (116, 0, 0, 124, 92, 14)], 8, 3, axis="y", bevel=4)
    # The strap lies a little beside the middle and follows the lid.
    b.plate("seam", [(-124, 116), (-164, 88), (-174, 40), (-160, 40), (-148, 82), (-114, 104), (114, 104), (148, 82), (160, 40), (174, 40), (164, 88), (124, 116), (112, 125), (-112, 125)], 16, 58, edge=2, thin=True)
    b.box("frame", (-20, 122, -46), (120, 22, 34), 4)
    for o in b.parts[n:]:
        for v in o.data.vertices:
            x, y = v.co.x + 150, v.co.y - 30
            v.co.x, v.co.y = x * cos(.07) - y * sin(.07) - 150, y * cos(.07) + x * sin(.07) + 30
    for x, z in ((-1, -1), (1, -1), (-1, 1)):
        b.box("steel", (x * 150, -72, z * 118), (48, 78, 44), 5)
    b.box("steel", (70, 14, 134), (46, 62, 18), 4)


MODELS = {f"drop_{f.__name__}": f for f in (scrip, stim, tape, redaction, item)}
