"""Unit K-04: gloss-white bubble helmet, black mirror visor with a cyan ring, matte-black pressure suit under a flight
vest and webbing, one crimson arm shell, split coat-tails with crimson lining, white boot shafts, dark boots.
Clothes are sewn, zipped and strapped (owner, 30 December 2026: never like armour of the Middle Ages): no chest muscles,
no domes on the shoulders, no plates on thighs or shins (one on each knee), no metal belt, no torn hem. Built from hero_kit.py.
"""
import numpy as np

from hero_kit import RAD, ball, body, dome, lathe, loft, outward, shell, smooth, spline, tube
from hero_marks import band, bolt, border, folds, inlay, patch, port, quilt, ribs, seam, sewn, slots, stencil, weave
from hero_rig import JOINTS, chain, coat_line, coat_weights, in_place, on_arm, on_leg, rigid

PARTS = []


def add(part, sign=1, where=in_place, bone=None):
    """Puts a part drawn for the left side in its place. Its outside is found from its own middle."""
    draw = part.at
    part.at = lambda u, v: where(draw(u, v), sign)
    part.sign, part.weigh = sign, bone or (part.bone if callable(part.bone) else rigid(part.bone))
    u, v = np.meshgrid(np.linspace(0.02, 0.98, 25), np.linspace(0.02, 0.98, 25))
    p = part.at(u, v)
    part.flip = False
    n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
    part.flip = bool(np.sum(n * (p - p.reshape(-1, 3).mean(0))) < 0) if part.inside is None else part.inside
    PARTS.append(part)
    return part


def both(make, where=in_place):
    for s, k in ((1, "l"), (-1, "r")):
        for part in make(s, k):
            add(part, s, where)


# ---------------------------------------------------------------------------------------------------- helmet and neck
C = np.array([0, 1583, 12.0])
HELM = ball(C, (131, 134, 144))
EDGE = [[-45, 55], [0, 48], [45, 55], [90, 64], [135, 62], [180, 55], [225, 62]]  # runs on past both ends, so without a kink
visor_edge = lambda a: spline(EDGE, np.abs((np.asarray(a) + 180) % 360 - 180))[..., 0]


def helmet():
    H = "head"
    add(dome("visor", "glass", H, HELM, 0.5, lambda a: visor_edge(a) + 1.5, lift=-6, thick=0, size=140, steps=(30, 7), inner=True, marks=[]))
    ring = lambda off, lift, r, name, paint, steps, lod: add(_ring(name, paint, H, off, lift, r, steps, lod))
    ring(-0.6, -1.0, 6.5, "gasket", "rubber", (34, 7), 0)
    ring(-4.9, -3.4, 3.5, "signal", "ice", (34, 5), 0)
    add(dome("skull", "enamel", H, HELM, lambda a: visor_edge(a) + 1.5, 179.5, thick=9, rim=11, size=140, steps=(34, 11), marks=[
        border(9, 1.3, 1.0), seam([[-205, 96], [-150, 88], [-95, 104], [0, 104], [95, 104], [150, 88], [205, 96]], 1.6, 1.5),
        bolt([-118, 22], [118, 22], [-64, 26], [64, 26], r=3.4),
    ]))
    # A second plate from brow to nape, cut open along its middle. Not in play: from far away its gaps are dark stripes,
    # and the helmet has to read as one white bubble.
    crown = HELM
    def crest(part):
        part.lod = 1
        add(part)

    crest(shell("crest_l", "enamel", H, crown, [[54, -27, -3.2], [80, -21, -2.4], [118, -21, -2.6], [150, -36, -7]], lift=5.5, thick=7, steps=(5, 12), rim=6, marks=[border(6, 1.2, 0.9), bolt([0, 14], [0, 178], r=2.8)]))
    crest(shell("crest_r", "enamel", H, crown, [[54, 3.2, 27], [80, 2.4, 21], [118, 2.6, 21], [150, 7, 36]], lift=5.5, thick=7, steps=(5, 12), rim=6, marks=[border(6, 1.2, 0.9), bolt([0, 14], [0, 178], r=2.8), stencil("K-04", 1, 62, 15, "ink")]))
    crest(shell("crest_rail", "steel", H, crown, [[51, -4.6, 4.6], [70, -3.2, 3.2], [124, -3.0, 3.0], [136, -4, 4]], lift=2.5, thick=6, steps=(3, 10), rim=4, marks=[slots(0, 95, 9, 3.4, 13, pitch=2.6), patch(0, 14, 13, 22, "carapace", -1.4, 2)]))
    for s in (1, -1):
        ear = C + (s * 126, -6, -16)
        ax = (s, 0.02, 0.05)
        add(lathe("ear", "enamel", H, ear, ax, [(-16, 50), (6, 50), (12, 47), (13.5, 42), (9, 37)], (22, 0), marks=[bolt(*[(x * 300 / 8 - 150 + 18, 31) for x in range(8)], r=2.8)]), 1)
        add(lathe("ear_well", "ink", H, ear, ax, [(4, 38), (4, 30), (12, 29), (14, 26), (14, 20), (8, 18), (8, 13), (13, 11), (14.5, 6), (14.8, 0.4)], (18, 0), marks=[band(9, 19, "steel"), band(41, 60, "glass")]), 1)
        # Jaw: a lower plate that slides under the ear, with breathing slots.
        a = [[62, 112, 150], [76, 108, 160], [97, 118, 163], [112, 130, 158]]
        a = [[h, s * p, s * q] for h, p, q in a]
        add(shell("jaw", "enamel", H, crown, a if s > 0 else [[h, q, p] for h, p, q in a], lift=6, thick=8, steps=(6, 7), rim=7, marks=[border(7, 1.2, 0.9), slots(0, 56, 26, 3.2, 5, lean=s * 0.25), bolt([-18 * s, 20], r=3)]))
    add(shell("breather", "carapace", H, crown, [[59, 158, 202], [72, 154, 206], [92, 160, 200]], lift=11, thick=12, steps=(8, 6), rim=7, marks=[slots(0, 34, 46, 4, 5), bolt([-34, 12], [34, 12], r=2.8), border(5, 1.2, 0.8)]))
    add(shell("nape", "carapace", H, crown, [[128, 140, 220], [146, 128, 232], [160, 116, 244]], lift=5, thick=8, steps=(9, 5), rim=6, marks=[slots(0, 32, 52, 4, 4), border(6, 1.2, 0.8)]))
    # Whip aerials; one is snapped off.
    for s, tip in ((1, 1.0), (-1, 0.42)):
        a, b = C + (s * 74, 58, -98), C + (s * 118, 196, -338)
        p = [a, a + (b - a) * 0.3 * tip + (0, 5, 0), a + (b - a) * 0.7 * tip + (0, 8 * tip, 0), a + (b - a) * tip]
        add(tube("aerial", "ink", H, p, [[0, 4.2], [0.2, 2.6], [1, 1.7]], (5, 5)))
        add(lathe("aerial_foot", "steel", H, a, b - a, [(-12, 11), (6, 11), (10, 7), (22, 6), (24, 3)], (12, 0)))
    # Hoses from the back of the head into the pack.
    way = chain(["chest", "head", C], ["chest", "head"], 55)
    for i, (x, r, m) in enumerate(((-58, 9, "rubber"), (-32, 6.5, "bronze"), (30, 7, "rubber"), (56, 10, "rubber"))):
        add(tube("neck_hose", m if i != 1 else "crimson_dull", way, [C + (x * 0.7, -34, -116), C + (x * 1.2, -92, -150), C + (x * 1.45, -160, -166), (x * 1.0, 1372, -150)], r, (8, 9), marks=[ribs(6, 0.9)] if i != 1 else [], lod=0 if i in (0, 3) else 1))


