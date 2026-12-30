"""Builds Unit K-04 from hero_body.py.

    blender -b -t 8 --python-exit-code 1 -P scripts/blender/hero.py -- game portrait_30 ...

Versions: game, portrait_30, portrait_60, portrait_120 and master (a .blend with all marks as real relief; stays in the
cache). Writes to ~/.cache/collex/hero/<version>/; `node scripts/forge-hero.mjs <portrait>` packs the files for the game.
"""
import json
import os
import sys
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from hero_bake import bake  # noqa: E402
from hero_body import build  # noqa: E402
from hero_mesh import charts, chosen, displaced, grid, lay_out, mesh_of  # noqa: E402
from hero_paint import PAINTS, linear, plain  # noqa: E402
from hero_rig import BONES, JOINTS, moved, posed  # noqa: E402

CACHE = Path(os.environ.get("COLLEX_HERO", Path.home() / ".cache/collex/hero"))
#            level, detail, map
VERSIONS = {"game": (0, 0.5, 1024), "portrait_30": (1, 1.12, 1024), "portrait_60": (2, 1.62, 2048), "portrait_120": (2, 2.32, 2048)}
# The outline and the head earn more triangles, hidden undersides fewer.
DETAIL = {"skull": 1.2, "visor": 1.15, "gasket": 1.1, "signal": 1.1, "arm_shell": 1.1, "suit": 0.8, "trousers": 0.8, "sleeve": 0.85, "lining_l": 0.8, "lining_r": 0.8}
# In play the round head is what shows corners first.
GAME = {"signal": 1.75, "gasket": 1.6, "skull": 1.45, "visor": 1.4, "ear": 1.5, "arm_shell": 1.2, "trousers": 1.2, "leg_strap": 1.6}
SHRINK = {**{f"strip_{n}": 1.5 for n in ("collar", "pack", "shell", "pad", "forearm", "boot")}, "suit": 0.72, "lining_l": 0.7, "lining_r": 0.7, "skull": 1.25, "visor": 1.1, "crest_l": 1.25, "crest_r": 1.25, "jaw": 1.25, "ear": 1.25, "arm_shell": 1.15, "shoulder_joint": 0.5, "sole": 0.8}


def detail(name, base):
    more = GAME if name == "game" else {}
    return lambda p: base * DETAIL.get(p.name, 1.0) * more.get(p.name, 1.0)


def write(name, mesh, items, size):
    """`p`, `n`: as drawn. `sp`, `sn`: in the pose of the character screen, for renders."""
    folder = CACHE / name
    folder.mkdir(parents=True, exist_ok=True)
    order = np.argsort(-mesh["w"], axis=1)[:, :2]
    weight = np.take_along_axis(mesh["w"], order, 1)
    colour = np.concatenate([np.tile(plain(c["part"]), (len(c["u"]), 1)) for c in items])
    turn = mesh["uv"].copy()
    turn[:, 1] = 1 - turn[:, 1]
    pose = posed()
    sp, sn = moved(mesh["p"], mesh["n"], mesh["w"], pose)
    data = {"p": mesh["p"] / 1000, "n": mesh["n"], "uv": turn, "c": colour, "joint": order, "weight": weight / weight.sum(1, keepdims=True), "t": mesh["t"], "sp": sp / 1000, "sn": sn}
    np.concatenate([np.asarray(v, np.float32).ravel() for v in data.values()]).tofile(folder / "mesh.bin")
    metres = pose.copy()
    metres[:, :3, 3] /= 1000
    bones = {b: {"at": (JOINTS[b] / 1000).round(5).tolist(), "pose": metres[i].T.round(6).ravel().tolist()} for i, b in enumerate(BONES)}
    info = {"name": name, "size": size, "arrays": [[k, list(np.shape(v))] for k, v in data.items()], "parts": sorted({c["part"].name for c in items}), "bones": bones}
    (folder / "mesh.json").write_text(json.dumps(info))
    print(f"{name}: {len(mesh['t'])} triangles, {len(mesh['p'])} corners, {len(items)} parts", flush=True)
    return folder


def version(name):
    level, base, size = VERSIONS[name]
    items = charts(chosen(build(), level), detail(name, base), lambda p: SHRINK.get(p.name, 1.0))
    scale = lay_out(items, 5 / size if size < 2048 else 7 / size)
    mesh = mesh_of(items)
    print(f"{name}: {scale * size * 1000:.0f} texels a metre", flush=True)
    folder = write(name, mesh, items, size)
    if "--mesh" not in sys.argv:
        bake(items, mesh, size, folder, worn=name != "game")


def master():
    """All marks as relief. For looking at and for renders, never shipped."""
    total = 0
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for part in build():
        step = lambda p: max(2.0, 1000 / 2.2 / max(p.steps[0], p.steps[1], 1) * max(p.wide, p.long) / 1000)
        u, v, P, t = grid(part, min(step(part), 14))
        P = P + part.normal(u, v) * displaced(part, u, v)[0][:, None]
        me = bpy.data.meshes.new(part.id)
        me.from_pydata((np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1) / 1000).tolist(), [], t.tolist())
        me.shade_smooth()
        o = bpy.data.objects.new(part.id, me)
        bpy.context.collection.objects.link(o)
        m = bpy.data.materials.get(part.paint) or bpy.data.materials.new(part.paint)
        m.use_nodes = True
        q, s = PAINTS[part.paint], m.node_tree.nodes["Principled BSDF"].inputs
        s["Base Color"].default_value = m.diffuse_color = (*linear(q[0]), 1)
        s["Roughness"].default_value, s["Metallic"].default_value = q[1], q[2]
        me.materials.append(m)
        total += len(t)
    CACHE.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(CACHE / "master.blend"), compress=True)
    print(f"master: {total} triangles", flush=True)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in [a for a in sys.argv[sys.argv.index("--") + 1 :] if not a.startswith("--")]:
        import hero_body

        hero_body.PARTS.clear()
        master() if name == "master" else version(name)
