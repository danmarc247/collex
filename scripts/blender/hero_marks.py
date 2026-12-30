"""What is cut into and painted on the parts of K-04, in millimetres on the part: seams, bolts, slots, ports, stencils.

A mark takes (part, u, v, a, b, edge) with a from the middle line, b from the start and `edge` the way to the rim, and
returns (height in millimetres, paint or None, cover 0 to 1).
"""
import numpy as np

from hero_kit import smooth


def _groove(d, width, depth):
    return -depth * (1 - smooth(width * 0.35, width, d))


def seam(points, width=1.6, depth=1.5, paint="gap"):
    """An open joint along a line of points [a, b]."""
    p = np.asarray(points, float)

    def mark(part, u, v, a, b, edge):
        d = np.full(a.shape, 1e9)
        for q, r in zip(p[:-1], p[1:]):
            w = r - q
            t = np.clip(((a - q[0]) * w[0] + (b - q[1]) * w[1]) / max(w @ w, 1e-9), 0, 1)
            d = np.minimum(d, np.hypot(a - q[0] - t * w[0], b - q[1] - t * w[1]))
        return _groove(d, width, depth), paint, 1 - smooth(width * 0.5, width * 0.9, d)

    return mark


def inlay(points, width=2.4, paint="bronze", height=0.7):
    """A raised metal line, with a shadow gap on both sides."""
    line = seam(points, width, -height, paint)
    gap = seam(points, width * 1.9, 0.8, None)

    def mark(part, u, v, a, b, edge):
        h, p, c = line(part, u, v, a, b, edge)
        return h + gap(part, u, v, a, b, edge)[0], p, c

    return mark


def border(inset=11, width=1.5, depth=1.3, paint="gap", height=None):
    """A line that follows the rim of the plate."""

    def mark(part, u, v, a, b, edge):
        d = np.abs(edge - inset)
        h = _groove(d, width, depth) if height is None else -_groove(d, width, height)
        return h, paint, 1 - smooth(width * 0.45, width * 0.9, d)

    return mark


def bolt(*places, r=3.6, paint="steel"):
    """Countersunk screws with a cross slot."""

    def mark(part, u, v, a, b, edge):
        h, c = np.zeros(a.shape), np.zeros(a.shape)
        for x, y in places:
            d = np.hypot(a - x, b - y)
            slot = np.minimum(np.abs(a - x + 0.5 * (b - y)), np.abs(b - y - 0.5 * (a - x)))
            h += _groove(np.abs(d - r * 1.25), r * 0.3, 0.9) + np.where(d < r, -0.8 * (1 - smooth(0.25, 0.7, slot)) * (d < r * 0.66), 0)
            c = np.maximum(c, 1 - smooth(r * 0.95, r * 1.1, d))
        return h, paint, c

    return mark


def slots(x, y, w, h, count, lean=0.0, paint="gap", depth=3.0, pitch=2.1):
    """Vents: `count` slots of w by h, one above the other."""

    def mark(part, u, v, a, b, edge):
        cover = np.zeros(a.shape)
        for i in range(count):
            q, r = a - x - lean * i * h * pitch, b - y - (i - (count - 1) / 2) * h * pitch
            d = np.maximum(np.abs(q) - w / 2 + h / 2, 0)
            cover = np.maximum(cover, 1 - smooth(h * 0.32, h * 0.52, np.hypot(d, r)))
        return -depth * cover, paint, cover

    return mark


def patch(x, y, w, h, paint, height=1.4, round_=4, lean=0.0, gap=True):
    """A second plate or a sunk field (negative height) with rounded corners."""

    def mark(part, u, v, a, b, edge):
        q, r = np.abs(a - x - lean * (b - y)) - w / 2 + round_, np.abs(b - y) - h / 2 + round_
        d = np.hypot(np.maximum(q, 0), np.maximum(r, 0)) + np.minimum(np.maximum(q, r), 0) - round_
        inside = 1 - smooth(-1.6, 0.0, d)
        return height * inside + (_groove(np.abs(d - 0.6), 1.3, 1.0) if gap else 0), paint, 1 - smooth(-0.6, 0.0, d)

    return mark


def port(x, y, r, lens="glass", rim="steel", glow=False):
    """A round socket: bolted rim, dark well, lens."""

    def mark(part, u, v, a, b, edge):
        d = np.hypot(a - x, b - y) / r
        t = np.arctan2(b - y, a - x)
        h = np.where(d < 1, 1.5, 0) * (1 - smooth(0.93, 1.0, d)) - 3.6 * (1 - smooth(0.6, 0.72, d)) + 3.2 * np.sqrt(np.clip(1 - (d / 0.5) ** 2, 0, 1)) * (d < 0.5)
        h += np.where((np.abs(d - 0.83) < 0.1) & (np.cos(8 * t) > 0.93), -0.9, 0)
        return h, (rim, "gap", "ice" if glow else lens), np.stack([1 - smooth(0.96, 1.02, d), 1 - smooth(0.66, 0.72, d), 1 - smooth(0.46, 0.5, d)], -1)

    return mark