def _ring(name, paint, bone, off, lift, r, steps, lod):
    from hero_kit import Part

    out = outward(HELM)

    def line(u):
        a = u * 360.0
        f = visor_edge(a) + off
        return HELM(a, f) + out(a, f) * lift

    def at(u, v):
        p = line(u)
        t = line(u + 1e-3) - line(u - 1e-3)
        t /= np.linalg.norm(t, axis=-1, keepdims=True)
        n = p - C
        n -= t * np.sum(n * t, -1, keepdims=True)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        s = np.cross(t, n)
        a = v * 2 * np.pi + np.pi
        return p + (np.cos(a) * r)[..., None] * n + (np.sin(a) * r)[..., None] * s

    return Part(name, paint, bone, at, steps, loop=True, lod=lod)


NECK = loft([(1418, 84, 78, 0, -4), (1450, 70, 68, 0, 0), (1500, 66, 66, 0, 4), (1530, 70, 70, 0, 6)])
TORSO = loft([(806, 44, 54, 0, 0), (850, 90, 76, 0, -2), (905, 140, 102, 0, -2), (960, 146, 108), (1015, 128, 96, 0, 2), (1070, 117, 90, 0, 3), (1130, 122, 95, 0, 4), (1200, 141, 108, 0, 5), (1290, 164, 121, 0, 6), (1360, 170, 114, 0, 1), (1410, 146, 98, 0, -3), (1448, 100, 82, 0, -4), (1470, 78, 74, 0, -3)], 0.9)
SPINE = chain(["hips", "spine", "chest", "head"], ["hips", "spine", "chest"], 70)


