"""The bench of the bosses that are built like K-04: every part is a smooth function (hero_kit.py), its detail is read
from marks (hero_marks.py) into maps. Here is what a boss has of its own: skeleton, limbs, broken edges, paints, files.

Units: thousandths of a figure 2,170 high, x to the figure's left, y up, z forward, drawn in the pose of the skeleton.
`scale` (metres per thousand units) turns them into the size of its skeleton. The game never sees these units.
"""
import json
import os
from pathlib import Path

import bpy
import numpy as np

import hero_paint
from hero_bake import bake
from hero_kit import RAD, Part, curve, smooth, spline
from hero_mesh import charts, displaced, grid, lay_out, mesh_of

CACHE = Path(os.environ.get("COLLEX_BOSS", Path.home() / ".cache/collex/boss"))
LIMIT = 6000
BONES = ["Root", "Hips", "Spine", "Chest", "Head", "Shoulder_L", "Arm_L", "ForeArm_L", "Shoulder_R", "Arm_R", "ForeArm_R", "UpLeg_L", "Leg_L", "UpLeg_R", "Leg_R"]
# Heights are the same share of every skeleton (scripts/rig-actors.mjs).
HEIGHT = {"Hips": 1053, "Spine": 1263, "Chest": 1516, "Head": 1790, "Shoulder": 1642, "Arm": 1558, "ForeArm": 1200, "UpLeg": 990, "Leg": 505}


class Boss:
    """`scale`: millimetres per unit. `shoulder`, `arm`, `elbow`, `leg`: x of the joints in millimetres. `crown`: height of
    the finished body in millimetres; the game scales by it, so a longer horn would shrink the boss."""

    def __init__(self, key, scale, shoulder, arm, elbow, leg, crown, paints):
        self.key, self.scale, self.crown, self.parts = key, scale, crown, []
        side = {"Shoulder": shoulder, "Arm": arm, "ForeArm": elbow, "UpLeg": leg, "Leg": leg}
        self.at = {b: np.array([0.0, HEIGHT[b], 0]) for b in ("Hips", "Spine", "Chest", "Head")}
        for b, x in side.items():
            for s, k in ((1, "_L"), (-1, "_R")):
                self.at[b + k] = np.array([s * x / scale, HEIGHT[b], 0.0])
        hero_paint.PAINTS.update(paints)

    # --- weights ---------------------------------------------------------------------------------------------------
    def rigid(self, bone):
        def weigh(p):
            out = np.zeros((len(p), len(BONES)))
            out[:, BONES.index(bone)] = 1
            return out

        return weigh

    def between(self, low, high, a, b):
        """Soft from bone `a` to `b` between two heights, for bellows and hoses."""

        def weigh(p):
            out = np.zeros((len(p), len(BONES)))
            t = smooth(low, high, p[:, 1])
            out[:, BONES.index(a)], out[:, BONES.index(b)] = 1 - t, t
            return out

        return weigh

    # --- places ----------------------------------------------------------------------------------------------------
    def add(self, part, side=1, limb=None, inside=False):
        """`part.bone`: a bone, or weights. `limb`: the part was drawn hanging from a joint at 0, for the left side."""
        draw, bone = part.at, part.bone
        tail = "_L" if side > 0 else "_R"
        if limb:
            joint = self.at[limb + "_L"]
            lean = 0.0
            if limb in ("Arm", "ForeArm"):
                way = self.at["ForeArm_L"] - self.at["Arm_L"]
                lean = np.arctan2(way[0], -way[1]) if limb == "Arm" else 0.09
            c, s = np.cos(lean), np.sin(lean)

            def at(u, v):
                q = draw(u, v)
                x, y = q[..., 0] * c - q[..., 1] * s, q[..., 0] * s + q[..., 1] * c
                return np.stack([side * (x + joint[0]), y + joint[1], q[..., 2] + joint[2]], -1)

            part.at = at
            bone = bone if callable(bone) else limb + tail
        elif side < 0:
            part.at = lambda u, v: draw(u, v) * (-1, 1, 1)
        part.weigh = bone if callable(bone) else self.rigid(bone if bone in BONES else bone + tail)
        u, v = np.meshgrid(np.linspace(0.02, 0.98, 25), np.linspace(0.02, 0.98, 25))
        p = part.at(u, v)
        n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
        part.flip = bool(np.sum(n * (p - p.reshape(-1, 3).mean(0))) < 0) != inside
        part.sign = side
        self.parts.append(part)
        return part

    def both(self, make, limb=None):
        for s in (1, -1):
            for part in make(s):
                self.add(part, s, limb)


