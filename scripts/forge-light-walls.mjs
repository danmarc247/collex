/**
 * Paints the seven murals of the light walls (openspec landmark-light-walls) into public/assets/murals/.
 * Every pixel is computed here; no outside material is used. Same script, same bytes.
 *
 *   node scripts/forge-light-walls.mjs [name ...]
 *
 * A mural is 1024 x 1024 and stands for about 12 x 6 m, so one pixel is twice as wide as it is high.
 * Colours are linear light; the game mixes half of the tileset's tint into them. `cascade` and
 * `slag_ridges` repeat from top to bottom, because they scroll.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve(import.meta.dirname, '../public/assets/murals');
const N = 1024;
const W = 12;
const H = 6;

function rngFrom(text) {
  let s = 2166136261;
  for (const ch of text) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (v, n) => ((v % n) + n) % n;

/** Value noise in metres; `py` cells from top to bottom, then it repeats. */
function noise(r, px, py) {
  const g = Array.from({ length: px * py }, () => r());
  const at = (x, y) => g[wrap(y, py) * px + wrap(x, px)];
  return (x, y) => {
    const u = (x / W) * px;
    const v = (y / H) * py;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = smooth(0, 1, u - i);
    const b = smooth(0, 1, v - j);
    return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b);
  };
}
/** Several sizes of noise on top of each other, 0 to 1. */
function layered(r, px, py, octaves = 4) {
  const n = Array.from({ length: octaves }, (_, k) => noise(r, px << k, py << k));
  const total = 2 - 2 ** (1 - octaves);
  return (x, y) => n.reduce((sum, f, k) => sum + f(x, y) * 0.5 ** k, 0) / total;
}