def torso():
    add(body("neck", "rubber", chain(["chest", "head", C], ["chest", "head"], 40), NECK, 1418, 1528, (16, 5), marks=[ribs(13, 4.0, sharp=0.6)]))
    add(body("suit", "suit", SPINE, TORSO, 985, 1468, (20, 9), marks=[ribs(16, 2.6, 36, 171, sharp=0.7), weave(2.6, 0.4)]))
    # Seat of the trousers: the same loose cloth as on the legs, closed off the middle like the vest.
    add(body("seat", "cloth", "hips", TORSO, 806, 1002, (18, 4), marks=[
        weave(3.0, 0.45), folds(30, 2.6, 0, 180, 0, 0.6), seam([[-40, 230], [-34, 120], [-12, 0]], 1.5, 1.3), seam([[-50, 230], [-44, 120], [-20, 0]], 1.0, 0.7, "steel_dark"),
        *[seam([[x * 62, 215], [x * 116, 128]], 1.8, 1.6) for x in (-1, 1)], sewn(66, 120, 58, 54, "suit_quilt", 0.25)]))
    # Collar: a high split ring that swallows the jaw of the helmet at the back.
    ring = loft([(1405, 128, 104, 0, -6), (1440, 112, 100, 0, -10), (1475, 108, 102, 0, -14), (1510, 112, 108, 0, -18)])
    add(shell("collar", "vest", "chest", ring, [[1408, 20, 340], [1442, 26, 334], [1474, 44, 316]], lift=6, thick=9, steps=(18, 5), rim=7, marks=[weave(3.0, 0.3), border(7, 1.0, 0.8), ribs(17, 1.6, 8, 66, sharp=0.4), patch(-150, 34, 20, 40, "leather", 1.6, 2)]))
    # Flight vest: two cloth fronts that meet off the middle, under a zip. Flat, quilted across, no chest shape.
    way = chain(["spine", "chest", "head"], ["spine", "chest"], 60)
    add(shell("vest_l", "vest", way, TORSO, [[1096, -16, 108], [1200, -16, 112], [1320, -16, 104], [1392, -18, 78], [1424, -20, 58]], lift=13, thick=11, steps=(13, 12), rim=7, marks=[
        weave(3.0, 0.45), border(7, 1.0, 0.7), border(11, 0.9, 0.5, "enamel"), stencil("K-04", 58, 26, 11, "enamel"), seam([[-46, 0], [-46, 330]], 1.4, 1.0), ribs(27, 1.5, 6, 120, sharp=0.35), seam([[-200, 142], [200, 142]], 1.4, 1.2), slots(92, 40, 5, 26, 1, paint="steel")]))
    add(shell("vest_r", "vest", way, TORSO, [[1096, -108, -12], [1200, -112, -12], [1320, -104, -12], [1392, -78, -13], [1424, -58, -13]], lift=11, thick=9, steps=(11, 12), rim=7, marks=[
        weave(3.0, 0.45), border(7, 1.0, 0.7), border(11, 0.9, 0.5, "enamel"), stencil("04", -52, 250, 40, "enamel"), ribs(27, 1.5, 6, 120, sharp=0.35), seam([[-200, 142], [200, 142]], 1.4, 1.2)]))
    add(shell("zip", "rubber", way, TORSO, [[1098, -18, -11], [1250, -17.5, -11.5], [1420, -20, -13]], lift=16, thick=7, steps=(3, 9), rim=4, marks=[slots(0, 160, 6, 1.7, 88, pitch=2.05, paint="steel", depth=-0.7), patch(0, 286, 10, 24, "steel", 2.4, 3)]))
    # Chest console: a flat box of instruments on the left, its cable goes into the vest.
    add(shell("console", "carapace2", "chest", TORSO, [[1252, 8, 46], [1266, 7, 47], [1338, 7, 47], [1350, 8, 46]], lift=36, thick=26, steps=(7, 6), rim=6, marks=[
        patch(-18, 62, 42, 46, "glass", -1.8, 3), port(28, 70, 11, glow=False), slots(28, 34, 22, 3, 4, paint="gap"), bolt([-46, 12], [46, 12], [-46, 88], [46, 88], r=2.2), patch(-18, 26, 40, 9, "enamel", 0.8, 1.5), slots(-18, 26, 30, 1.6, 2, paint="ink", depth=0.2)]))
    add(tube("console_cable", "rubber", "chest", [(70, 1262, 132), (76, 1226, 136), (102, 1204, 112), (136, 1222, 66)], 5.5, (7, 9), marks=[ribs(5, 0.7)]))
    # Webbing: two straps over the shoulders, one across, flat clips. They lie on the vest.
    for s in (1, -1):
        add(shell("strap", "leather", way, TORSO, [[1100, s * 60 - 6, s * 60 + 6], [1220, s * 50 - 5.5, s * 50 + 5.5], [1340, s * 47 - 6, s * 47 + 6], [1424, s * 42 - 9, s * 42 + 9]], lift=18, thick=6, steps=(3, 12), rim=3, marks=[
            border(4, 0.8, 0.5, None), weave(2.6, 0.35), patch(0, 128, 34, 30, "steel_dark", 3.0, 3), slots(0, 128, 22, 3, 2), band(196, 199, "enamel"), band(202, 204, "enamel")]))
    add(shell("strap_across", "leather", way, TORSO, [[1186, -100, 106], [1198, -100, 106], [1210, -100, 106]], lift=20, thick=6, steps=(20, 2), rim=3, marks=[weave(2.6, 0.35), patch(-62, 12, 46, 30, "steel_dark", 3.0, 3), slots(-62, 12, 5, 16, 1), patch(-14, 12, 12, 22, "crimson_dull", 0.8, 1.5)]))
    both(lambda s, k: [
        shell("flank", "suit_quilt", way, TORSO, [[1090, 108, 160], [1240, 108, 156], [1380, 112, 148]], lift=6, thick=6, steps=(5, 9), rim=7, marks=[ribs(18, 2.4, sharp=0.5)]),
        shell("pouch", "cloth", "hips", TORSO, [[928, 50, 82], [960, 46, 86], [1000, 47, 84], [1010, 49, 82]], lift=36 if s > 0 else 30, thick=28, steps=(6, 6), rim=9, marks=[weave(), border(5, 1.0, 0.7), patch(0, 62, 70, 30, "cloth", 2.2, 3), patch(0, 50, 16, 20, "leather", 1.6, 2), slots(0, 44, 12, 2, 2, paint="steel", depth=-0.6)]),
        *[tube("side_hose", m, chain(["spine", "chest", "head"], ["spine", "chest"], 60), [(88, 1044, 56), (118 + i * 6, 1088, 56), (146 + i * 8, 1160 + i * 8, 10), (150 + i * 5, 1222 + i * 12, -58), (108, 1262 + i * 16, -112)], r, (7, 11), lod=i % 2, marks=[ribs(5, 0.7)] if i == 0 else [])
          for i, (m, r) in enumerate((("rubber", 8), ("ink", 5)))],
    ])
    # Narrow webbing belt with one flat clip, off the middle like the zip.
    belt = loft([(980, 141, 105, 0, 1), (1036, 127, 98, 0, 3)], 0.9)
    add(body("belt", "leather", "hips", belt_at(belt), 0, 1, (26, 4), marks=[weave(3.0, 0.5), band(8, 9.5, "gap", -0.5), band(31, 32.5, "gap", -0.5)]))
    add(shell("clip", "steel_dark", "hips", belt, [[991, -24, 6], [1008, -25, 7], [1025, -24, 6]], lift=14, thick=8, steps=(6, 4), rim=4, marks=[seam([[4, 0], [4, 40]], 1.6, 1.4), slots(-16, 17, 4, 18, 1), patch(18, 17, 16, 14, "crimson_dull", 0.8, 2)]))


def belt_at(c):

    out = outward(c)
    rows = [[0, 988, 1], [0.12, 989, 7], [0.5, 1008, 8], [0.88, 1027, 7], [1, 1028, 1]]

    def at(a, v):
        y, lift = np.moveaxis(spline(rows, v), -1, 0)
        return c(a, y) + out(a, y) * lift[..., None]

    return at