# --- shapes ------------------------------------------------------------------------------------------------------------
def slab(name, paint, bone, corners, thick, steps=(1, 1), sharp=False, **more):
    """A flat or bent slab between four corners (left low, right low, right high, left high): one closed skin that goes
    round the front and the back. For torn rows, blades, splinters. `thick` runs along `-normal`. `sharp`: it thins out from
    its middle to both ends, for a third of the triangles."""
    a, b, c, d = (np.asarray(p, float) for p in corners)
    n = np.cross(b - a, d - a)
    n = n / np.linalg.norm(n)
    rim = 0.5 if sharp else 0.04
    # Round the slab: front, right wall, back, left wall. The shares keep the rims narrow on the map.
    way = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]
    long = [np.linalg.norm(b - a), thick, np.linalg.norm(b - a), thick]
    knots = np.concatenate([[0], np.cumsum(long)]) / sum(long)

    def at(u, v):
        u, v = np.asarray(u, float) % 1.0, np.clip(v, 0, 1)
        x = np.interp(u, knots, [w[0] for w in way])
        z = np.interp(u, knots, [w[1] for w in way])
        close = np.clip(np.minimum(v, 1 - v) / rim, 0, 1)
        # Both ends run together to a ridge, so that nothing is open.
        z = 0.5 + (z - 0.5) * close
        lo, hi = a + (b - a) * x[..., None], d + (c - d) * x[..., None]
        t = np.clip(v, 0, 1)
        return lo + (hi - lo) * t[..., None] - n * (z * thick)[..., None]

    rims = (tuple(knots[1:-1]), (0.5,) if sharp else (rim, 1 - rim))
    full = float(np.linalg.norm(d - a))
    edge = lambda u, v, p, q: np.minimum(np.min([np.abs(u % 1.0 - s) for s in knots], axis=0) * sum(long), np.minimum(v, 1 - v) * full)
    return Part(name, paint, bone, at, (1 if sharp else steps[0] * 4, steps[1]), loop=True, rims=rims, edge=edge, **more)


def horn(name, paint, bone, points, radii, steps=(8, 6), flat=1.0, side=(0, 0, 1), **more):
    """A tapered bar, claw or finger that ends in a point."""
    rows = np.column_stack([np.linspace(0, 1, len(radii)), radii])

    def at(u, v):
        v = np.clip(v, 0, 1)
        p = curve(points, v)
        t = curve(points, np.minimum(v + 1e-3, 1)) - curve(points, np.maximum(v - 1e-3, 0))
        t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9)
        s = np.cross(t, np.asarray(side, float))
        s /= np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9)
        n = np.cross(s, t)
        q = spline(rows, v)[..., 0]
        a = u * 2 * np.pi
        return p + (np.cos(a) * q * flat)[..., None] * s + (np.sin(a) * q)[..., None] * n

    return Part(name, paint, bone, at, steps, loop=True, **more)


