"""Rigged Floodlight: a stage lamp with four barn doors on a telescopic pole. One door hangs by one hinge, one is torn in half.

One hand, palm at the origin, long axis y, light upwards."""
from bench import *


def turned(objects, a):
    """Turns shapes that were built for the front (+z) around the long axis."""
    for o in objects:
        for v in o.data.vertices:
            x, z = v.co.x, v.co.z
            v.co.x, v.co.z = x * cos(a) + z * sin(a), z * cos(a) - x * sin(a)


def door(b, tilt, corners, paint):
    """Curved flap on the rim, hinged at the bottom. corners: (x, height). tilt: outwards, in radians."""
    n = len(b.parts)
    b.plate(paint, corners, -3.5, 3.5, edge=2, both=True, thin=True)
    b.plate("frame", [(-30, 16, 4), (30, 16, 4), (22, 60, 6), (-22, 60, 6)], 2, 9, edge=2)
    out = b.parts[n:]
    for o in out:
        for v in o.data.vertices:
            v.co.z -= (v.co.x / 62) ** 2 * 9
            y, z = v.co.y, v.co.z
            v.co.y, v.co.z = 962 + y * cos(tilt) - z * sin(tilt), 92 + z * cos(tilt) + y * sin(tilt)
    return out


def proptool(b, plug):
    # Pole: grip, telescopic tubes, clamps at uneven heights.
    cuts = [c for i in range(12) for c in b.cutter(lambda: b.box("rubber", (0, -76 + i * 14, 0), (80, 3.6, 80), 0, (0, 0, .28)))]
    b.loft("rubber", [(-96, 0, 0, 19, 19, 2.8), (-76, 0, 0, 24, 22, 2.8), (0, 2, 0, 20, 19, 2.6), (80, 0, 0, 23, 21, 2.8), (98, 0, 0, 18, 18, 2.6)], 8, 4, axis="y", cuts=cuts)
    b.loft("shell", [(-122, 0, 0, 14, 14, 3), (-112, 0, 0, 26, 25, 3.4), (-92, 0, 0, 24, 24, 3)], 8, 2, axis="y", bevel=1.4)
    b.lathe("frame", (0, 0, 0), [(96, 17), (330, 17), (334, 21), (560, 20)], 8, axis="y", cuts=b.slots(0, 150, 1, 1, (6, 60, 60), 0) + b.slots(0, 240, 1, 1, (6, 60, 60), 0))
    b.lathe("steel", (0, 0, 0), [(556, 14), (690, 14)], 6, axis="y")
    for y, r in ((108, 24), (326, 28), (556, 27)):
        b.lathe("shell" if y != 108 else "steel", (0, y, 0), [(-12, r - 4), (-8, r), (8, r), (12, r - 4)], 8, axis="y", bevel=1.2)
    b.plate("steel", [(22, 316, 4), (58, 306, 8), (66, 330, 10), (54, 340, 6), (24, 336, 4)], -7, 7, edge=2.5, both=True)
    # Second sleeve with a control box, a crooked repair around it.
    b.loft("rubber", [(396, 0, 0, 22, 22, 2.8), (412, 0, 0, 27, 26, 2.8), (510, 0, 0, 26, 25, 2.8), (526, 0, 0, 21, 21, 2.8)], 8, 3, axis="y", cuts=[c for i in range(5) for c in b.cutter(lambda: b.box("rubber", (0, 424 + i * 18, 0), (80, 4, 80), 0, (0, 0, -.2)))])
    b.loft("gloss", [(196, 26, 0, 14, 19, 3.6), (208, 30, 0, 21, 25, 4), (282, 30, 0, 21, 25, 4), (296, 25, 0, 12, 18, 3.6)], 8, 3, axis="y", bevel=1.6, cuts=b.cutter(lambda: b.box("rubber", (54, 246, 0), (18, 56, 34), 2)))
    b.box("rib", (36, 246, 0), (20, 60, 38), 1)
    b.box("pale", (46.5, 262, 0), (4, 8, 22), 1)
    # Yoke: two uneven arms that carry the lamp by its axles.
    b.loft("frame", [(660, 0, 0, 20, 20, 3), (690, 0, 0, 30, 26, 3.4), (716, 0, 0, 24, 22, 3)], 8, 2, axis="y", bevel=1.6)
    b.plate("shell", [(-14, 684, 6), (24, 686, 10), (96, 716, 30), (126, 780, 24), (124, 862, 10), (100, 866, 8), (102, 792, 20), (78, 744, 26), (14, 712, 8)], -15, 15, edge=5, both=True, cuts=b.slots(113, 800, 1, 1, (7, 44, 60), 0))
    b.plate("shell", [(14, 684, 6), (-26, 684, 10), (-104, 712, 26), (-124, 786, 20), (-122, 860, 10), (-100, 862, 8), (-102, 792, 18), (-88, 738, 22), (-14, 712, 8)], -15, 15, edge=5, both=True)
    for s in (1, -1):
        b.lathe("steel", (0, 846, 0), [(s * 92, 21), (s * 124, 21), (s * 130, 27), (s * 146, 27), (s * 152, 20)], 8, axis="x", bevel=1.4)
    # Lamp: a deep drum. The back is a stack of cooling plates, the rim is cast.
    b.lathe("frame", (0, 0, 0), [(738, 24), (756, 48), (800, 64)], 10, axis="y")
    for i in range(5):
        b.lathe("rib" if i != 2 else "steel", (0, 762 + i * 13, 0), [(-3.5, 40 + i * 4), (-2, 57 + i * 7), (2, 58 + i * 7), (3.5, 40 + i * 4)], 12, axis="y", bevel=.8)
    vents = [c for i in range(8) for c in b.cutter(lambda: b.box("rubber", (95 * cos(i * tau / 8 + .4), 890, 95 * sin(i * tau / 8 + .4)), (30, 26, 9), 2, (0, -(i * tau / 8 + .4), 0)))]
    b.lathe("gloss", (0, 0, 0), [(822, 66), (830, 82), (868, 91), (912, 92), (924, 88)], 14, axis="y", bevel=1.6, cuts=vents)
    b.lathe("steel", (0, 0, 0), [(908, 90), (914, 108), (946, 110), (960, 104), (962, 88), (934, 78)], 14, axis="y", bevel=1.4)
    # The mark of the class: a lit ring behind the rim, seen from every side.
    b.lathe("pale", (0, 0, 0), [(888, 92), (890, 101), (906, 101), (908, 92)], 14, axis="y")
    b.lathe("frame", (0, 0, 0), [(934, 88), (936, 40)], 12, axis="y")
    b.lathe("pale", (0, 0, 0), [(949, 41), (957, 34), (959, 4)], 10, axis="y")
    b.lathe("glass", (0, 0, 0), [(936, 84), (946, 74), (953, 42)], 12, axis="y")
    b.lathe("pale", (0, 0, 0), [(940, 87), (946, 83), (944, 79)], 12, axis="y")
    if b.hi:
        for r in (72, 56, 40, 24):
            b.lathe("glass", (0, 950 + (72 - r) * .17, 0), [(-1, r + 2), (2.6, r + 1), (2.6, r - 1), (-1, r - 2)], 14, axis="y")
        for i in range(14):
            a = tau * i / 14
            b.box("frame", (100 * cos(a), 937, 100 * sin(a)), (12, 16, 7), 1.4, (0, -a, 0))
    # A guard of bent wire over the lens, one wire gone.
    for z in (-34, 30):
        b.tube("frame", [(-92, 958, z), (-50, 976, z), (40, 978, z), (92, 958, z)], 4, 4, 4)
    # Barn doors.
    turned(door(b, .34, [(-58, 8, 6), (58, 8, 6), (46, 124, 14), (-46, 130, 14)], "bone"), 0)
    turned(door(b, .52, [(-56, 8, 6), (56, 8, 6), (50, 58, 4), (30, 74, 2), (18, 60, 2), (-6, 88, 2), (-22, 76, 2), (-46, 96, 6)], "plate"), pi)
    turned(door(b, .2, [(-54, 8, 6), (54, 8, 6), (44, 118, 14), (-44, 112, 14)], "bone"), pi / 2)
    hung = door(b, .95, [(-52, 8, 6), (52, 8, 6), (42, 96, 12), (-42, 100, 12)], "plate")
    for o in hung:
        for v in o.data.vertices:
            x, y = v.co.x, v.co.y - 966
            v.co.x, v.co.y = x * cos(.3) - y * sin(.3), 958 + y * cos(.3) + x * sin(.3)
            v.co.z = min(v.co.z, 150)
    turned(hung, -pi / 2)
    # Cables: the feed down the pole, a torn one at the axle.
    feed = b.tube("rubber", [(58, 800, -46), (98, 760, -66), (84, 690, -46), (40, 620, -26), (26, 540, -22), (30, 420, -14), (30, 292, -8)], 8.5, 5, 9, ribbed=7)
    b.tube("ember", [(-60, 806, 40), (-96, 762, 58), (-90, 700, 48), (-66, 652, 34)], 6, 4, 5)
    b.torn((-66, 652, 34), (.5, -1, 0), 6)
    b.screws([(0, 688), (-108, 760), (110, 770), (112, 850), (-112, 850)], 15, 4.5)
    if plug:
        plug.wind(feed, 5, 1.5, ("rubber", "ember", "frame"))