def ribs(pitch, depth, low=None, high=None, across=False, sharp=1.0, paint=None):
    """Bellows and quilting, between two places along the part."""

    def mark(part, u, v, a, b, edge):
        x = a if across else b
        fade = 1.0
        if low is not None:
            fade = smooth(low, low + pitch, b) * (1 - smooth(high - pitch, high, b))
        w = np.abs(np.sin(np.pi * x / pitch))
        return depth * (w**sharp - 1) * fade, paint, np.clip(1 - w * 3, 0, 1) * fade if paint else np.zeros(a.shape)

    return mark


def weave(pitch=2.6, depth=0.25):
    """The threads of a heavy cloth."""

    def mark(part, u, v, a, b, edge):
        p, q = (a + b) / pitch, (a - b) / pitch
        return depth * np.where(np.floor(p) % 2 == np.floor(q) % 2, np.abs(np.sin(np.pi * p)), np.abs(np.sin(np.pi * q))), None, np.zeros(a.shape)

    return mark


def folds(pitch, depth, low, high, side=0.0, spread=0.0):
    """Creases of loose cloth round a limb, between two places along it. They run into each other and never lie level.
    `side` turns the middle of the creases (degrees, 0 = front); `spread` is how much is left on the far side."""

    def mark(part, u, v, a, b, edge):
        t = (u - 0.5) * 2 * np.pi
        near = spread + (1 - spread) * (0.5 + 0.5 * np.cos(t - side * np.pi / 180)) ** 1.5
        x = b / pitch + 0.55 * np.sin(t + b / 53) + 0.3 * np.sin(2 * t - b / 31 + 1)
        w = np.abs(np.sin(np.pi * x)) ** 0.75
        ends = smooth(low, low + pitch, b) * (1 - smooth(high - pitch, high, b))
        return depth * (w - 1) * near * ends, None, np.zeros(a.shape)

    return mark


def sewn(x, y, w, h, paint, lean=0.0, height=1.8, thread="steel_dark"):
    """A patch with a line of stitches 5 mm inside its rim."""
    field = patch(x, y, w, h, paint, height, 3, lean)

    def mark(part, u, v, a, b, edge):
        up, _, cover = field(part, u, v, a, b, edge)
        q, r = np.abs(a - x - lean * (b - y)) - w / 2 + 5, np.abs(b - y) - h / 2 + 5
        d = np.abs(np.maximum(q, r))
        run = np.where(q > r, b, a)
        dash = (1 - smooth(0.7, 1.3, d)) * (np.sin(run * 1.05) > -0.35)
        return up - 0.7 * (1 - smooth(1.0, 2.6, d)) + 0.6 * dash, (paint, thread), np.stack([cover, dash], -1)

    return mark


def quilt(size=34, depth=2.0):
    """Padded diamonds between stitched lines."""

    def mark(part, u, v, a, b, edge):
        d = np.minimum(*(np.abs((q / size + 0.5) % 1 - 0.5) * size for q in ((a + b * 0.7) * 0.82, (a - b * 0.7) * 0.82)))
        return -depth * np.exp(-d / 3.5), None, np.zeros(a.shape)

    return mark


GLYPH = {"K": "10001 10010 10100 11000 10100 10010 10001", "0": "01110 10001 10011 10101 11001 10001 01110", "4": "00010 00110 01010 10010 11111 00010 00010", "-": "00000 00000 00000 11111 00000 00000 00000", "|": "1 1 1 1 1 1 1", " ": "0 0 0 0 0 0 0"}


def stencil(text, x, y, size, paint="ink", turn=0, mirror=False):
    """Letters of a stencil, `size` millimetres high, upright when b runs upwards."""
    rows = [[] for _ in range(7)]
    for ch in text:
        for i, line in enumerate(GLYPH[ch].split()):
            rows[i] += [int(k) for k in line] + [0]
    grid = np.array(rows, float)

    def mark(part, u, v, a, b, edge):
        q, r = (a - x) * (-1 if mirror else 1), b - y
        if turn:
            c, s = np.cos(turn), np.sin(turn)
            q, r = c * q + s * r, -s * q + c * r
        cell = size / 7
        i, j = np.floor((size / 2 - r) / cell).astype(int), np.floor(q / cell + grid.shape[1] / 2).astype(int)
        ok = (i >= 0) & (i < 7) & (j >= 0) & (j < grid.shape[1])
        return np.zeros(a.shape), paint, np.where(ok, grid[np.clip(i, 0, 6), np.clip(j, 0, grid.shape[1] - 1)], 0.0)

    return mark


def band(low, high, paint, height=0.0):
    """A painted ring or stripe between two heights."""

    def mark(part, u, v, a, b, edge):
        c = smooth(low - 0.6, low + 0.2, b) * (1 - smooth(high - 0.2, high + 0.6, b))
        return height * c, paint, c

    return mark
