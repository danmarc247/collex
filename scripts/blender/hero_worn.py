"""What only the portrait shows: years of work. The picture is large there and lit by one hard lamp, so the materials
must lie further apart than in play: pale chipped shells, dark matt cloth, metal rubbed bright on its edges, dirt in every
seam and one clean black mirror.
"""
import numpy as np

from hero_kit import smooth
from hero_paint import INK, PAINTS, PRIMER, STEEL, noise

# Share of its brightness that each cloth keeps.
CLOTH = {"suit": 0.5, "suit_quilt": 0.56, "vest": 0.6, "cloth": 0.58, "leather": 0.7, "rubber": 0.7, "crimson_dull": 0.8, "lining": 0.85}
SHELLS = ("enamel", "crimson", "gloss")


def worked_in(part, p, e, seam, col, rough, metal, light):
    """`e`: millimetres to the rim of the part. `seam`: how much of a gap a place is. Gives colour, roughness, metal."""
    paint, dark = part.paint, light < 0.5
    big, mid, fine = noise(p, 120, 41), noise(p, 17, 43), noise(p, 4.2, 47, 2)
    patchy = mid * 0.6 + fine * 0.4
    if paint == "glass":
        return np.tile(INK * 0.25, (len(e), 1)), np.full(len(e), 0.07), metal * 0
    kind = PAINTS[paint][4]
    if paint in CLOTH:
        fold = 1 - smooth(1.0, 6.0, e)
        # Rubbed folds keep their pale edge; only the face of the cloth goes dark.
        col = col * (CLOTH[paint] + (0.95 - CLOTH[paint]) * fold * smooth(0.45, 0.7, patchy))[:, None]
        rough = np.maximum(rough, 0.84)
    if paint in SHELLS:
        # Paint has come off along the rims, in bites: dark primer around, bare steel in the middle.
        bite = smooth(0.0, 0.06, patchy + (big - 0.5) * 0.34 - 0.5 - e / 26)
        core = smooth(0.0, 0.05, patchy + (big - 0.5) * 0.34 - 0.57 - e / 18)
        col = col + (PRIMER * 0.8 - col) * (bite * dark)[:, None]
        col = col + (STEEL * 1.05 - col) * (core * dark)[:, None]
        metal = np.maximum(metal, core * dark)
        rough = rough + (0.42 - rough) * np.maximum(bite, core) * dark
    if kind in ("metal", "lacquer") and paint not in SHELLS:
        # The faces are a shade paler than in play, or the hard lamp shows them like cloth.
        if kind == "lacquer":
            col = col * 1.7
        rub = (1 - smooth(1.6, 6.5, e)) * smooth(0.3, 0.5, patchy) * dark
        col = col + (STEEL * 1.35 - col) * (rub * 0.9)[:, None]
        metal = metal + (1 - metal) * rub
        rough = rough + (0.24 - rough) * rub
        if kind == "metal":
            col = col * (1 - 0.35 * smooth(3, 14, e) * dark)[:, None]
    # Dirt: solid in the gaps, thin beside them, running down from them.
    streak = noise(p * (1, 0.07, 1), 9, 53, 2)
    beside = smooth(0.02, 0.4, seam)
    dirt = np.maximum(beside * 0.95, (1 - smooth(0.5, 7, e)) * smooth(0.5, 0.75, big * 0.5 + fine * 0.5) * 0.5)
    dirt = np.maximum(dirt, smooth(0.62, 0.9, streak * 0.7 + big * 0.34) * (0.5 if paint in SHELLS else 0.3)) * dark
    col = col + (INK * 0.8 - col) * dirt[:, None]
    rough = rough + (0.85 - rough) * np.where(dirt > 0.3, dirt, 0)
    metal = metal * (1 - 0.8 * dirt)
    return np.clip(col, 0, 1), np.clip(rough, 0.05, 0.95), np.clip(metal, 0, 1)
