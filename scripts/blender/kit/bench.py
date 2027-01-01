"""Bench for the parts of foundry.kit: overlapping shells, ribs, hoses, cracked glass, chipped edges.

Millimetres in game axes: +y up, +z forward, pivot on the floor or at the socket. A model is a list of pieces;
each piece has one finish (paints.py). `with fine():` marks pieces that the detailed master has and the game does not.
"""
import random
from contextlib import contextmanager
from math import cos, floor, pi, sin, sqrt, tau

from mathutils import Euler, Matrix, Vector
from mathutils.geometry import tessellate_polygon

MODELS = {}
SUSPENDED = set()
_now = None
_place = [Matrix.Identity(4)]
_fine = [False]


class Piece:
    def __init__(self, finish, verts, faces, fine):
        self.finish, self.verts, self.faces, self.fine = finish, verts, faces, fine


def begin(name, *, suspended=False):
    global _now
    _now = MODELS[name] = []
    if suspended:
        SUSPENDED.add(name)


@contextmanager
def fine():
    _fine.append(True)
    yield
    _fine.pop()


@contextmanager
def at(x=0, y=0, z=0, rx=0, ry=0, rz=0, scale=1):
    s = scale if isinstance(scale, tuple) else (scale,) * 3
    m = Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), 'ZXY').to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))
    _place.append(_place[-1] @ m)
    yield
    _place.pop()


def part(finish, verts, faces):
    m = _place[-1]
    if m.determinant() < 0:
        faces = [tuple(reversed(f)) for f in faces]
    _now.append(Piece(finish, [m @ Vector(v) for v in verts], [tuple(f) for f in faces], _fine[-1]))


def chance(*seed):
    """The same draw for the same place, so a part looks the same after every export."""
    return random.Random(repr(tuple(round(s) if isinstance(s, (int, float)) else s for s in seed))).random()


# ---- volumes

def grid(finish, rows, closed=True, caps=(True, True)):
    """Skin over rows of points, bottom to top, each row counter-clockwise seen from its end."""
    n = len(rows[0])
    verts = [p for row in rows for p in row]
    faces = []
    for i in range(len(rows) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if closed and caps[0]:
        faces.append(tuple(reversed(range(n))))
    if closed and caps[1]:
        faces.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
    if closed and _inward(rows):
        faces = [f[::-1] for f in faces]
    part(finish, verts, faces)


def _inward(rows):
    """Whether the side faces of a closed skin look at its axis."""
    n, out = len(rows[0]), 0
    for low, high in zip(rows, rows[1:]):
        low, high = [Vector(p) for p in low], [Vector(p) for p in high]
        mid = (sum(low, Vector()) + sum(high, Vector())) / (2 * n)
        for j in range(n):
            a, b, c, d = low[j], low[(j + 1) % n], high[(j + 1) % n], high[j]
            out += (c - a).cross(d - b).dot((a + b + c + d) / 4 - mid)
    return out < 0


def lathe(finish, rings, n=16, axis='y', caps=(False, True), squash=1.0, turn=0.0):
    """rings: (height, radius)."""
    rows = []
    for h, r in rings:
        row = []
        for i in range(n):
            a = turn + tau * i / n
            u, v = r * cos(a), r * sin(a) * squash
            row.append({'y': (v, h, u), 'z': (u, v, h), 'x': (h, u, v)}[axis])
        rows.append(row)
    grid(finish, rows, caps=caps)


def tube(finish, path, r, n=6, caps=(True, True), flat=1.0):
    """r: a number, or a function of 0..1 along the path."""
    p = [Vector(q) for q in path]
    ref, rows = Vector((0, 0, 1)), []
    for i, q in enumerate(p):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        side = d.cross(ref)
        side = (side if side.length > .05 else d.orthogonal()).normalized()
        ref = side.cross(d).normalized()
        k = r(i / (len(p) - 1)) if callable(r) else r
        rows.append([q + k * (side * cos(tau * j / n) * flat + ref * -sin(tau * j / n)) for j in range(n)])
    grid(finish, rows, caps=caps)


def curve(p, n):
    """Smooth line through the given points, n steps between each two."""
    p = [Vector(q) for q in p]
    q = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(q) - 2):
        for k in range(n):
            t = k / n
            a, b, c, d = q[i - 1:i + 3]
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [*out, p[-1]]


