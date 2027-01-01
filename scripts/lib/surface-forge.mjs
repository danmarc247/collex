/**
 * Tools for surface sets that are computed instead of photographed: a colour map, an OpenGL normal map and an
 * ORM map (R occlusion, G roughness, B metalness), 1024 x 1024 WebP each by default. Same script, same bytes.
 *
 * Positions `u`, `v` run from 0 to 1 over one repeat: u to the right, v down the picture. Every noise, cell and
 * stamp here wraps at the edges, so a surface built only from them has no seam. A pattern of your own must
 * repeat after exactly 1 as well.
 *
 *   const r = rngFrom('my_set');
 *   const grain = tileFbm(r, 8, 4);
 *   const height = new Plane().fill((u, v) => grain(u, v) * 0.004);           // metres
 *   await writeSurface('my_set', { tile: 3, height, color: (u, v, i) => [r, g, b], rough, metal });
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/** Pixels along one side of every map. */
export const SIZE = 1024;
const OUT = path.resolve(import.meta.dirname, '../../public/assets/textures');

/** Random numbers from 0 to 1 that depend only on the text. */
export function rngFrom(text) {
  let s = 2166136261;
  for (const ch of text) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = (v, n) => ((v % n) + n) % n;
/** Linear light from an sRGB hex number, as [r, g, b]. */
export const linear = (hex) =>
  [16, 8, 0].map((shift) => {
    const c = ((hex >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

/** Smooth noise from 0 to 1 with `nx` x `ny` cells in one repeat. */
export function tileNoise(r, nx, ny = nx) {
  const g = Float32Array.from({ length: nx * ny }, () => r());
  const at = (x, y) => g[wrap(y, ny) * nx + wrap(x, nx)];
  return (u, v) => {
    const x = u * nx;
    const y = v * ny;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const a = smooth(0, 1, x - i);
    const b = smooth(0, 1, y - j);
    return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b);
  };
}
/** Several sizes of noise on top of each other, 0 to 1; each is twice as fine and half as strong. */
export function tileFbm(r, nx, octaves = 4, ny = nx) {
  const n = Array.from({ length: octaves }, (_, k) => tileNoise(r, nx << k, ny << k));
  const total = 2 - 2 ** (1 - octaves);
  return (u, v) => n.reduce((sum, f, k) => sum + f(u, v) * 0.5 ** k, 0) / total;
}
/**
 * Cells around `nx` x `ny` scattered points. Gives the distance to the nearest (`a`) and second nearest (`b`)
 * point in cell sizes, a random `id` from 0 to 1 per cell and the way `dx`, `dy` from the point.
 */
export function tileCells(r, nx, ny = nx, jitter = 0.8) {
  const margin = (1 - jitter) / 2;
  const pts = Array.from({ length: nx * ny }, () => [margin + r() * jitter, margin + r() * jitter, r()]);
  return (u, v) => {
    const x = u * nx;
    const y = v * ny;
    const out = { a: 9, b: 9, id: 0, dx: 0, dy: 0 };
    for (let j = Math.floor(y) - 2; j <= Math.floor(y) + 2; j++)
      for (let i = Math.floor(x) - 2; i <= Math.floor(x) + 2; i++) {
        const p = pts[wrap(j, ny) * nx + wrap(i, nx)];
        const dx = x - i - p[0];
        const dy = y - j - p[1];
        const d = Math.hypot(dx, dy);
        if (d < out.a) Object.assign(out, { b: out.a, a: d, id: p[2], dx, dy });
        else if (d < out.b) out.b = d;
      }
    return out;
  };
}

/** One number per pixel. */
export class Plane {
  constructor(size = SIZE) {
    this.size = size;
    this.px = new Float32Array(size * size);
  }
  /** Sets every pixel to `f(u, v, i)`. */
  fill(f) {
    const s = this.size;
    for (let j = 0, i = 0; j < s; j++)
      for (let k = 0; k < s; k++, i++) this.px[i] = f((k + 0.5) / s, (j + 0.5) / s, i);
    return this;
  }
  /**
   * Changes the pixels within `radius` of (u, v), across the edges too: `f(du, dv, old)` gives the new value.
   * All lengths are parts of one repeat.
   */
  stamp(u, v, radius, f) {
    const s = this.size;
    const at = (c) => Math.floor(c * s);
    for (let j = at(v - radius); j <= at(v + radius); j++)
      for (let k = at(u - radius); k <= at(u + radius); k++) {
        const i = wrap(j, s) * s + wrap(k, s);
        this.px[i] = f((k + 0.5) / s - u, (j + 0.5) / s - v, this.px[i]);
      }
    return this;
  }
  /** Average over a square of 2 x `reach` + 1 pixels, across the edges. */
  blurred(reach) {
    const s = this.size;
    const pass = (src, step, line) => {
      const out = new Float32Array(src.length);
      const n = 2 * reach + 1;
      for (let l = 0; l < s; l++) {
        const at = (k) => src[l * line + wrap(k, s) * step];
        let sum = 0;
        for (let k = -reach; k <= reach; k++) sum += at(k);
        for (let k = 0; k < s; k++) {
          out[l * line + k * step] = sum / n;
          sum += at(k + reach + 1) - at(k - reach);
        }
      }
      return out;
    };
    const out = new Plane(s);
    out.px = pass(pass(this.px, 1, s), s, 1);
    return out;
  }
}

/** OpenGL normal map (green points up the picture) of a height in metres over `tile` metres. */
export function normalOf(height, tile) {
  const s = height.size;
  const out = Buffer.alloc(s * s * 3);
  const h = height.px;
  const k = s / tile / 2;
  for (let j = 0, i = 0; j < s; j++)
    for (let x = 0; x < s; x++, i++) {
      const nx = (h[j * s + wrap(x - 1, s)] - h[j * s + wrap(x + 1, s)]) * k;
      const ny = (h[wrap(j + 1, s) * s + x] - h[wrap(j - 1, s) * s + x]) * k;
      const len = Math.hypot(nx, ny, 1);
      out[i * 3] = Math.round((nx / len / 2 + 0.5) * 255);
      out[i * 3 + 1] = Math.round((ny / len / 2 + 0.5) * 255);
      out[i * 3 + 2] = Math.round((1 / len / 2 + 0.5) * 255);
    }
  return out;
}
/** Occlusion from 0 to 1: pixels that lie lower than their surroundings are darker. `depth` in metres is full shade. */
export function occlusionOf(height, depth, reach = Math.round((14 * height.size) / SIZE)) {
  const near = height.blurred(reach >> 1);
  const far = height.blurred(reach * 2);
  return new Plane(height.size).fill((_u, _v, i) => {
    const below = Math.max(near.px[i] - height.px[i], 0) * 0.6 + Math.max(far.px[i] - height.px[i], 0) * 0.4;
    return 1 - 0.85 * smooth(0, depth, below);
  });
}

const encode = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/**
 * Writes `<id>_color`, `<id>_normal` and `<id>_orm` and prints the lines for `src/engine/assets/manifest.ts`
 * and the mean colour for the floor table.
 *
 * `color(u, v, i)` gives linear light as [r, g, b]; `rough` and `metal` give 0 to 1. Occlusion comes from the
 * height unless `occlusion` is given. `height` is a Plane in metres, `tile` the metres of one repeat.
 */
export async function writeSurface(
  id,
  { tile, height, color, rough, metal = () => 0, occlusion, out = OUT, size = height.size },
) {
  const n = size * size;
  const ao = occlusion ?? occlusionOf(height, 0.01);
  const rgb = Buffer.alloc(n * 3);
  const orm = Buffer.alloc(n * 3);
  for (let j = 0, i = 0; j < size; j++)
    for (let k = 0; k < size; k++, i++) {
      const u = (k + 0.5) / size;
      const v = (j + 0.5) / size;
      const c = color(u, v, i);
      for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] = Math.round(encode(clamp(c[ch])) * 255);
      orm[i * 3] = Math.round(clamp(ao.px[i]) * 255);
      orm[i * 3 + 1] = Math.round(clamp(rough(u, v, i)) * 255);
      orm[i * 3 + 2] = Math.round(clamp(metal(u, v, i)) * 255);
    }
  fs.mkdirSync(out, { recursive: true });
  let bytes = 0;
  for (const [name, data, quality] of [
    ['color', rgb, 84],
    ['normal', normalOf(height, tile), 88],
    ['orm', orm, 82],
  ]) {
    const file = path.join(out, `${id}_${name}.webp`);
    await sharp(data, { raw: { width: size, height: size, channels: 3 } })
      .webp({ quality, effort: 5, smartSubsample: true })
      .toFile(file);
    bytes += fs.statSync(file).size;
  }
  const mean = await meanOf(path.join(out, `${id}_color.webp`));
  console.log(`${id}: ${(bytes / 1024).toFixed(0)} kB
  manifest.ts      bytes: ${bytes}, tile: ${tile}
  floorSurfaces.ts ${id}: { tile: ${tile}, mean: [${mean.map((c) => +c.toFixed(4)).join(', ')}] }`);
  return { bytes, mean };
}

/** Mean colour of a picture file in linear light. */
export async function meanOf(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const c = data[i] / 255;
    sum[i % 3] += c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }
  return sum.map((s) => s / (info.width * info.height));
}
/**
 * How visible the seam of a tiling picture (file or buffer) is: the mean step across the outer edges divided by
 * the mean step between neighbours inside. About 1 means no seam.
 */
export async function seamOf(picture) {
  const { data, info } = await sharp(picture).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const at = (x, y, c) => data[(y * w + x) * 3 + c];
  let edge = 0;
  let inside = 0;
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < h; y++) edge += Math.abs(at(0, y, c) - at(w - 1, y, c)) / h;
    for (let x = 0; x < w; x++) edge += Math.abs(at(x, 0, c) - at(x, h - 1, c)) / w;
    // The same number of steps in both directions, on lines that are borders of coding blocks as the edges are.
    for (let k = 1; k < 16; k++) {
      const x = Math.round((k * w) / 16);
      const y = Math.round((k * h) / 16);
      for (let j = 0; j < h; j++) inside += Math.abs(at(x, j, c) - at(x - 1, j, c)) / h / 15;
      for (let i = 0; i < w; i++) inside += Math.abs(at(i, y, c) - at(i, y - 1, c)) / w / 15;
    }
  }
  return edge / inside;
}
