"""The chest equipment of K-04: a layered pressure vest over the flight suit. Flat plates of coated cloth, webbing, a
cable harness and a worn number; no breast, no lames (owner, 30 December 2026: never like armour of the Middle Ages).
It lies on the same torso as the suit (hero_body.py) and goes into foundry.kit as `chest`.

    blender -b -t 6 --python-exit-code 1 -P scripts/blender/hero_vest.py [-- --dry]
"""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE / "kit")]
import pack  # noqa: E402
from hero_body import TORSO  # noqa: E402
from hero_kit import lathe, outward, shell, tube  # noqa: E402
from hero_mesh import grid  # noqa: E402
from mathutils import Vector  # noqa: E402

# Cloth and coated plates of the suit (hero_paint.py), as finishes of the kit: name, colour, light, roughness, metal.
pack.PAINTS.update({
    "canvas": ("Canvas", 0x4A4F56, 0, 0.82, 0.0),
    "plate": ("Coated plate", 0x757D86, 0, 0.44, 0.3),
    "webbing": ("Webbing", 0x33373D, 0, 0.7, 0.0),
    "number": ("Stencil", 0xD3D7DC, 0, 0.55, 0.0),
    "tier": ("Tier", 0xFFFFFF, 0.18, 0.34, 0.4),
})
PIECES = []
OUT = outward(TORSO)


def piece(finish, verts, faces):
    PIECES.append(SimpleNamespace(finish=finish, verts=[Vector(map(float, v)) for v in verts], faces=[tuple(map(int, f)) for f in faces], fine=False))


def solid(finish, part, scale=1.0):
    """A surface of the suit's kit, turned to face away from its own middle or from the body."""
    _, _, p, t = grid(part, scale)
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    mid = p.mean(0) if part.loop else np.array([0, p[:, 1].mean(), 0])
    if np.sum(n * (p[t].mean(1) - mid)) < 0:
        t = t[:, ::-1]
    piece(finish, p, t)


def plate(finish, rows, lift, thick, steps, rim=8):
    solid(finish, shell("plate", "vest", "chest", TORSO, rows, lift=lift, thick=thick, steps=steps, rim=rim))


def strip(finish, corners, lift, n=1):
    """A flat band on the torso. `corners`: (angle, height) of its two ends, low and high."""
    (a, b), (c, d) = np.asarray(corners, float).reshape(2, 2, 2)
    s = np.linspace(0, 1, n + 1)[:, None]
    low, high = a + (c - a) * s, b + (d - b) * s
    ring = np.concatenate([low, high])
    p = TORSO(ring[:, 0], ring[:, 1]) + OUT(ring[:, 0], ring[:, 1]) * lift
    m = n + 1
    piece(finish, p, [f for i in range(n) for f in ((i, i + 1, m + i + 1), (i, m + i + 1, m + i))])


def band(finish, y0, y1, a0, a1, lift, n=1):
    strip(finish, ((a0, y0), (a0, y1), (a1, y0), (a1, y1)), lift, n)


def number(text, a, y, lift):
    """Block digits, 46 mm high. The paint is worn off where the straps rub: strokes break and end early."""
    strokes = {"0": [(0, 0, 0.2, 1), (0.8, 0, 1, 0.56), (0.8, 0.62, 1, 1), (0.2, 0, 0.8, 0.17), (0.2, 0.83, 0.8, 1)],
               "4": [(0, 0.45, 0.2, 1), (0.2, 0.4, 0.8, 0.57), (0.62, 0, 0.84, 0.32), (0.62, 0.57, 0.84, 0.9)]}
    for k, digit in enumerate(text):
        for x0, y0, x1, y1 in strokes[digit]:
            band("number", y + y0 * 46, y + y1 * 46, a + k * 13 + x0 * 10, a + k * 13 + x1 * 10, lift)