class Canvas {
  px = new Float32Array(N * N * 3);
  /** Calls `f(x, y)` in metres for every pixel; it returns [r, g, b]. */
  fill(f) {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) this.px.set(f(((i + 0.5) / N) * W, ((j + 0.5) / N) * H), (j * N + i) * 3);
    return this;
  }
  /** Adds light (or, with `over`, covers) inside a box around (x, y); `f(dx, dy)` is the strength. */
  stamp(x, y, rx, ry, color, f, over = false) {
    const i0 = Math.floor(((x - rx) / W) * N);
    const i1 = Math.ceil(((x + rx) / W) * N);
    const j0 = Math.floor(((y - ry) / H) * N);
    const j1 = Math.ceil(((y + ry) / H) * N);
    for (let j = j0; j <= j1; j++)
      for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const a = f(((i + 0.5) / N) * W - x, ((j + 0.5) / N) * H - y);
        if (a <= 0) continue;
        const o = (wrap(j, N) * N + i) * 3;
        for (let c = 0; c < 3; c++)
          this.px[o + c] = over ? mix(this.px[o + c], color[c], a) : this.px[o + c] + color[c] * a;
      }
  }
  async save(name) {
    const out = Buffer.alloc(N * N * 3);
    for (let i = 0; i < out.length; i++) {
      const v = clamp(this.px[i]);
      out[i] = Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
    }
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, `${name}.webp`);
    await sharp(out, { raw: { width: N, height: N, channels: 3 } })
      .webp({ quality: 84, effort: 5 })
      .toFile(file);
    console.log(`${name}.webp ${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
  }
}
const grey = (v) => [v, v, v];
/** Distances to the nearest and second nearest point of a jittered grid, repeating at the edges. */
function cells(r, nx, ny) {
  const pts = Array.from({ length: nx * ny }, () => [0.1 + r() * 0.8, 0.1 + r() * 0.8, r()]);
  return (x, y) => {
    const u = (x / W) * nx;
    const v = (y / H) * ny;
    let a = 9;
    let b = 9;
    let id = 0;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++)
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
        const p = pts[wrap(j, ny) * nx + wrap(i, nx)];
        const d = Math.hypot(i + p[0] - u, j + p[1] - v);
        if (d < a) {
          b = a;
          a = d;
          id = p[2];
        } else if (d < b) b = d;
      }
    return { a, b, id };
  };
}
const dot = (radius) => (dx, dy) => 1 - smooth(radius * 0.72, radius, Math.hypot(dx, dy));

const MURALS = {
  /** Pale field with soft level bands and four dark slabs; the game draws the fine lines over it. */
  signal_bands(r) {
    const drift = noise(r, 5, 9);
    const fine = noise(r, 96, 3);
    const band = (y, k) => 0.5 + 0.5 * Math.sin(y * 2.9 + k + 1.1 * Math.sin(y * 1.27 + k));
    return new Canvas().fill((x, y) => {
      const field = 0.55 + 0.45 * smooth(0.1, 0.75, band(y, 0.4) * 0.7 + drift(x, y) * 0.45);
      const s = wrap(x, 3);
      const slab = s > 0.85 && s < 2.15 && y > 1.05 && y < 4.85;
      const v = slab ? 0.1 + 0.42 * smooth(0.25, 0.85, band(y, 2.6)) : field;
      return grey(v * (0.86 + 0.14 * fine(x, y)));
    });
  },
  /** Threads of falling light with drifts of petals. */
  cascade(r) {
    const c = new Canvas();
    const thick = noise(r, 9, 1);
    const veil = layered(r, 6, 3, 3);
    c.fill((x, y) => {
      const v = 0.03 + 0.1 * veil(x, y) * thick(x, 0);
      return [v * 0.35, v * 0.95, v * 1.2];
    });
    for (let k = 0; k < 560; k++) {
      const x = r() * W;
      if (thick(x, 0) < r() * 0.85) continue;
      const long = 1 + r() * 2.6;
      const y = r() * H;
      const light = 0.12 + 0.75 * r() ** 2;
      const w = 0.012 + 0.02 * r();
      const hue = r();
      const colour = [light * mix(0.35, 0.95, hue ** 3), light, light * mix(1.05, 0.95, hue)];
      c.stamp(x, y, w * 2, long, colour, (dx, dy) => {
        const t = (dy + long) / (2 * long);
        return Math.max(0, 1 - Math.abs(dx) / (w * 2)) * t * t * (1 - smooth(0.96, 1, t));
      });
    }
    const drifts = Array.from({ length: 6 }, (_, k) => [
      k * 2.1 + r() * 1.2,
      r() * H,
      0.5 + r() * 0.7,
      0.9 + r(),
    ]);
    for (let k = 0; k < 1700; k++) {
      const [cx, cy, sx, sy] = drifts[k % drifts.length];
      const spread = () => (r() + r() + r() - 1.5) * 1.5;
      const pick = r();
      const l = 0.35 + 0.65 * r();
      const colour =
        pick < 0.6 ? [l, l * 0.42, l * 0.78] : pick < 0.82 ? [l, l * 0.82, l * 0.3] : [l * 0.9, l, l];
      const s = 0.02 + 0.06 * r() ** 2;
      c.stamp(cx + spread() * sx, cy + spread() * sy, s, s, colour, dot(s), true);
    }
    return c;
  },
  /** A dense field of small round petals, thinning out into dark openings. */
  petal_field(r) {
    const c = new Canvas();
    const open = layered(r, 5, 3, 3);
    const warm = layered(r, 4, 3, 2);
    c.fill((x, y) => {
      const v = 0.05 * smooth(0.2, 0.5, open(x, y));
      return [v, v * 0.9, v * 2.4];
    });
    for (let k = 0; k < 15000; k++) {
      const x = r() * W;
      const y = r() * H;
      const here = smooth(0.27, 0.46, open(x, y));
      if (r() > here) continue;
      const l = (0.25 + 0.75 * r()) * (0.45 + 0.55 * here);
      const pick = r() * 0.7 + warm(x, y) * 0.6;
      const colour =
        pick < 0.42
          ? [l * 0.2, l * 0.3, l]
          : pick < 0.72
            ? [l * 0.72, l * 0.55, l]
            : pick < 1.02
              ? [l * 0.95, l * 0.62, l * 0.95]
              : [l, l * 0.92, l * 0.72];
      const s = 0.025 + 0.055 * r() ** 1.6;
      c.stamp(x, y, s, s, colour, dot(s), true);
    }
    return c;
  },
  /** Cells of pale light held by a net of bright threads. */
  cell_lattice(r) {
    const big = cells(r, 11, 6);
    const small = cells(r, 34, 17);
    const bend = layered(r, 5, 3, 3);
    return new Canvas().fill((x, y) => {
      const b = bend(x, y) - 0.5;
      const p = big(x + b * 0.9, y + b * 0.7);
      const q = small(x - b * 0.5, y + b * 0.4);
      const thread = 1 - smooth(0.012, 0.06, p.b - p.a);
      const halo = 1 - smooth(0, 0.34, p.b - p.a);
      const veins = 1 - smooth(0.02, 0.13, q.b - q.a);
      const lit = 0.05 + 0.5 * p.id ** 2.2;
      const v =
        lit * (1 - 0.45 * smooth(0, 0.7, p.a)) + 0.14 * veins * (0.4 + p.id) + 0.22 * halo + 0.9 * thread;
      return [v * 0.88, v * 0.97, v * 1.04];
    });
  },
  /** Survey drawing: rings, spokes and marks in thin pale lines on a dark sheet. */
  survey_arcs(r) {
    const paper = layered(r, 8, 4, 4);
    const wash = layered(r, 3, 2, 2);
    const hubs = [
      { x: 3.6, y: 3.3, n: 13, step: 0.36, spokes: 24 },
      { x: 9.3, y: 1.9, n: 9, step: 0.31, spokes: 12 },
      { x: 7.4, y: 5.4, n: 6, step: 0.27, spokes: 8 },
    ].map((h) => ({
      ...h,
      rings: Array.from({ length: h.n }, (_, k) => ({
        r: (k + 1) * h.step,
        w: k % 4 === 3 ? 0.035 : 0.014,
        from: r() * Math.PI * 2,
        span: Math.PI * (0.7 + 1.4 * r()),
        dash: r() < 0.3 ? 40 + Math.floor(r() * 60) : 0,
      })),
    }));
    const c = new Canvas().fill((x, y) => {
      const sheet = 0.045 + 0.1 * smooth(0.35, 0.75, wash(x, y)) + 0.05 * paper(x, y);
      let ink = 0;
      for (const h of hubs) {
        const d = Math.hypot(x - h.x, y - h.y);
        const a = wrap(Math.atan2(y - h.y, x - h.x), Math.PI * 2);
        const reach = h.n * h.step;
        for (const q of h.rings) {
          if (wrap(a - q.from, Math.PI * 2) > q.span) continue;
          if (q.dash && Math.floor((a / (Math.PI * 2)) * q.dash) % 2) continue;
          ink = Math.max(ink, 1 - smooth(q.w * 0.5, q.w, Math.abs(d - q.r)));
        }
        const spoke =
          Math.abs(wrap((a / (Math.PI * 2)) * h.spokes + 0.5, 1) - 0.5) * ((Math.PI * 2) / h.spokes) * d;
        if (d > h.step && d < reach) ink = Math.max(ink, 0.55 * (1 - smooth(0.006, 0.016, spoke)));
        const tick = Math.abs(wrap((a / (Math.PI * 2)) * 72 + 0.5, 1) - 0.5) * ((Math.PI * 2) / 72) * d;
        if (Math.abs(d - reach - 0.09) < 0.07) ink = Math.max(ink, 1 - smooth(0.012, 0.024, tick));
        ink = Math.max(ink, 1 - smooth(0.05, 0.07, d));
      }
      for (const [x0, y0, x1, y1] of [
        [3.6, 3.3, 9.3, 1.9],
        [9.3, 1.9, 7.4, 5.4],
        [7.4, 5.4, 3.6, 3.3],
      ]) {
        const long = Math.hypot(x1 - x0, y1 - y0);
        const off = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / long;
        ink = Math.max(ink, 0.8 * (1 - smooth(0.012, 0.024, off)));
      }
      const v = sheet + ink * (0.75 + 0.3 * paper(x, y));
      return [v * 0.86, v * 0.96, v * 1.05];
    });
    return c;
  },
  /** Folded glowing ridges, like cooling slag; repeats from top to bottom. */
  slag_ridges(r) {
    const a = layered(r, 5, 3, 4);
    const b = layered(r, 4, 2, 3);
    const grain = noise(r, 180, 90);
    return new Canvas().fill((x, y) => {
      const f = a(x, y) * 5.4 + b(x, y) * 3.1;
      const crest = 1 - Math.abs(wrap(f, 1) * 2 - 1);
      const heat = smooth(0.32, 0.72, b(x, y));
      const edge = smooth(0.82, 0.99, crest);
      const v = 0.02 + crest ** 3 * 0.3 * heat + edge * (0.2 + 0.8 * heat) + 0.05 * grain(x, y) * crest;
      return [v * 1.1, v * (0.42 + 0.4 * edge * heat), v * (0.16 + 0.34 * edge * heat)];
    });
  },
  /** Even white light with the grain of cut stone; the game divides it into three. */
  pale_grain(r) {
    const bend = layered(r, 4, 3, 3);
    const dust = noise(r, 340, 170);
    return new Canvas().fill((x, y) => {
      const panel = wrap(x, 4) - 2;
      const d = Math.hypot(panel * 0.8, y - 7.2) + bend(x, y) * 0.8;
      const grain = 0.5 + 0.5 * Math.sin(d * 17);
      const fall = smooth(6.6, 1.2, y) * 0.35 + 0.62;
      const sides = 1 - 0.3 * smooth(1.1, 1.95, Math.abs(panel));
      const v = fall * sides * (1 - 0.34 * smooth(0.55, 1, grain)) * (0.93 + 0.07 * dust(x, y));
      return [v * 0.97, v * 0.985, v];
    });
  },
};

const wanted = process.argv.slice(2);
for (const name of wanted.length ? wanted : Object.keys(MURALS)) {
  const paint = MURALS[name];
  if (!paint) throw new Error(`Unknown mural ${name}: ${Object.keys(MURALS).join(', ')}`);
  await paint(rngFrom(name)).save(name);
}