def back():
    way = chain(["spine", "chest", "head"], ["spine", "chest"], 60)
    add(shell("vest_back", "vest", way, TORSO, [[1096, 112, 248], [1250, 110, 250], [1360, 104, 256], [1424, 120, 240]], lift=11, thick=9, steps=(14, 9), rim=7, marks=[weave(3.0, 0.3), border(7, 1.0, 0.7), ribs(27, 1.5, 6, 120, sharp=0.35)]))
    # Life support: two flasks and a case under one white spine.
    case = loft([(1205, 6, 4, 0, -150), (1212, 62, 36, 0, -150), (1230, 74, 44, 0, -152), (1372, 78, 48, 0, -152), (1396, 64, 38, 0, -148)], 0.42)
    add(body("pack", "carapace2", "chest", case, 1205, 1396, (16, 6), marks=[seam([[-400, 48], [400, 48]], 1.8, 1.8), seam([[-400, 142], [400, 142]], 1.8, 1.8), *[slots(x, 96, 34, 4, 7) for x in (-44, 44)]]))
    add(lathe("pack_lid", "carapace", "chest", (0, 1392, -148), (0, 1, 0), [(0, 50), (7, 46), (9, 20), (9, 0.5)], (12, 0)))
    for s in (1, -1):
        add(lathe("flask", "steel" if s > 0 else "carapace", "chest", (s * 88, 1206, -140), (0, 1, -0.04), [(0, 0.5), (0.5, 12), (4, 18), (14, 25), (28, 27), (132, 27), (146, 24), (156, 13), (160, 11), (174, 11), (176, 6)], (14, 0), marks=[band(44, 50, "gap", -1.2), band(118, 124, "gap", -1.2), band(70, 92, "crimson_dull" if s > 0 else "bronze")]))
        add(tube("flask_hose", "rubber", "chest", [(s * 88, 1378, -146), (s * 92, 1408, -140), (s * 60, 1424, -122), (s * 38, 1400, -132)], 6, (7, 7), lod=1, marks=[ribs(5, 0.7)]))
        # The shoulder strap goes under the collar in front and comes out again behind, down to the pack.
        add(shell("strap_back", "leather", way, TORSO, [[1102, 180 - s * 58 - 5, 180 - s * 58 + 5], [1240, 180 - s * 52 - 5.5, 180 - s * 52 + 5.5], [1385, 180 - s * 47 - 7, 180 - s * 47 + 7], [1428, 180 - s * 42 - 9, 180 - s * 42 + 9]], lift=17, thick=6, steps=(3, 9), rim=3, marks=[border(4, 0.8, 0.5, None), weave(2.6, 0.35)]))
    spine = loft([(1206, 60, 50, 0, -150), (1402, 60, 50, 0, -150)])
    add(shell("spine_cap", "enamel", "chest", spine, [[1236, 164, 196], [1300, 160, 200], [1372, 158, 202], [1392, 166, 194]], lift=9, thick=12, steps=(6, 8), rim=6, marks=[border(5, 1.1, 0.8), patch(0, 132, 7, 26, "ice", -0.8, 3), slots(0, 58, 14, 3, 7), bolt([0, 14], r=3)]))
    # Air line down the back, from the pack into the belt.
    add(tube("air_line", "rubber", SPINE, [(0, 1222, -150), (0, 1160, -128), (4, 1090, -112), (0, 1020, -118)], 15, (10, 12), marks=[ribs(8, 1.8)]))


# ------------------------------------------------------------------------------------------------------------ shoulders
CAP = loft([(-230, 45, 49), (-130, 52, 57), (-60, 57, 62), (-5, 57, 62), (20, 48, 53), (38, 33, 38), (48, 14, 17)])


def shoulders():
    def make(s, k):
        up = f"upperarm{k}"
        ball_ = lathe("shoulder_joint", "ink", up, JOINTS[up] * (s, 1, 1), (0, 0, 1), [(-50, 1), (-44, 26), (-28, 44), (0, 53), (28, 44), (44, 26), (50, 1)], (14, 0))
        # Padded bellows where the sleeve is set in.
        ring = tube("armhole", "cloth", "chest", [(150, 1296, 22), (166, 1330, 62), (164, 1396, 58), (150, 1440, 4), (160, 1398, -58), (164, 1330, -60), (150, 1296, -22)], 13, (8, 15), flat=0.8, marks=[weave(), ribs(16, 1.2)])
        return [ball_, ring]

    both(make)

    def shells(s, k):
        up = f"upperarm{k}"
        if s > 0:  # a smooth dark shell, the plain brother of the crimson one
            return [shell("shoulder_pad", "gloss", up, CAP, [[-176, 22, 158], [-120, 2, 178], [-20, -14, 194], [22, -14, 194], [44, 10, 170]], lift=12, thick=11, steps=(13, 10), rim=8, marks=[border(8, 1.3, 1.1), seam([[-140, 58], [140, 58]], 1.6, 1.5), stencil("K-04", 0, 30, 12, "enamel"), bolt([-70, 78], [70, 78], r=2.8)])]
        # The crimson shell: one lacquered piece round the upper arm, close to it, held by two bands.
        return [
            shell("arm_shell", "crimson", up, CAP, [[-206, 34, 146], [-168, 6, 174], [-80, -14, 194], [0, -22, 202], [26, -18, 198], [45, 8, 172]], lift=15, thick=16, crown=5, steps=(17, 13), rim=11, marks=[
                border(9, 1.3, 1.1), seam([[-140, 62], [140, 62]], 1.6, 1.5), stencil("04", 6, 146, 46, "enamel", mirror=True), patch(-4, 86, 26, 14, "enamel", 0.4, 1.5), slots(-4, 86, 18, 1.5, 3, paint="ink", depth=0.1), bolt([-86, 90], [86, 90], [-70, 196], [70, 196], r=3.2)]),
            body("arm_band", "leather", up, strap_round(SLEEVE, -150, 20, 6), 0, 1, (14, 3), marks=[weave(2.6, 0.35)]),
        ]

    both(shells, on_arm)