def build():
    # First layer: soft panels round the ribs, laced at the sides, open where the suit carries its console.
    plate("canvas", [[1098, -104, -10], [1180, -108, -9], [1300, -104, -9], [1372, -80, -12]], 25, 13, (7, 6))
    plate("canvas", [[1098, -4, 106], [1170, -4, 110], [1240, -4, 110]], 25, 13, (8, 3))
    plate("canvas", [[1100, 114, 246], [1240, 112, 248], [1372, 122, 238]], 24, 12, (9, 5))
    # Second layer: two flat, square-cut plates, one high on the right, one low on the left.
    plate("plate", [[1206, -66, -17], [1216, -67, -16], [1348, -63, -16], [1362, -54, -20]], 37, 13, (4, 4), 6)
    plate("plate", [[1112, 14, 62], [1120, 13, 63], [1222, 13, 63], [1230, 15, 61]], 35, 11, (4, 3), 6)
    number("04", -56, 1300, 38.2)
    # Webbing: rows for pouches, with stitches between; the belt round the ribs with its flat clip.
    for y in (1120, 1146, 1172):
        band("webbing", y, y + 13, -100, -14, 27.5, 5)
    for y in (1266, 1300, 1334):
        band("webbing", y, y + 12, 130, 230, 26.5, 5)
    for x in (24, 40):
        band("webbing", 1128, 1214, x, x + 5, 36.6, 2)
    # Shoulder straps with a pad each. They end under the collar, in front and behind.
    for s in (1, -1):
        rows = [[1356, 36, 52], [1400, 38, 58], [1440, 40, 66]]
        plate("webbing", [[y, *sorted((s * a, s * b))] for y, a, b in rows], 30, 12, (2, 3), 5)
        rows = [[1350, 130, 146], [1400, 126, 146], [1436, 116, 142]]
        plate("webbing", [[y, *sorted((s * a, s * b))] for y, a, b in rows], 28, 10, (2, 3), 5)
        band("tier", 1368, 1378, *sorted((s * 38, s * 52)), 31.5, 2)
    # What the item is worth: one line along the high plate and one on the back.
    strip("tier", ((-20, 1222), (-17.6, 1222), (-20, 1340), (-17.6, 1340)), 38.4, 2)
    band("tier", 1246, 1253, 134, 226, 26.5, 5)
    # Air: two hoses from a valve on the right plate under the arm to the pack, a cable along the low plate.
    solid("bare", lathe("valve", "steel", "chest", (-62, 1236, 150), (-0.35, 0, 1), [(-6, 17), (8, 17), (10, 13), (4, 11), (4, 1)], (10, 0)))
    for k in (0, 1):
        path = [(-66 - k * 8, 1228 - k * 10, 158), (-104, 1204 - k * 16, 142), (-160 - k * 3, 1214 - k * 18, 74), (-176, 1236 - k * 18, 0), (-150, 1250 - k * 16, -92), (-104, 1262 - k * 14, -142)]
        solid("rubber" if k == 0 else "danger", tube("hose", "rubber", "chest", path, 7.5 - 1.5 * k, (6, 12)))
    # Two flat pouches on the left flank and the release tab.
    for a in (72, 92):
        plate("canvas", [[1112, a, a + 15], [1160, a, a + 15], [1196, a, a + 15]], 44, 20, (2, 2), 6)
        band("webbing", 1172, 1184, a + 1, a + 14, 45.5, 2)
    band("danger", 1240, 1262, -29, -23, 38.6)


build()
print(f"chest: {sum(len(p.faces) for p in PIECES)} triangles")
cache = Path.home() / ".cache/collex/hero/vest.json"
cache.write_text(json.dumps([[*pack.PAINTS[p.finish], [list(v) for v in p.verts], p.faces] for p in PIECES]))
if "--dry" not in sys.argv:
    parts = pack.entries(PIECES)
    print(f"chest: {sum(len(e[2]) // 3 for e in parts)} triangles in the game")
    pack.write({"chest": parts}, drop=("chest",))
