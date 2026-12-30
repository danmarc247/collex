"""The hollow cast of a larger person, worn by a smaller one. One surface all around the body of K-04, a hand's width off
it, of which only cut pieces are left. Millimetres in the rest pose of the hero: +x its left, +y up, +z ahead; the arms
point sideways at y 1415."""
from fields import *
from kit import *

SIDES = (("l", 1), ("r", -1))


def stretch(p, a, b, r):
    """Distance to a line from a to b with the radius r."""
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)[..., None]
    return np.linalg.norm(p - a - t * d, axis=-1) - r


def wearer(p):
    """The body inside, a little simpler than it is."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    side = np.maximum(np.abs(x) - 62, 0)
    torso = np.sqrt(side**2 + (y - np.clip(y, 1000, 1385)) ** 2 + z**2) - 104
    q = np.stack((np.abs(x), y, z), -1)
    d = smin(torso, stretch(q, (172, 1415, 0), (452, 1415, -10), 58), 70)
    d = smin(d, stretch(q, (452, 1415, -12), (706, 1415, -2), 44), 30)
    d = smin(d, stretch(q, (0, 1604, 2), (0, 1620, 2), 126), 60)
    legs = smin(stretch(q, (90, 905, 0), (90, 480, 14), 72), stretch(q, (90, 470, 12), (90, 110, -40), 52), 8)
    return smin(d, legs, 40)


def larger(p):
    """Trunk, shoulders and neck of the other one: upright, arms hanging."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    q = np.stack((np.abs(x), y, z + 72), -1)
    side = np.maximum(q[..., 0] - (72 + np.clip((y - 1040) * .11, 0, 44)), 0)
    up = np.abs(y - np.clip(y, 1000, 1370))
    d = (side**4 + up**4 + q[..., 2] ** 4) ** .25 - 182  # flat faces with hard shoulders: a housing, no cloth
    d = smin(d, stretch(q, (236, 1418, 0), (292, 1120, 0), 128), 34)
    d = smin(d, stretch(q, (0, 1480, 0), (0, 1680, 38), 160), 26)
    return d


def past(axis, limit, way=1, slip=0.0, rows=0.0, along=1, seed=0, lean=0.0):
    """What lies beyond `limit` goes (way 1: above it). slip: the edge jumps by so much from row to row, as a picture
    does whose lines have lost each other. lean: how far the edge runs aside along the other axis."""
    jumps = np.random.default_rng(seed).uniform(-1, 1, 64).astype(np.float32) * slip

    def go(p):
        edge = limit + lean * p[..., along]
        if slip:
            edge = edge + jumps[np.floor(p[..., along] / rows).astype(int) % 64]
        return (p[..., axis] - edge) * way
    return go


def around(at, axes, start, end):
    """Keeps what lies between two angles around a line. axes: which two of x, y, z the angle is counted in."""
    a, b = radians(start), radians(end)

    def go(p):
        u, v = p[..., axes[0]] - at[0], p[..., axes[1]] - at[1]
        return np.maximum(-(v * cos(a) - u * sin(a)), v * cos(b) - u * sin(b))
    return go


def slab(b, paint, off, box, cuts, faces, thick=15, inside="rib", lines=None, of=wearer, rim=(), wide=9.0):
    """A piece of the cast. off: how far its middle is from the body. cuts: distances, above 0 is gone. lines: axis, first,
    last and distance of the engraved height lines. The cut faces show a core of light; the inside is ribbed.
    rim: the cuts whose light also covers the outer edge, `wide` across, so that the outline reads on a dark floor."""
    lo, hi = box

    dead = np.random.default_rng(int(faces + off)).random(256) < .26

    def whole(low, high, grow=0.0, ribs=0.0, torn=False, edge=False):
        def fn(p):
            d = of(p) - off
            top = high - d * 0
            if lines and high > 5 and b.hi:
                axis, first, last, step = lines
                v = p[..., axis]
                near = np.abs((v - first + step / 2) % step - step / 2)
                top = top - np.where((v > first - 3) & (v < last + 3), 2.6 * np.clip(1.9 - near, 0, 1), 0)
            if ribs:
                low_ = low - ribs * np.abs(np.sin((p[..., 0] + p[..., 1] * .35) * .16)) ** .7
            else:
                low_ = low
            s = np.maximum(d - top, low_ - d)
            for c in cuts:
                s = smax(s, c(p) - grow, 1.5) if b.hi else np.maximum(s, c(p) - grow)
            if torn:  # stretches of the light are dead
                at = np.floor((p[..., 0] * .8 + p[..., 1] + p[..., 2] * .6) / 88).astype(int) % 256
                s = np.where(dead[at], 9.0, s)
            if edge:
                s = np.maximum(s, -np.maximum.reduce([c(p) for c in rim]) - wide)
            return s
        return fn
    h = thick / 2
    if not b.hi:
        return b.field(paint, whole(-h, h), lo, hi, faces=faces, rough=5.0)
    lo, hi = tight(whole(-h, h, 1), lo, hi)
    b.field(paint, whole(-.5, h), lo, hi, step=2.0)
    b.field(inside, whole(-h + 3, -2.5, -.6, 3.0), lo, hi, step=2.4)
    for low, high, edge in ((-h + 3.2, h - 3.6, False), (h - 4, h + .7, True))[: 2 if rim else 1]:
        try:
            b.field(b.light, whole(low, high, .9, torn=True, edge=edge), lo, hi, step=1.7)
        except ValueError:  # a small piece whose whole light is dead: it stays on
            b.field(b.light, whole(low, high, .9, edge=edge), lo, hi, step=1.7)


