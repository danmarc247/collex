"""Crate, barrels, skip, cooling unit, terminal and floodlight of the low tier, cut down from the models the higher tiers
draw, so that both show the same outlines.

Reads ~/.cache/collex/foundry/objects.json, which `sets.py -- objects` writes. `<kind><variant>` keeps the shape with
fewer triangles; `economy_<kind><variant>` stands for it far away: the hulls of its largest bodies and its lights.
"""
import json
from collections import defaultdict
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

from bench import begin, part
from pack import FOOTPRINTS

SOURCE = Path.home() / '.cache/collex/foundry/objects.json'
# Kind: for each variant the models it is made of, with the share of the width each takes.
MADE_OF = {
    'crate': (('transit_case',), ('coil_carrier',)),
    'barrel': (('sump_drum',), ('coolant_vessel',)),
    'barrel_red': (('pressure_flask',), ('burst_main',)),
    'dumpster': (('waste_hopper', 'waste_hopper'), ('cell_stack', 'waste_hopper')),
    'ac_unit': (('heat_exchanger',), ('pump_block',)),
    'terminal': (('grit_noir_callbox',), ('grit_b2_breaker_cabinet',)),
    'floodlight_stand': (('mast_lamp',), ('work_lamp',)),
}
NEAR, FAR = 1150, 128
# Paint of the object batch (sRGB) -> finish of the bench. What glows is sorted by its light alone.
FINISH = {
    0x414850: 'shell', 0x232329: 'ink', 0x0e1014: 'rubber', 0xb1b8bf: 'bare', 0xaca99c: 'ceramic', 0x9f682d: 'mark',
    0x86182a: 'danger', 0x17404c: 'glass', 0x556573: 'cover', 0xdddedd: 'ceramic', 0xb18b4e: 'mark',
}
DATA = json.loads(SOURCE.read_text())


def finish_of(i):
    rgb, rough, metal, light = DATA['palette'][i]
    if light > 0:
        return 'signal' if light < 1.6 else 'arc' if rgb & 255 > rgb >> 16 else 'pilot'
    return FINISH.get(rgb, 'rock' if metal < .1 else 'cover' if metal < .5 else 'shell')


def bodies(name):
    """The loose bodies of a model as bmeshes in millimetres with the finish of each face, the largest first."""
    rows = DATA['output'][name]['body']
    kinds = sorted({finish_of(r[3]) for r in rows})
    bm, at = bmesh.new(), {}

    def corner(r):
        key = tuple(round(c * 1e4) for c in r[:3])
        if key not in at:
            at[key] = bm.verts.new([c * 1000 for c in r[:3]])
        return at[key]
    for k in range(0, len(rows), 3):
        v = [corner(r) for r in rows[k:k + 3]]
        if len(set(v)) == 3 and not bm.faces.get(v):
            bm.faces.new(v).material_index = kinds.index(finish_of(rows[k][3]))
    seen, out = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        todo, group = [f], []
        seen.add(f)
        while todo:
            g = todo.pop()
            group.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        todo.append(h)
        place, one = {}, bmesh.new()
        for g in group:
            for v in g.verts:
                place.setdefault(v, None)
        for v in place:
            place[v] = one.verts.new(v.co)
        for g in group:
            one.faces.new([place[v] for v in g.verts]).material_index = g.material_index
        out.append(one)
    bm.free()
    return kinds, sorted(out, key=lambda b: -span(b)[2])


def span(bm):
    p = [v.co for v in bm.verts]
    lo, hi = (Vector(f(q[k] for q in p) for k in range(3)) for f in (min, max))
    d = hi - lo
    return lo, hi, sum(f.calc_area() for f in bm.faces), d.length


