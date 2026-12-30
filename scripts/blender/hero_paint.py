"""Paints of K-04 and how they age. Colours come from the main palette (zonePalettes.ts), lighter or darker; crimson, its
dark lining and the cyan signal are the ones K-04 always had. Wear shows dark primer, then bare steel; dirt is ink.
"""
import numpy as np

from hero_kit import smooth
from hero_mesh import displaced

# colour, roughness, metal, light, how it wears: lacquer chips, metal polishes, cloth fades, none stays
PAINTS = {
    "enamel": (0xE6E8EC, 0.13, 0.0, 0, "lacquer"),
    "crimson": (0x86182A, 0.14, 0.0, 0, "lacquer"),
    # Polished dark shell: mirrors the lamps (lampBars.ts), with enough colour of its own not to turn black.
    "gloss": (0x3B4046, 0.13, 0.0, 0, "lacquer"),
    "crimson_dull": (0x5A1420, 0.45, 0.0, 0, "cloth"),
    "lining": (0x58141F, 0.62, 0.0, 0, "cloth"),
    "carapace": (0x4A5157, 0.38, 0.3, 0, "lacquer"),
    "carapace2": (0x636B74, 0.44, 0.35, 0, "lacquer"),
    "steel": (0x9AA3AB, 0.3, 1.0, 0, "metal"),
    "steel_dark": (0x6B727A, 0.34, 0.9, 0, "metal"),
    "bronze": (0xA08C70, 0.33, 1.0, 0, "metal"),
    "suit": (0x33363B, 0.66, 0.0, 0, "cloth"),
    "vest": (0x505861, 0.8, 0.0, 0, "cloth"),
    "suit_quilt": (0x3E434A, 0.7, 0.0, 0, "cloth"),
    "cloth": (0x474B51, 0.86, 0.0, 0, "cloth"),
    "leather": (0x2B2C31, 0.42, 0.0, 0, "cloth"),
    "rubber": (0x1E2024, 0.46, 0.0, 0, "cloth"),
    "ink": (0x101215, 0.42, 0.2, 0, "none"),
    "gap": (0x0C0D0F, 0.75, 0.0, 0, "none"),
    "glass": (0x07090C, 0.07, 0.35, 0, "glass"),
    "ice": (0x18E0D0, 0.25, 0.0, 1, "none"),
    # Light strips: dark teal glass when they are off.
    "strip": (0x0D4A46, 0.3, 0.0, 1, "none"),
}