def hose(path, r, n=6, steps=5, finish='rubber', rings=0, ring='rubber'):
    """A hose through the points. rings: number of collars that make it corrugated."""
    line = curve(path, steps)
    tube(finish, line, r, n)
    for i in range(rings):
        k = (i + 1) * (len(line) - 1) / (rings + 1)
        a, b = line[floor(k)], line[min(floor(k) + 1, len(line) - 1)]
        q, d = a.lerp(b, k % 1), (b - a).normalized()
        tube(ring, [q - d * r * .32, q + d * r * .32], r * 1.34, n)


def rounded(w, h, r, n=2):
    """Outline of a plate w by h with round corners, counter-clockwise."""
    out = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, pi / 2), (r - w / 2, r - h / 2, pi), (w / 2 - r, r - h / 2, 1.5 * pi)):
        out += [(cx + r * cos(a + pi / 2 * i / n), cy + r * sin(a + pi / 2 * i / n)) for i in range(n + 1)]
    return out


def inset(outline, d):
    """Moves every side of a counter-clockwise outline inwards."""
    n, out = len(outline), []
    for i in range(n):
        a, b, c = (Vector(outline[(i + k) % n]).to_2d() for k in (-1, 0, 1))
        u, v = (b - a).normalized(), (c - b).normalized()
        nu, nv = Vector((-u.y, u.x)), Vector((-v.y, v.x))
        m = nu + nv
        out.append(tuple(b + m * (d / max(.35, m.dot(nu)))))
    return out


def split(outline, most):
    """Extra corners on long sides, so that wear can come and go along them and a plate can bend."""
    out = []
    for i, a in enumerate(outline):
        b = outline[(i + 1) % len(outline)]
        k = max(1, round(sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / most))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    return out


def plate(finish, outline, depth, edge=8, wear=.5, metal='bare', bend=None, back=False, most=260, sunk=0):
    """A plate in x, y with its face towards +z at z = depth. The rim is ground: `wear` is the share of it that is
    chipped down to bare metal. bend(x, y) -> z lays the plate over a curve. sunk > 0 presses a field into the face."""
    outline = split(outline, most) if most else list(outline)
    n = len(outline)
    lift = bend or (lambda x, y: 0)
    rim, face = outline, inset(outline, edge)
    rows = [[(x, y, z + lift(x, y)) for x, y in o] for o, z in ((outline, 0), (rim, depth - edge), (face, depth))]
    side = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m = _place[-1]
    worn, sound = [], []
    for i in range(n):
        q = (n + i, n + (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i)
        w = m @ Vector(rows[2][i])
        (worn if chance(*w) < wear else sound).append(q)
    verts = [p for row in rows for p in row]
    if sunk:
        inner = inset(face, edge * 1.6)
        floor_ = inset(inner, edge * .6)
        verts += [(x, y, depth + lift(x, y)) for x, y in inner] + [(x, y, depth - sunk + lift(x, y)) for x, y in floor_]
        for a in (2, 3):
            sound += [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for i in range(n)]
        top, base = floor_, 4 * n
    else:
        top, base = face, 2 * n
    fill = [tuple(base + i for i in t) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in top]])]
    fill = [t if _ccw([verts[i] for i in t]) else t[::-1] for t in fill]
    faces = side + sound + fill
    if back:
        faces += [tuple(i - base for i in t[::-1]) if base == 2 * n else t for t in fill] if base == 2 * n else []
    part(finish, verts, faces)
    if worn:
        _only(metal, verts, worn)


def _ccw(p):
    (ax, ay, _), (bx, by, _), (cx, cy, _) = p
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0


def _only(finish, verts, faces):
    used = sorted({i for f in faces for i in f})
    at_ = {i: k for k, i in enumerate(used)}
    part(finish, [verts[i] for i in used], [tuple(at_[i] for i in f) for f in faces])