def ring_of(place, radius, steps, name, paint, bone, **more):
    """A cord along a closed or open line `place(0..1)`."""

    def at(u, v):
        p = place(u)
        t = place(np.minimum(u + 1e-3, 1.0)) - place(np.maximum(u - 1e-3, 0.0))
        t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9)
        s = np.cross(t, (0.21, 0.13, 0.97))
        s /= np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9)
        n = np.cross(s, t)
        a = v * 2 * np.pi
        return p + (np.cos(a) * radius)[..., None] * s + (np.sin(a) * radius)[..., None] * n

    return Part(name, paint, bone, at, steps, **more)


# --- marks -------------------------------------------------------------------------------------------------------------
def crack(points, width=2.2, depth=2.4, seed=1, wander=7, paint="gap"):
    """A break that wanders between its points and forks once."""
    rng = np.random.default_rng(seed)
    p = np.asarray(points, float)
    way = [p[0]]
    for q, r in zip(p[:-1], p[1:]):
        n = max(2, int(np.linalg.norm(r - q) / 16))
        side = np.array([-(r - q)[1], (r - q)[0]]) / max(np.linalg.norm(r - q), 1e-9)
        way += [q + (r - q) * i / n + side * rng.uniform(-wander, wander) * (i < n) for i in range(1, n + 1)]
    k = len(way) // 2
    fork = [way[k], way[k] + rng.uniform(-22, 22, 2), way[k] + rng.uniform(-46, 46, 2)]
    lines = [np.array(way), np.array(fork)]

    def mark(part, u, v, a, b, edge):
        d = np.full(np.shape(a), 1e9)
        for line in lines:
            for i, (q, r) in enumerate(zip(line[:-1], line[1:])):
                w = r - q
                t = np.clip(((a - q[0]) * w[0] + (b - q[1]) * w[1]) / max(w @ w, 1e-9), 0, 1)
                d = np.minimum(d, np.hypot(a - q[0] - t * w[0], b - q[1] - t * w[1]) * (1 + 0.8 * i / len(line)))
        return -depth * (1 - smooth(width * 0.3, width, d)), paint, 1 - smooth(width * 0.4, width * 0.8, d)

    return mark


def torn_rows(paint, low, high, side, pitch=9.0, reach=90.0, seed=1, share=0.6):
    """The broken signal: level rows of another paint that run in from one rim (`side` 1 right, -1 left) and end at
    different lengths. Still: it is painted and lies a hair lower."""
    rng = np.random.default_rng(seed)
    count = int((high - low) / pitch) + 1
    size = rng.uniform(0.12, 1, count) ** 1.6 * reach * (rng.random(count) < share)
    gap = rng.uniform(0.0, 0.5, count) * size

    def mark(part, u, v, a, b, edge):
        i = np.clip(np.floor((b - low) / pitch).astype(int), 0, count - 1)
        inside = (b > low) & (b < high) & (np.abs((b - low) / pitch % 1 - 0.5) < 0.38)
        x = np.interp(v, *part.wide_at) / 2 - side * a
        # A few rows have a hole, so they read as rows of a picture and not as a comb.
        hole = np.abs(x - gap[i]) < 5
        c = (inside & (x < size[i]) & ~hole).astype(float)
        return -0.7 * c, paint, c

    return mark


def rings(pitch, width, paint, depth=1.6, low=0.0, high=1e9, broken=0.0, seed=1):
    """Exact lines across a part, each broken off somewhere if `broken` (share that is missing)."""
    rng = np.random.default_rng(seed)
    start, size = rng.random(200), rng.random(200) * 2 * broken

    def mark(part, u, v, a, b, edge):
        i = np.floor(b / pitch).astype(int)
        d = np.abs(b - (i + 0.5) * pitch)
        there = (b > low) & (b < high)
        k = np.clip(i, 0, 199)
        there &= ((np.asarray(u) - start[k]) % 1.0) >= size[k]
        return -depth * (1 - smooth(width * 0.4, width, d)) * there, paint, (1 - smooth(width * 0.45, width * 0.75, d)) * there

    return mark