# ----------------------------------------------------------------------------------------------------------- arms, hands
SLEEVE = loft([(-548, 27, 31), (-520, 30, 34), (-430, 37, 39), (-350, 45, 47), (-300, 45, 47, 0, 0), (-272, 43, 46), (-220, 45, 49), (-130, 51, 56), (-60, 55, 60), (10, 50, 54)])


def wrap(y):
    """A strap round the forearm, 48 mm wide, thicker at its lower end."""
    rows = [[0, y - 24, 1], [0.1, y - 23, 8], [0.5, y, 7], [0.92, y + 23, 4], [1, y + 24, 0]]

    def at(u, v):
        h, lift = np.moveaxis(spline(rows, v), -1, 0)
        q = SLEEVE(u, h)
        return q * np.stack([1 + lift / 42, np.ones_like(h), 1 + lift / 44], -1)

    return at


def arms():
    def make(s, k):
        up, low, hand = f"upperarm{k}", f"lowerarm{k}", f"hand{k}"
        way = chain([f"upperarm{k}", f"lowerarm{k}", f"wrist{k}", f"hand{k}"], [up, low, low], 46)
        out = [
            body("sleeve", "suit", way, SLEEVE, -540, 8, (14, 15), marks=[ribs(24, 3.2, 150, 330, sharp=0.55), weave(), seam([[0, 20], [0, 540]], 1.4, 1.1)]),
            shell("elbow", "rubber", way, SLEEVE, [[-326, 146, 214], [-284, 138, 222], [-240, 146, 214]], lift=8, thick=8, crown=2, steps=(7, 5), rim=8, marks=[ribs(9, 1.6, sharp=0.6), border(6, 1.0, 0.8)]),
            # Forearm wrapped in three straps of coated cloth, each over the next.
            *[body("wrap", "cloth" if i % 2 else "leather", low, wrap(y), 0, 1, (14, 3), marks=[weave(3.0, 0.3), band(2, 3.2, "gap", -0.5), patch(-46 + 40 * i, 24, 26, 26, "leather", 1.4, 2)]) for i, y in enumerate((-352, -396, -440))],
            shell("wrist_screen", "gloss", low, SLEEVE, [[-474, 58, 122], [-462, 54, 126], [-388, 54, 126], [-376, 58, 122]], lift=25, thick=16, steps=(6, 6), rim=5, marks=[patch(0, 52, 38, 58, "glass", -1.8, 3), slots(0, 90, 30, 2.2, 2), bolt([-28, 10], [28, 10], r=2)]) if s < 0 else
            shell("wrist_tag", "enamel", low, SLEEVE, [[-452, 62, 118], [-440, 58, 122], [-396, 58, 122], [-384, 62, 118]], lift=15, thick=8, steps=(6, 4), rim=4, marks=[stencil("K-04", 0, 34, 12, "ink", np.pi / 2), border(4, 0.9, 0.6)]),
            lathe("cuff", "steel", low, (0, -482, 0), (0, -1, 0), [(0, 36), (2, 43), (12, 44), (14, 41), (18, 41), (20, 45), (32, 45), (35, 41), (40, 36)], (18, 0), marks=[band(22, 26, "gap")]),
            tube("arm_hose", "rubber", way, [(20, -150, -50), (30, -210, -58), (28, -280, -60), (30, -350, -56), (26, -400, -48)], 6.5, (7, 9), marks=[ribs(5, 0.7)]),
            tube("arm_cable", "bronze", way, [(4, -160, -56), (8, -220, -64), (4, -286, -64), (10, -350, -58), (8, -392, -50)], 4, (5, 8), lod=1),
        ]
        # Fist around a bar that lies front to back, on the inner side of the palm. Heights count from the hand joint.
        y0 = -(JOINTS["handl"][0] - JOINTS["upperarml"][0])
        palm = loft([(y0 - 56, 17, 40, 2), (y0 - 30, 21, 43, 3), (y0, 22, 39, 2), (y0 + 26, 25, 31, 0), (y0 + 36, 23, 28, 0)], 0.75)
        out += [
            body("palm", "leather", hand, palm, y0 - 56, y0 + 34, (12, 5), marks=[ribs(9, 1.2, 60, 90)]),
            shell("hand_pad", "rubber", hand, palm, [[y0 - 54, 48, 132], [y0 - 28, 40, 140], [y0 + 14, 56, 124]], lift=7, thick=8, steps=(6, 4), rim=6, marks=[border(5, 1.1, 0.8), bolt([-16, 48], [16, 48], r=2.6)]),
            tube("thumb", "leather", hand, [(-8, y0 - 8, 34), (-26, y0 - 26, 46), (-46, y0 - 44, 42), (-60, y0 - 62, 30)], [[0, 13], [0.5, 12], [0.85, 10.5], [1, 5]], (7, 6), marks=[ribs(12, 1.0)]),
        ]
        for i in range(4):
            z = 31 - i * 20.5
            r = (10.5, 11, 10.5, 9.5)[i]
            out.append(tube("finger", "leather", hand, [(6, y0 - 44, z), (13, y0 - 68, z), (0, y0 - 89, z), (-28, y0 - 95, z * 0.97), (-50, y0 - 82, z * 0.95), (-46, y0 - 62, z * 0.94)], [[0, r], [0.8, r * 0.95], [0.94, r * 0.8], [1, r * 0.35]], (7, 9), marks=[ribs(17, 1.4)]))
            out.append(tube("knuckle", "rubber", hand, [(17, y0 - 50, z), (24, y0 - 66, z), (18, y0 - 84, z)], [[0, 4], [0.3, 9], [0.7, 9], [1, 4]], (6, 4), flat=0.65, side=(0, 0, 1), lod=0))
        return out

    both(make, on_arm)


