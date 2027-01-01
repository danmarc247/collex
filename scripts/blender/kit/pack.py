"""Shades the models of the bench and puts them into foundry.kit, under the lock, leaving every other entry alone."""
import fcntl
import json
from math import acos, cos, sin
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

from paints import PAINTS

ROOT = Path(__file__).resolve().parents[3]
KIT = ROOT / 'src/game/view/actors/foundry.kit'
LOCK = ROOT / '.git/collex-kit.lock'
FOOTPRINTS = json.loads((Path(__file__).with_name('footprints.json')).read_text())
RAYS = [Vector((cos(j * 2.39996) * sin(a), sin(j * 2.39996) * sin(a), cos(a))) for j in range(48) for a in [acos(1 - (2 * j + 1) / 48)]]


def triangles(piece):
    out = []
    for f in piece.faces:
        if len(f) == 3:
            out.append(f)
        elif len(f) == 4:
            a, b, c, d = f
            out += [(a, b, c), (a, c, d)]
        else:
            n = sum(((piece.verts[f[i]]).cross(piece.verts[f[(i + 1) % len(f)]]) for i in range(len(f))), Vector())
            for t in tessellate_polygon([[piece.verts[i] for i in f]]):
                u, v, w = (piece.verts[f[i]] for i in t)
                t = tuple(f[i] for i in t)
                out.append(t if (v - u).cross(w - u).dot(n) > 0 else t[::-1])
    return [t for t in out if (piece.verts[t[1]] - piece.verts[t[0]]).cross(piece.verts[t[2]] - piece.verts[t[0]]).length > 1]


def tree(pieces):
    verts, faces = [], []
    for p, tris in pieces:
        k = len(verts)
        verts += p.verts
        faces += [tuple(k + i for i in t) for t in tris]
    return BVHTree.FromPolygons(verts, faces)


def seen(piece, tris, blockers, grounded):
    """Leaves out faces that no eye reaches: buried in other pieces, or lying on the floor."""
    out = []
    for t in tris:
        a, b, c = (piece.verts[i] for i in t)
        n = (b - a).cross(c - a).normalized()
        if grounded and n.y < -.95 and max(a.y, b.y, c.y) < 2:
            continue
        mid = (a + b + c) / 3
        spots = (mid, *(mid.lerp(p, .8) for p in (a, b, c)))
        if any(n.dot(ray) > .12 and blockers.ray_cast(p + n * .6, ray, 260)[0] is None for p in spots for ray in RAYS):
            out.append(t)
    return out


def shade(pieces, blockers, reach):
    """A digit 0 (open) to f (closed) per corner: near joints and the large hollows of the whole object."""
    for p, tris in pieces:
        normal = [Vector() for _ in p.verts]
        for a, b, c in tris:
            n = (p.verts[b] - p.verts[a]).cross(p.verts[c] - p.verts[a])
            for i in (a, b, c):
                normal[i] += n
        digits = ''
        for v, n in zip(p.verts, normal):
            if n.length == 0:
                digits += '0'
                continue
            n = n.normalized()
            all_ = near = far = 0
            for ray in RAYS:
                k = n.dot(ray)
                if k < .05:
                    continue
                all_ += k
                hit = blockers.ray_cast(v + n * .9, ray, reach)[3]
                if hit is not None:
                    near += k * max(0, 1 - hit / 90)
                    far += k * (1 - hit / reach)
            digits += format(min(15, round(15 * min(1, .55 * near / all_ + .75 * far / all_))), 'x')
        yield digits


def fit(name, pieces):
    """Stretches a model by a few percent into the box of the one it replaces, so that nothing in play moves."""
    box = FOOTPRINTS.get(name, {}).get('box')
    if not box:
        return
    points = [v for p in pieces for v in p.verts]
    for k in range(3):
        low, high = min(v[k] for v in points), max(v[k] for v in points)
        down = box[k] / low if low < -1 and box[k] < -1 else 1
        up = box[k + 3] / high if high > 1 and box[k + 3] > 1 and name not in KEEP else 1
        for f in (down, up):
            if not .8 < f < 1.25:
                print('%s: axis %d reaches %d..%d instead of %d..%d' % (name, k, low, high, box[k], box[k + 3]))
                break
        for v in points:
            v[k] *= down if v[k] < 0 else up


def entries(pieces, reach=420, grounded=True):
    ready = [(p, triangles(p)) for p in pieces]
    blockers = tree(ready)
    game = [(p, seen(p, tris, blockers, grounded)) for p, tris in ready if not p.fine]
    merged = {}
    for (p, tris), digits in zip(game, shade(game, blockers, reach)):
        verts, faces, marks = merged.setdefault(p.finish, ([], [], []))
        k = len(verts)
        verts += p.verts
        faces += [tuple(k + i for i in t) for t in tris]
        marks.append(digits)
    out = []
    for finish, (verts, faces, marks) in merged.items():
        if not faces:
            print('nothing of %s can be seen' % finish)
            continue
        used = sorted({i for t in faces for i in t})
        place = {i: k for k, i in enumerate(used)}
        digits = ''.join(marks)
        out.append((finish, [round(c) * 10 for i in used for c in verts[i]], [place[i] for t in faces for i in t], ''.join(digits[i] for i in used)))
    return out


# Rows that stay from the old model because the game animates them.
KEEP = {'fixture_barrel_fire': 'Fume'}


def write(models, drop=(), kit=KIT):
    """models: name -> entries(). drop: names that go for good."""
    with open(LOCK, 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        doc = json.loads(kit.read_text())
        old = {n: m for n, m in doc['models'].items() if n not in drop}
        meshes, faces, topology, fresh = [], [], {}, {}

        def face_id(f):
            key = tuple(f)
            if key not in topology:
                topology[key] = len(faces)
                faces.append(list(f))
            return topology[key]
        moved = {}
        result = {}
        for name, rows in old.items():
            if name in models:
                rows = [row for row in rows if row[1] == KEEP.get(name)]
            if rows:
                kept = []
                for row in rows:
                    if row[0] not in moved:
                        mesh = doc['meshes'][row[0]]
                        moved[row[0]] = len(meshes)
                        meshes.append([mesh[0], face_id(doc['faces'][mesh[1]]), *mesh[2:]])
                    kept.append([moved[row[0]], *row[1:]])
                rows = kept
            result[name] = rows
        for name, parts in models.items():
            rows = result.get(name) or []
            for finish, coords, tris, digits in parts:
                label, rgb, light, rough, metal = PAINTS[finish]
                doc['paint'].setdefault(label, [rgb, light, rough, metal])
                meshes.append([coords, face_id(tris), 1])
                rows.append([len(meshes) - 1, label, 0, 0, 0, 0, digits])
            result[name] = rows
        doc.update(faces=faces, meshes=meshes, models=result)
        new = kit.with_suffix('.new')
        new.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
        new.replace(kit)