# --- files -------------------------------------------------------------------------------------------------------------
def write(boss, mesh, items):
    folder = CACHE / boss.key
    folder.mkdir(parents=True, exist_ok=True)
    k = boss.scale / 1000
    order = np.argsort(-mesh["w"], axis=1)[:, :2]
    weight = np.take_along_axis(mesh["w"], order, 1)
    turn = mesh["uv"].copy()
    turn[:, 1] = 1 - turn[:, 1]
    data = {"p": mesh["p"] * k, "n": mesh["n"], "uv": turn, "joint": order, "weight": weight / weight.sum(1, keepdims=True), "t": mesh["t"]}
    np.concatenate([np.asarray(v, np.float32).ravel() for v in data.values()]).tofile(folder / "mesh.bin")
    info = {"key": boss.key, "bones": BONES, "arrays": [[n, list(np.shape(v))] for n, v in data.items()], "parts": sorted({c["part"].name for c in items})}
    (folder / "mesh.json").write_text(json.dumps(info))
    top, low, wide = mesh["p"][:, 1].max() * boss.scale, mesh["p"][:, 1].min() * boss.scale, np.abs(mesh["p"][:, 0]).max()
    print(f"{boss.key}: {len(mesh['t'])} triangles, {len(mesh['p'])} corners, {len(items)} parts; top {top:.0f} (wanted {boss.crown}), sole {low:.0f}, reaches {wide:.0f} units to the side", flush=True)
    counts = {}
    for c in items:
        counts[c["part"].name] = counts.get(c["part"].name, 0) + len(c["t"])
    print("  " + ", ".join(f"{n} {t}" for n, t in sorted(counts.items(), key=lambda q: -q[1])), flush=True)
    return folder, len(mesh["t"]), top


def stepping(detail):
    """Share of its drawn steps that a part gets."""
    return lambda p: (detail or {}).get(p.name, 0.5)


def made(boss, shrink=None, detail=None, size=1024, maps=True):
    items = charts(boss.parts, stepping(detail), lambda p: (shrink or {}).get(p.name, 1.0))
    lay_out(items, 5 / size)
    mesh = mesh_of(items)
    folder, count, top = write(boss, mesh, items)
    if maps:
        assert count <= LIMIT, f"{boss.key}: {count} triangles, limit {LIMIT}"
        assert abs(top / boss.crown - 1) < 0.02, f"{boss.key} is {top:.0f} high, not {boss.crown}: the game would draw it in another size"
        bake(items, mesh, size, folder)
    return items, mesh


def master(boss):
    """All marks as real relief, for looking at and for renders. Stays in the cache."""
    total = 0
    for part in boss.parts:
        fine = max(2.0, 1000 / 2.4 / max(part.steps[0], part.steps[1], 1) * max(part.wide, part.long) / 1000)
        u, v, P, t = grid(part, min(fine, 16))
        P = P + part.normal(u, v) * displaced(part, u, v)[0][:, None]
        me = bpy.data.meshes.new(part.name)
        me.from_pydata((np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1) * boss.scale / 1e6).tolist(), [], t.tolist())
        me.shade_smooth()
        o = bpy.data.objects.new(part.name, me)
        bpy.context.collection.objects.link(o)
        m = bpy.data.materials.get(part.paint) or bpy.data.materials.new(part.paint)
        m.use_nodes = True
        q, s = hero_paint.PAINTS[part.paint], m.node_tree.nodes["Principled BSDF"].inputs
        s["Base Color"].default_value = m.diffuse_color = (*hero_paint.linear(q[0]), 1)
        s["Roughness"].default_value, s["Metallic"].default_value = q[1], q[2]
        me.materials.append(m)
        total += len(t)
    CACHE.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(CACHE / f"{boss.key}.blend"), compress=True)
    print(f"{boss.key} master: {total} triangles", flush=True)


__all__ = ["RAD", "Boss", "crack", "horn", "made", "master", "ring_of", "rings", "slab", "stepping", "torn_rows"]