# ----------------------------------------------------------------------------------------------------------- legs, boots
LEG = loft([(82, 39, 45, 0, 0), (120, 38, 44, 0, 0), (200, 43, 51, 0, -5), (330, 54, 63, 1, -14), (400, 55, 62, 0, -12), (452, 53, 57, 0, -3), (490, 55, 60), (560, 61, 67), (690, 73, 81, 0, 0), (800, 80, 91, -2, -2), (880, 74, 90, -6, -4), (930, 58, 78, -10, -4)])


def strap_round(way, y, high, lift, thick=4):
    """A flat strap round a limb."""
    rows = [[0, y - high / 2, lift - thick], [0.08, y - high / 2, lift], [0.92, y + high / 2, lift], [1, y + high / 2, lift - thick]]

    def at(u, v):
        h, off = np.moveaxis(spline(rows, v), -1, 0)
        q = way(u, h)
        return q + off[..., None] * np.stack([np.sin(u * RAD), 0 * h, np.cos(u * RAD)], -1)

    return at


def shaft(u, v):
    rows = [[0, 122, 0], [0.03, 121, 9], [0.5, 270, 11], [0.95, 421, 12], [0.985, 424, 8], [1, 420, 0]]
    h, lift = np.moveaxis(spline(rows, v), -1, 0)
    q = LEG(u, h)
    return q * np.stack([1 + lift / 50, np.ones_like(h), 1 + lift / 56], -1)


def trouser(pulls):
    """Loose cloth over the leg, gathered at the heights `pulls` where a strap lies."""
    rows = [[380, -3], [430, -3], [452, 10], [484, 7], [530, 7], [570, 11], [650, 10], [780, 10], [860, 11], [930, 6]]

    def at(a, y):
        slack = np.ones(np.shape(y))
        for p in pulls:
            slack = slack * (1 - 0.9 * np.exp(-(((y - p) / 22) ** 2)))
        t = a * RAD
        hang = 3.2 * np.sin(y / 15 + 1.4 * np.sin(t + 0.6)) * (0.6 - 0.4 * np.cos(t)) * smooth(424, 460, y) * (1 - smooth(820, 900, y))
        # The coat tail lies close behind the thigh: less cloth there.
        room = 1 - 0.75 * smooth(0.1, 0.8, -np.cos(t)) * smooth(520, 600, y)
        q = LEG(a, y)
        return q + ((spline(rows, y)[..., 0] + hang) * slack * room)[..., None] * np.stack([np.sin(t), 0 * t, np.cos(t)], -1)

    return at


def lay(way, places, lift):
    """Points [angle, height] on a carrier, lifted off it."""
    a, y = np.array(places, float).T
    return list(way(a, y) + outward(way)(a, y) * lift)