def box(finish, w, h, d, edge=6, wear=.4, metal='bare', round_=0):
    """Box centred on the origin, front side ground like a plate. The rear stays open."""
    o = rounded(w, h, round_) if round_ else [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]
    with at(z=-d / 2):
        plate(finish, o, d, edge, wear, metal)


def beam(finish, rows, wear=.5, metal='bare', caps=(True, True), chips=None):
    """Skin over closed outlines whose corners are sharp edges: some stretches of them are chipped to bare metal.
    chips: the corners that wear, all if left out."""
    n = len(rows[0])
    grid(finish, rows, caps=caps)
    verts, faces = [], []
    for i in range(len(rows) - 1):
        for j in range(n) if chips is None else chips:
            a, b = Vector(rows[i][j]), Vector(rows[i + 1][j])
            if chance(*(_place[-1] @ a.lerp(b, .5)), 'chip') > wear:
                continue
            u0, v0 = Vector(rows[i][j - 1]) - a, Vector(rows[i][(j + 1) % n]) - a
            out = -(u0.normalized() + v0.normalized())
            if out.length < .25:
                continue
            out = out.normalized() * 1.6
            k = 5 + 7 * chance(*(_place[-1] @ a), 'width')
            s, t = .1 + .25 * chance(*a, 1), .95 - .3 * chance(*b, 2)
            p, q = a.lerp(b, s), a.lerp(b, t)
            m = p.lerp(q, .5)
            c = len(verts)
            verts += [p + out, q + out, m + u0.normalized() * k + out, m + v0.normalized() * k + out]
            faces += [(c, c + 1, c + 2), (c + 1, c, c + 3)]
    if faces:
        part(metal, verts, faces)


# ---- fittings

def bolt(x, y, z, r=11, h=8, finish='bare', n=6):
    with at(x, y, z):
        lathe(finish, [(0, r), (h, r * .7)], n, 'z', turn=chance(x, y, z) * 2)


def louvres(w, h, count, depth=22, finish='ink', frame='ink', missing=()):
    """Slats that overlap like scales inside a sunken frame, centred, facing +z."""
    pitch = h / count
    part(frame, [(-w / 2, -h / 2, 1), (w / 2, -h / 2, 1), (w / 2, h / 2, 1), (-w / 2, h / 2, 1)], [(0, 1, 2, 3)])
    for i in range(count):
        if i in missing:
            continue
        y = -h / 2 + pitch * i
        a, b = w / 2, w / 2 - 3
        part(finish, [(-a, y, depth), (a, y, depth), (b, y + pitch * 1.1, 4), (-b, y + pitch * 1.1, 4), (-a, y - 1, 3), (a, y - 1, 3)],
             [(0, 1, 2, 3), (4, 5, 1, 0), (4, 0, 3), (1, 5, 2)])


def cracked(w, h, seed, gone=1, finish='glass', z=0, cells=7):
    """Broken pane: shards that run from one hit to the rim. `gone` of them are missing."""
    rnd = random.Random(seed)
    hit = Vector(((rnd.random() - .5) * w * .5, (rnd.random() - .5) * h * .4))
    rim = split([(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)], 2 * (w + h) / cells)
    lost = set(rnd.sample(range(len(rim)), gone))
    for i, a in enumerate(rim):
        if i in lost:
            continue
        b = rim[(i + 1) % len(rim)]
        t = [Vector(a), Vector(b), hit]
        c = sum(t, Vector((0, 0))) / 3
        tilt = (rnd.random() - .5) * 5
        part(finish, [(*(p + (c - p) * .035), z + tilt * (k - 1)) for k, p in enumerate(t)], [(0, 1, 2)])


def torn(path, r, finish='rubber', wires=3, steps=4, n=6):
    """A cut cable: the sheath ends, bare strands fan out."""
    line = curve(path, steps)
    tube(finish, line, r, n)
    a, d = line[-1], (line[-1] - line[-2]).normalized()
    for i in range(wires):
        e = Vector((chance(*a, i) - .5, chance(*a, i, 1) - .5, chance(*a, i, 2) - .5)) * r * 5
        tube('bare', [a - d * r * .3, a + d * r * 1.6 + e * .3, a + d * r * 3.4 + e], lambda t: r * .24 * (1 - .6 * t), 3, (False, False))