def tight(fn, lo, hi, step=9.0):
    """The box that a piece really fills, so that the fine grid holds little air."""
    g = np.stack(np.meshgrid(*[np.arange(l, h + step, step, dtype=np.float32) for l, h in zip(lo, hi)], indexing="ij"), -1)
    near = g[fn(g) < step]
    return near.min(0) - step, near.max(0) + step


def flip(s, box):
    (x0, y0, z0), (x1, y1, z1) = box
    return ((x0, y0, z0), (x1, y1, z1)) if s > 0 else ((-x1, y0, z0), (-x0, y1, z1))


def tall(p):
    return np.abs(p[..., 0])


@model("armour_larger", "armour", 6, "pale", "The hollow back of a larger person who is not there, worn like a coat that never touches.",
       ["No piece touches the body it is worn on", "All pieces belong to one body, and it is not the wearer's", "A band of the back has slipped aside and hangs there", "The cast breathes, but not when the wearer does"])
def cast_of_the_larger(b, plug=None):
    breath = .85
    whole = ((-440, 1000, -330), (440, 1860, 140))
    front = lambda p: p[..., 2] - np.where(p[..., 1] > 1440, 24 - (p[..., 1] - 1440) * .38, 24 - (1440 - p[..., 1]) * .22)
    hem = lambda p: np.maximum(1150 + p[..., 0] * -.26 - p[..., 1], 1290 - (420 - tall(p)) * 1.5 - p[..., 1])
    brim = lambda p: np.hypot(p[..., 0], p[..., 2] + 50) - 196
    gap = lambda s, w: past(0, 22 + s * w, -s, 15, 46, 1, 11, .0)
    # Trunk: one smooth back with its shoulders. It is split, and in one place the picture has lost its line.
    with b.slot("chest"), b.on("chest"):
        with b.moving((180, 1300, -170), (.7, 0, -1), "drift", breath, 8, 0):
            slab(b, "cast", 0, whole, [front, hem, gap(1, 16), past(1, 1508, 1, lean=0)], 900, of=larger, rim=(front, hem), lines=(1, 1120, 1210, 15))
        with b.moving((-180, 1400, -170), (-.7, .2, -1), "drift", breath, 8, 0):
            slab(b, "cast", 0, whole, [front, gap(-1, 16), past(1, 1508, 1), past(1, 1318, -1)], 640, of=larger, rim=(front,))
        with b.moving((-240, 1265, -170), (-1, 0, -.3), "drift", breath * 1.6, 14, 1.2):
            with b.placed((-62, 0, -14)):
                slab(b, "polish", 0, whole, [front, gap(-1, 16), past(1, 1304, 1), past(1, 1222, -1)], 300, of=larger, rim=(front, past(1, 1304, 1)))
        with b.moving((-180, 1150, -170), (-.7, -.2, -1), "drift", breath, 8, 0):
            slab(b, "cast", 0, whole, [front, hem, gap(-1, 16), past(1, 1208, 1)], 240, of=larger, rim=(hem,), lines=(1, 1120, 1190, 15))
    # Head: the other one's neck and the back of the head up to where the picture ends. The visor looks out in front of it.
    with b.slot("head"), b.on("head"):
        with b.moving((0, 1620, -200), (0, .3, -1), "drift", breath, 7, .5):
            slab(b, "cast", 0, whole, [past(2, -34, 1, lean=.3, along=0), past(1, 1528, -1), brim, past(1, 1672, 1, 26, 44, 0, 5, .62)], 420, of=larger, lines=(1, 1546, 1590, 15))
    for name, s in SIDES:
        with b.slot("gloves"), b.on("lowerarm" + name):
            with b.moving((s * 580, 1500, 0), (0, 1, 0), "drift", breath, 6, .4):
                cuts = [lambda p: 470 - p[..., 0] * s + (p[..., 1] - 1480) * .7, past(0, (640 if s > 0 else 600) * s, s, 13, 34, 2, 9, .5 * s), around((-6, 1415), (2, 1), 24, 160)]
                slab(b, "polish" if s > 0 else "cast", 66, flip(s, ((430, 1340, -160), (730, 1580, 160))), cuts, 400, rim=cuts, wide=7, lines=(0, 490, 560, 14) if s > 0 else (0, -560, -490, 14))
        with b.slot("boots"), b.on("lowerleg" + name):
            with b.moving((s * 110, 290, 100), (s * .8, 0, 1), "drift", breath, 6, .6):
                slab(b, "cast" if s > 0 else "polish", 44, flip(s, ((-20, 90, -170), (260, 500, 190))),
                     [past(1, 190, -1, lean=-.35 * s, along=0), past(1, 360 if s > 0 else 330, 1, 15, 38, 0, 6 + s, .7 * s), past(1, 425, 1), around((90 * s, -12), (0, 2), *((12, 96) if s > 0 else (84, 168)))], 440, lines=(1, 160, 240, 15))