def legs():
    def make(s, k):
        up, low = f"upperleg{k}", f"lowerleg{k}"
        way = chain([f"upperleg{k}", f"lowerleg{k}", f"foot{k}"], [up, low], 60)
        pulls = (676, 812) if s > 0 else (636, 738)
        cloth = trouser((446, 540, *pulls))
        # Only one thigh carries a pocket, only the other one a hose: he packed the suit himself.
        side = [
            shell("pocket", "cloth", up, LEG, [[594, 40, 106], [612, 36, 110], [742, 34, 106], [760, 38, 102]], lift=25, thick=22, steps=(8, 7), rim=9, marks=[
                weave(), border(6, 1.0, 0.8), patch(0, 128, 90, 50, "cloth", 2.6, 3), patch(0, 104, 18, 28, "leather", 1.6, 2), seam([[0, 10], [0, 92]], 1.4, 1.1), stencil("04", -26, 52, 20, "enamel", 0.06)]),
            shell("drop_strap", "leather", up, cloth, [[742, 64, 76], [820, 64, 76], [912, 62, 74]], lift=8, thick=6, steps=(3, 6), rim=3, lod=1, marks=[weave(2.6, 0.35), patch(0, 96, 24, 20, "steel_dark", 2.2, 2)]),
        ] if s > 0 else [
            tube("leg_hose", "rubber", way, lay(cloth, [(72, 930), (58, 860), (42, 790), (44, 710), (62, 630), (78, 560), (86, 490), (88, 424)], 7), 8.5, (7, 13), marks=[ribs(6, 1.0), band(150, 166, "steel_dark", 0.8), band(404, 420, "steel_dark", 0.8)]),
        ]
        wear = [sewn(-34, 330, 74, 82, "suit_quilt", -0.12), sewn(30, 226, 44, 36, "leather", 0.2)] if s > 0 else [sewn(-22, 300, 64, 58, "leather", 0.16), sewn(26, 416, 66, 60, "suit_quilt", -0.1)]
        return [
            body("trousers", "cloth", way, cloth, 380, 926, (16, 14), rims=((), tuple((p + d - 380) / 546 for p, d in ((446, 9), (540, -9), (540, 9), *((q, e) for q in pulls for e in (-9, 9)), (426, 0)))), marks=[
                weave(3.0, 0.45), folds(21, 4.2, 40, 220, 180, 0.12), folds(34, 2.6, 190, 470, 150, 0.45),
                seam([[78, 60], [70, 260], [96, 540]], 1.5, 1.3), seam([[84, 60], [76, 260], [102, 540]], 1.0, 0.7, "steel_dark"), *wear]),
            *side,
            *[body("leg_strap", "leather", up, strap_round(cloth, y, w, 9, 8), 0, 1, (13, 2), lod=i, marks=[weave(2.6, 0.35), patch(-34, w / 2, 30, w * 0.8, "steel_dark", 1.8, 2), slots(-34, w / 2, 18, 2.4, 2)]) for i, (y, w) in enumerate(zip(pulls, (26, 18)))],
            # Hard plate on a rubber bed, cut like the console and not round like a kneecap; two straps hold it.
            shell("knee_bed", "rubber", low, LEG, [[432, -52, 52], [446, -58, 58], [534, -58, 58], [548, -50, 50]], lift=15, thick=13, steps=(5, 2), rim=6, lod=1, marks=[ribs(7, 1.2, sharp=0.6)]),
            shell("knee_plate", "gloss", low, LEG, [[438, -32, 32], [456, -47, 47], [520, -47, 47], [543, -30, 30]], lift=25, thick=20, crown=2, steps=(7, 5), rim=7, marks=[
                border(8, 1.4, 1.2), patch(0, 34, 46, 26, "rubber", -1.6, 3), slots(0, 34, 40, 2.4, 4, paint="ink"), seam([[-70, 60], [70, 60]], 1.6, 1.5), patch(-22 * s, 76, 22, 7, "crimson_dull", 0.3, 1), bolt([-38, 72], [38, 72], [-38, 26], [38, 26], r=2.8)]),
            *[body("knee_strap", "leather", bone, strap_round(cloth, y, 16, 8, 7), 0, 1, (10, 2), lod=1, marks=[weave(2.6, 0.35)]) for y, bone in ((446, low), (540, way))],
            # White boot shaft: one smooth tube all round with a side zip and two straps, as on a pressure boot.
            body("shaft", "enamel", low, shaft, 0, 1, (18, 8), rims=((), (0.955, 0.985)), marks=[
                seam([[-400, 268], [400, 268]], 1.5, 1.3), seam([[-400, 58], [400, 58]], 1.5, 1.3), seam([[64, 58], [64, 268]], 1.5, 1.3), seam([[-64, 58], [-64, 268]], 1.5, 1.3),
                stencil("04", 0, 226, 22, "ink", mirror=s < 0), slots(0, 40, 34, 3, 4), patch(0, 196, 40, 8, "crimson_dull", 0.3, 1)]),
            *[body("shaft_strap", "leather", low, strap_round(LEG, y, 20, lift), 0, 1, (16, 3), marks=[weave(2.6, 0.35), patch(38 * s, 12, 30, 16, "steel_dark", 1.6, 2)]) for y, lift in ((176, 19), (372, 23))],
            tube("shaft_zip", "steel_dark", low, [(-58, 410, -14), (-66, 330, -14), (-55, 220, -6), (-50, 140, 0)], 4.5, (5, 7), lod=1, marks=[ribs(3.2, 0.9)]),
            lathe("ankle_ring", "rubber", low, (0, 104, 0), (0, 1, 0.1), [(-14, 42), (-10, 48), (-2, 49), (2, 45), (6, 49), (14, 48), (18, 42)], (16, 0)),
        ]

    both(make, on_leg)
    both(boot)


def boot(s, k):
    foot = f"foot{k}"
    way = chain([f"foot{k}", f"toes{k}", JOINTS[f"toes{k}"] + [0, 0, 90]], [foot, f"toes{k}"], 26)
    x, z = 90, -55
    hoof = loft([(2, 47, 116, x, z + 58), (20, 51, 120, x, z + 59), (46, 50, 114, x, z + 56), (70, 46, 92, x, z + 38), (96, 42, 62, x, z + 12), (128, 41, 50, x, z + 2), (140, 39, 47, x, z + 2)], 0.86)
    sole = [[0, 0.0, -10], [0.03, 0.0, 3], [0.2, 3, 6], [0.75, 17, 6], [0.93, 21, 4], [1, 23, -3]]

    def tread(a, v):
        y, lift = np.moveaxis(spline(sole, v), -1, 0)
        p = hoof(a, np.full(np.shape(y), 16.0))
        c = np.array([x, 0, z + 59.0])
        q = p - c
        q[..., 1] = 0
        q *= (1 + lift / 80)[..., None]
        q[..., 1] = y
        return c * (1, 0, 1) + q

    return [
        body("boot", "leather", way, hoof, 14, 138, (20, 7), marks=[ribs(12, 1.6, 74, 120), weave(4, 0.12)]),
        body("sole", "rubber", way, tread, 0, 1, (20, 4), marks=[ribs(13, 1.6, across=True, sharp=0.5)]),
        body("sole_under", "rubber", way, lambda a, v: hoof(a, np.full(np.shape(v), 16.0)) * (1, 0, 1) * v[..., None] + np.array([x, 0, z + 59.0]) * (1 - v[..., None]) + (0, 0.4, 0), 0.02, 1.0, (20, 2), marks=[slots(0, 40, 60, 5, 5, paint=None)]),
        shell("toe_cap", "rubber", f"toes{k}", hoof, [[24, -58, 58], [44, -52, 52], [62, -34, 34]], lift=5, thick=7, steps=(9, 4), rim=6, marks=[border(6, 1.2, 0.9), bolt([-44, 16], [44, 16], r=3)]),
        shell("heel", "rubber", foot, hoof, [[24, 128, 232], [56, 126, 234], [100, 146, 214]], lift=5, thick=7, steps=(8, 4), rim=6, marks=[border(6, 1.2, 0.9), bolt([0, 24], r=3.4)]),
        tube("boot_strap", "leather", foot, [(x - 47, 92, z + 4), (x - 40, 84, z + 58), (x, 86, z + 84), (x + 40, 84, z + 58), (x + 47, 92, z + 4)], 9, (6, 9), flat=0.4, side=(0, 1, 0), lod=0, marks=[band(66, 84, "steel", 1.0)]),
    ]