def linear(code):
    c = np.array([code >> 16 & 255, code >> 8 & 255, code & 255]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# Shells that shall show one clean streak: hardly any relief, dirt only in dull patches.
POLISHED = ("enamel", "crimson", "gloss")

INK, STEEL, PRIMER = linear(0x111214), linear(0x9AA3AB), linear(0x22252A)


def noise(p, scale, seed, octaves=3):
    """Value noise, 0 to 1, about 0.5; `scale` is the size of its largest spots in millimetres."""
    out, total, amp = np.zeros(len(p), np.float32), 0.0, 1.0
    for o in range(octaves):
        q = (p / scale * 2**o + 17.3 * (seed + o)).astype(np.float32)
        i = np.floor(q).astype(np.int64)
        f = q - i
        f = f * f * (3 - 2 * f)
        n = np.zeros(len(p), np.float32)
        for k in range(8):
            d = (k & 1, k >> 1 & 1, k >> 2)
            h = (i[:, 0] + d[0]) * 73856093 ^ (i[:, 1] + d[1]) * 19349663 ^ (i[:, 2] + d[2]) * 83492791 ^ (seed * 2654435761)
            h = (h ^ h >> 13) * 1274126177 & 0xFFFFFFFF
            w = np.prod([f[:, a] if d[a] else 1 - f[:, a] for a in range(3)], 0)
            n += w * ((h ^ h >> 16) & 0xFFFF) / 65535
        out += amp * n
        total += amp
        amp *= 0.55
    return np.clip((out / total - 0.5) * 1.7 + 0.5, 0, 1)


def scores(part, a, b, rng):
    """Fine scratches: short straight cuts in all directions, denser near one place."""
    c = np.zeros(len(a), np.float32)
    count = int(np.clip(part.wide * part.long / 900, 3, 46))
    for _ in range(count):
        x, y = rng.uniform(-0.5, 0.5) * part.wide, rng.uniform(0, 1) * part.long
        t, n = rng.uniform(0, np.pi), rng.uniform(5, 38) ** 1.0
        near = np.flatnonzero((np.abs(a - x) < n + 1) & (np.abs(b - y) < n + 1))
        if not len(near):
            continue
        q, r = a[near] - x, b[near] - y
        s, d = q * np.cos(t) + r * np.sin(t), np.abs(-q * np.sin(t) + r * np.cos(t) + 0.004 * q * r / n)
        c[near] = np.maximum(c[near], rng.uniform(0.35, 1) * (1 - smooth(0.15, 0.55, d)) * (1 - smooth(n * 0.5, n, np.abs(s))))
    return c


def age(part, u, v, p, seed):
    """Everything a place of the map needs: height, colour, roughness, metal, light."""
    h, coats, a, b, e = displaced(part, u, v)
    n = len(u)
    rng = np.random.default_rng(seed)
    base = PAINTS[part.paint]
    col = np.tile(linear(base[0]), (n, 1))
    rough, metal, light = (np.full(n, base[k], float) for k in (1, 2, 3))
    kind = {k: np.full(n, float(base[4] == k)) for k in ("lacquer", "metal", "cloth", "glass")}
    seam = np.zeros(n)
    for name, c in coats:
        q = PAINTS[name]
        c = np.clip(c, 0, 1)
        col += (linear(q[0]) - col) * c[:, None]
        rough += (q[1] - rough) * c
        metal += (q[2] - metal) * c
        light += (q[3] - light) * c
        for k in kind:
            kind[k] += (float(q[4] == k) - kind[k]) * c
        if name == "gap":
            seam = np.maximum(seam, c)
    big, mid, fine = noise(p, 95, 3), noise(p, 21, 7), noise(p, 5.5, 11, 2)
    # Chips eat inwards from the rim and open in a few spots of the face.
    reach = e / 7.5
    chip = smooth(0.0, 0.1, (mid * 0.62 + fine * 0.38) - 0.5 - reach * 0.36 + (big - 0.5) * 0.3)
    chip = np.maximum(chip, smooth(0.0, 0.05, mid * 0.6 + fine * 0.4 - 0.835 + (big - 0.5) * 0.2))
    halo = smooth(-0.07, 0.03, (mid * 0.62 + fine * 0.38) - 0.5 - reach * 0.36 + (big - 0.5) * 0.3)
    cuts = scores(part, a, b, rng)
    cut = np.clip(np.maximum(chip, cuts * 0.9), 0, 1) * kind["lacquer"]
    core = smooth(0.5, 0.9, chip) * smooth(0.42, 0.6, fine)
    col += (PRIMER * (0.8 + 0.6 * fine)[:, None] - col) * (np.maximum(halo * 0.45, cut) * kind["lacquer"])[:, None]
    bare = np.maximum(core, cuts * 0.55 * (part.paint not in ("enamel",))) * kind["lacquer"]
    col += (STEEL * 0.85 - col) * bare[:, None]
    metal += (1 - metal) * bare
    rough += (0.46 - rough) * np.maximum(cut * 0.8, bare)
    calm = 0.35 if part.paint in POLISHED else 1.0
    h = h - (0.28 * chip * kind["lacquer"] + 0.12 * cuts * (kind["lacquer"] + kind["metal"])) * calm
    # Metal is rubbed bright at its rim and dull in patches. Cloth fades on its folds.
    rub = kind["metal"] * (1 - smooth(0, 6, e)) * smooth(0.35, 0.6, mid)
    col *= (1 + rub * 0.5 + kind["metal"] * (big - 0.5) * 0.5 + kind["cloth"] * (mid - 0.5) * 0.7 + kind["lacquer"] * (big - 0.5) * 0.16)[:, None]
    # The rim of cloth and rubber is rubbed pale, in patches; that draws the shape from afar.
    worn = kind["cloth"] * (1 - smooth(1.5, 8, e)) * smooth(0.36, 0.62, mid * 0.7 + fine * 0.3)
    col += (STEEL * 0.62 - col) * (worn * 0.62)[:, None]
    rough += kind["metal"] * ((mid - 0.5) * 0.24 - rub * 0.1) + kind["cloth"] * (mid - 0.5) * 0.16 + kind["lacquer"] * ((mid - 0.5) * 0.16 + (big - 0.5) * 0.1) * calm
    rough += kind["glass"] * (smooth(0.6, 0.85, mid) * 0.09 + cuts * 0.2)
    # Rain draws dirt down from seams; dust climbs the boots; hollows keep it.
    run = noise(p * (1, 0.09, 1), 13, 19, 2)
    dirt = smooth(0.55, 0.95, run * 0.62 + big * 0.42) * 0.5
    dirt = np.maximum(dirt, (1 - smooth(1, 9, e)) * smooth(0.35, 0.8, fine * 0.5 + mid * 0.5) * 0.42)
    street = (1 - smooth(40, 330, p[:, 1])) * smooth(0.25, 0.75, mid * 0.6 + fine * 0.4)
    dirt = np.clip(np.maximum(dirt, street * 0.72), 0, 1) * (1 - kind["glass"] * 0.8) * (light < 0.5)
    pale = col.mean(1)
    dust = INK + (STEEL * 0.22 - INK) * (smooth(0.02, 0.06, pale) < 0.5)[:, None]
    col += (dust - col) * (dirt * np.where(pale > 0.3, 0.62, 0.5))[:, None]
    dull = dirt if calm == 1.0 else smooth(0.3, 0.62, dirt)
    rough += (0.8 - rough) * dull * 0.7
    metal *= 1 - 0.6 * dirt
    return h, col, np.clip(rough, 0.05, 0.95), np.clip(metal, 0, 1), light, seam


def plain(part):
    """The paint without age, for the few users of the figure that have no map."""
    q = PAINTS[part.paint]
    return [*linear(q[0]), q[1], q[2], q[3]]