def fewer(bm, count):
    """Collapses edges until about `count` triangles are left; flat areas go first."""
    now = sum(len(f.verts) - 2 for f in bm.faces)
    if now <= count:
        return bm
    me = bpy.data.meshes.new('body')
    bm.to_mesh(me)
    # The modifier keeps the borders between finishes only with a slot for each.
    for _ in range(max(p.material_index for p in me.polygons) + 1):
        me.materials.append(None)
    o = bpy.data.objects.new('body', me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('few', 'DECIMATE')
    m.ratio, m.use_collapse_triangulate = count / now, True
    done = bmesh.new()
    done.from_mesh(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
    bpy.data.objects.remove(o, do_unlink=True)
    bm.free()
    return done


def hull(bm, count, round_=False):
    """A closed body becomes its hull; a frame, a tripod or a bent pipe keeps its gaps and loses corners instead."""
    index = defaultdict(float)
    for f in bm.faces:
        index[f.material_index] += f.calc_area()
    most = max(index, key=index.get)
    one = bmesh.new()
    for v in bm.verts:
        one.verts.new(v.co)
    bmesh.ops.convex_hull(one, input=one.verts)
    bmesh.ops.delete(one, geom=[v for v in one.verts if not v.link_faces], context='VERTS')
    for f in one.faces:
        f.material_index = most
    if not round_ and span(bm)[2] < .5 * sum(f.calc_area() for f in one.faces):
        one.free()
        return fewer(bm, max(count, 18))
    return fewer(one, count)


def rod(b):
    """A straight post, leg or bar as a tube with three sides, or None for any other body."""
    p = [v.co for v in b.verts]
    a = max(p, key=lambda q: (q - p[0]).length)
    c = max(p, key=lambda q: (q - a).length)
    along = c - a
    off = sorted(((q - a) - along * ((q - a).dot(along) / along.length_squared)).length for q in p)
    r = off[len(off) // 2] * .75
    if r * 12 > along.length:
        return None
    side = along.orthogonal().normalized() * min(max(r, 9), 26)
    out = bmesh.new()
    rows = [[out.verts.new(e + Matrix.Rotation(k * 2.0944, 3, along) @ side) for k in range(3)] for e in (a, c)]
    for k in range(3):
        out.faces.new((rows[0][k], rows[0][(k + 1) % 3], rows[1][(k + 1) % 3], rows[1][k])).material_index = b.faces[0].material_index
    return out


def near(kinds, parts, budget, _):
    kept = [b for i, b in enumerate(parts) if i < 6 or span(b)[3] > 70 or lit(kinds, b)]
    total = sum(len(b.faces) for b in kept)
    return [fewer(b, max(6, round(len(b.faces) * budget / total))) for b in kept]


def lit(kinds, b):
    b.faces.ensure_lookup_table()
    return kinds[b.faces[0].material_index] in ('signal', 'arc', 'pilot')


def far(kinds, parts, budget, round_):
    lights = sorted((b for b in parts if lit(kinds, b)), key=lambda b: -span(b)[2])[:2]
    most = 9 if budget > 100 else 5  # two models share one budget
    # Hoses are too thin to tell from here.
    solid = [b for b in parts if not lit(kinds, b) and kinds[b.faces[0].material_index] != 'rubber']
    rods = [r for r in (rod(b) for b in sorted(solid, key=lambda b: -span(b)[3]) if span(b)[3] > 200) if r][:most]
    solid = [b for b in solid if rod(b) is None]
    whole = sum(span(b)[2] for b in solid)
    solid = [b for b in solid if span(b)[2] > whole * .035][:min(most, 7)]
    left = budget - 8 * len(lights) - 6 * len(rods)
    whole = sum(span(b)[2] ** .5 for b in solid)
    out = [hull(b, max(6, int(left * span(b)[2] ** .5 / whole) - 1), round_) for b in solid] + rods
    # The hull of a lamp head closes over its glass, so the light moves to the front of it.
    for b in lights:
        lo, hi, *_ = span(b)
        mid = (lo + hi) / 2
        front = [span(o)[1].z for o in out if all(span(o)[0][k] <= mid[k] <= span(o)[1][k] for k in range(3))]
        bmesh.ops.translate(b, verts=b.verts, vec=(0, 0, max(0, max(front, default=hi.z) - hi.z + 8)))
    return out + [hull(b, 8) for b in lights]


for kind, variants in MADE_OF.items():
    for v, names in enumerate(variants):
        x0, y0, z0, x1, high, z1 = FOOTPRINTS[kind + str(v)]['box']
        wide = (x1 - x0) / len(names)
        for prefix, thin, budget in (('', near, NEAR), ('economy_', far, FAR)):
            begin(f'{prefix}{kind}{v}')
            for i, name in enumerate(names):
                kinds, parts = bodies(name)
                low = [min(span(b)[0][k] for b in parts) for k in range(3)]
                top = [max(span(b)[1][k] for b in parts) for k in range(3)]
                size = [wide / (top[0] - low[0]), (high - y0) / (top[1] - low[1]), (z1 - z0) / (top[2] - low[2])]
                mid = Vector(((low[0] + top[0]) / 2, low[1], (low[2] + top[2]) / 2))
                put = Matrix.Translation((x0 + wide * (i + .5), y0, (z0 + z1) / 2)) @ Matrix.Diagonal((*size, 1)) @ Matrix.Translation(-mid)
                share = budget // len(names)
                # Frames may take more than their share: then the other bodies get by with less.
                for less in range(0, share // 2, 8):
                    out = thin(kinds, [b.copy() for b in parts], share - less, 'barrel' in kind)
                    if not prefix or sum(len(b.faces) for b in out) <= share + 2:
                        break
                for b in out:
                    b.verts.index_update()
                    groups = defaultdict(list)
                    for f in b.faces:
                        groups[f.material_index].append([w.index for w in f.verts])
                    points = [put @ w.co for w in b.verts]
                    for m, faces in groups.items():
                        used = sorted({i for f in faces for i in f})
                        spot = {i: k for k, i in enumerate(used)}
                        # Far away a pale rim would grow into a pale lid: the exploding barrel stays red.
                    pale = prefix and kind == 'barrel_red' and kinds[m] in ('bare', 'ceramic', 'cover', 'shell')
                    part('danger' if pale else kinds[m], [points[i] for i in used], [tuple(spot[i] for i in f) for f in faces])