# ---------------------------------------------------------------------------------------------------------------- coat
def dart(sign, u, v, off=0.0):
    """A coat tail around the ellipse of heroCoat.ts: two flat panels with one pressed pleat, a clean hem cut on the slant."""
    v = v * (1 - (0.1 * (1 - u) if sign > 0 else 0.17 * u))
    a = 0.2 + 1.18 * u
    pleat = -11 * np.exp(-(((u - 0.52) / 0.035) ** 2)) * smooth(0.12, 0.5, v)
    hang = 7 * v * np.sin(u * 6.3 + 0.6) + 2.5 * v * np.sin(u * 13 + 3 * v)
    r = off + pleat + hang
    close = 1 - smooth(0, 0.3, v)  # at the waist it lies against the belt, below it follows the ellipse
    x = sign * (178 - 27 * close + 60 * v + r) * np.sin(a)
    y = 1045 - 640 * v + 91 * v * v * u * u
    return np.stack([x, y, -(142 - 27 * close + 75 * v + r) * np.cos(a) - 50 * v * v], -1)


def coat():
    from hero_kit import Part

    for s, k in ((1, "l"), (-1, "r")):
        hem = [[0, -11], [0.012, -3], [0.03, 0], [0.97, 0], [0.988, -3], [1, -11]]
        outer = lambda u, v, s=s: dart(s, np.clip(u, 0, 1), np.clip(v, 0, 1), spline(hem, u)[..., 0] + np.where(v > 0.5, spline(hem, v)[..., 0], 0))
        lining = lambda u, v, s=s: dart(s, np.clip(u, 0, 1), np.clip(v, 0, 1), -10.5)
        rows = ((0.012, 0.03, 0.97, 0.988), (0.97, 0.988))
        edge = lambda u, v, a, b: np.minimum(np.minimum(u, 1 - u) * 220, (1 - v) * 640)
        w = coat_weights(s)
        p = Part(f"coat_{k}", "cloth", w, outer, (15, 17), rims=rows, edge=edge, marks=[
            weave(3.2, 0.5), border(16, 1.1, 0.8), border(20, 1.1, 0.8, "steel"), seam([[-150, 210], [150, 210]], 1.4, 1.1),
            patch(s * 48, 150, 92, 84, "cloth", 1.8, 3), patch(s * 48, 124, 96, 28, "leather", 2.4, 3), *([stencil("K-04", s * -52, 430, 30, "steel_dark", np.pi, mirror=False)] if s > 0 else []), band(500, 508, "steel")])
        q = Part(f"lining_{k}", "lining", w, lining, (13, 14), edge=edge, marks=[quilt(34, 2.2)])
        for part, inside in ((p, False), (q, True)):
            part.inside = None
            u, v = np.array([0.5]), np.array([0.3])
            part.flip = False
            face = float((part.normal(u, v)[0] * (dart(s, u, v, 5)[0] - dart(s, u, v)[0])).sum()) > 0
            part.inside = face == inside
            add(part, 1)
            part.sign = s


    # Waistband of the coat: closes the gap to the tails.
    ring = loft([(1000, 150, 114), (1066, 136, 106)], 0.95)
    add(shell("yoke", "cloth", "hips", ring, [[1012, 80, 280], [1040, 78, 282], [1062, 82, 278]], lift=10, thick=20, rim=14, steps=(20, 5), marks=[weave(3.2, 0.35), border(7, 1.0, 0.7)]))


# ------------------------------------------------------------------------------------------------------- light strips
def strips():
    """A few thin lights along real edges, seen from above and behind: collar, crimson shell, left pad, pack, forearms and boot shafts. They are the only lit parts beside the visor ring."""
    ring = loft([(1405, 128, 104, 0, -6), (1440, 112, 100, 0, -10), (1475, 108, 102, 0, -14), (1510, 112, 108, 0, -18)])

    def strip(name, bone, points, r=6.0, steps=(5, 9), side=None):
        return tube(f"strip_{name}", "strip", bone, points, [[0, r * 0.5], [0.04, r], [0.96, r], [1, r * 0.5]], steps, flat=0.55 if side else 1, side=side)

    add(strip("collar", "chest", lay(ring, [(a, 1474) for a in (118, 140, 160, 180, 200, 220, 242)], 6), 5, (5, 14)))
    case = loft([(1205, 62, 36, 0, -150), (1230, 74, 44, 0, -152), (1372, 78, 48, 0, -152), (1396, 64, 38, 0, -148)], 0.42)
    for a in (138, 222):
        add(strip("pack", "chest", lay(case, [(a, y) for y in (1228, 1280, 1330, 1378)], 1), 6, (5, 5), (1 if a < 180 else -1, 0, -1)))

    def limbs(s, k):
        up, low = f"upperarm{k}", f"lowerarm{k}"
        if s < 0:
            edge = strip("shell", up, lay(CAP, [(158, -186), (180, -140), (194, -80), (200, -20), (190, 22), (150, 40), (90, 45), (30, 41)], 16), 6, (5, 18))
        else:
            edge = strip("pad", up, lay(CAP, [(162, -160), (180, -112), (193, -50), (193, 6), (178, 34)], 13), 6, (5, 12))
        return [edge, strip("forearm", low, lay(SLEEVE, [(118, y) for y in (-316, -360, -410, -458)], 10), 6, (5, 6), (0.88, 0, -0.47))]

    both(limbs, on_arm)
    both(lambda s, k: [strip("boot", f"lowerleg{k}", [shaft(np.array(112.0), np.array(v)) + (2, 0, -1) for v in (0.08, 0.3, 0.55, 0.78, 0.93)], 7, (5, 8), (0.93, 0, -0.37))], on_leg)


def build():
    helmet()
    torso()
    back()
    shoulders()
    arms()
    legs()
    coat()
    strips()
    seen = {}
    for p in PARTS:
        seen[p.name] = seen.get(p.name, 0) + 1
        p.id = f"{p.name}_{seen[p.name]}"
    return PARTS
