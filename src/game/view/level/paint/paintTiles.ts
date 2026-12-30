/**
 * Tiled store of the floor paint: colour in RGB, signed distance to the outline in A.
 *
 * The level is cut into square tiles, each one layer of an array texture. Neighbours share a border of
 * one texel on each side, so linear filtering never shows a seam. Only touched tiles upload.
 * Distance is stored as `0.5 + metres / (2 * PAINT_EDGE)`, clamped: the shader finds the outline at 0.5
 * and knows how far away it is, whatever the texture density. No DOM, no three.js.
 */
import type { PaintShape } from './paintShapes';

/** Distances up to this far from the outline (metres) are stored; farther ones are clamped. */
export const PAINT_EDGE = 0.25;
export const TILE_TEXELS = 256;
/** Texels of a tile that belong to it alone. */
export const TILE_INNER = TILE_TEXELS - 2;
const TILE_BYTES = TILE_TEXELS * TILE_TEXELS * 4;

export interface Stamp {
  shape: PaintShape;
  x: number;
  z: number;
  /** Metres per shape unit. */
  scale: number;
  /** Direction of the shape's x axis, from world x towards world z. */
  angle: number;
  color: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : Math.min(v, 1));
const encode = (metres: number) => Math.round(clamp01(0.5 + metres / (2 * PAINT_EDGE)) * 255);

/** First and last step at which `from + by * step` lies in 0..end. */
const enters = (from: number, by: number, end: number) =>
  Math.abs(by) < 1e-9 ? (from >= 0 && from < end ? -1e9 : 1e9) : Math.ceil(((by > 0 ? 0 : end) - from) / by);
const leaves = (from: number, by: number, end: number) =>
  Math.abs(by) < 1e-9 ? (from >= 0 && from < end ? 1e9 : -1e9) : Math.floor(((by > 0 ? end : 0) - from) / by);

export class PaintTiles {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint8Array;
  /** Touched tiles in the order they were first touched. */
  readonly dirty = new Set<number>();

  constructor(
    w: number,
    h: number,
    readonly ppm: number,
  ) {
    this.cols = Math.max(1, Math.ceil((w * ppm) / TILE_INNER));
    this.rows = Math.max(1, Math.ceil((h * ppm) / TILE_INNER));
    this.data = new Uint8Array(this.cols * this.rows * TILE_BYTES);
  }

  /**
   * Visits the stored rows (shared borders included) that cross a box in metres. `row` gets the byte of
   * the tile's first texel in that row, the first and last texel of the box, and the world position.
   */
  private rowsIn(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    row: (at: number, i0: number, i1: number, left: number, z: number) => boolean,
  ): void {
    const { ppm, cols, rows } = this;
    const px0 = Math.floor(x0 * ppm);
    const pz0 = Math.floor(z0 * ppm);
    const px1 = Math.ceil(x1 * ppm);
    const pz1 = Math.ceil(z1 * ppm);
    const c0 = Math.max(0, Math.floor((px0 - 1) / TILE_INNER));
    const c1 = Math.min(cols - 1, Math.floor((px1 + 1) / TILE_INNER));
    const r0 = Math.max(0, Math.floor((pz0 - 1) / TILE_INNER));
    const r1 = Math.min(rows - 1, Math.floor((pz1 + 1) / TILE_INNER));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const tile = r * cols + c;
        const left = c * TILE_INNER - 1;
        const top = r * TILE_INNER - 1;
        const i0 = Math.max(0, px0 - left);
        const i1 = Math.min(TILE_TEXELS - 1, px1 - left);
        const j1 = Math.min(TILE_TEXELS - 1, pz1 - top);
        let changed = false;
        for (let j = Math.max(0, pz0 - top); j <= j1; j++)
          if (row(tile * TILE_BYTES + j * TILE_TEXELS * 4, i0, i1, left, (top + j + 0.5) / ppm))
            changed = true;
        if (changed) this.dirty.add(tile);
      }
  }

  stamp({ shape, x, z, scale, angle, color }: Stamp): void {
    const { data, ppm } = this;
    const { nx, nz, density, x0, z0, distance, tone } = shape;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const half = 0.5 / ppm;
    let bx0 = Number.POSITIVE_INFINITY;
    let bz0 = Number.POSITIVE_INFINITY;
    let bx1 = Number.NEGATIVE_INFINITY;
    let bz1 = Number.NEGATIVE_INFINITY;
    for (const u of [x0, x0 + (nx - 1) / density])
      for (const v of [z0, z0 + (nz - 1) / density]) {
        const wx = x + (u * c - v * s) * scale;
        const wz = z + (u * s + v * c) * scale;
        bx0 = Math.min(bx0, wx);
        bz0 = Math.min(bz0, wz);
        bx1 = Math.max(bx1, wx);
        bz1 = Math.max(bz1, wz);
      }
    const cr = (color >> 16) & 255;
    const cg = (color >> 8) & 255;
    const cb = color & 255;
    const k = density / scale;
    // Grid position of a texel, linear along a row.
    const du = (c * k) / ppm;
    const dv = (-s * k) / ppm;
    // A field value may change by a little more than one cell's diagonal within the cell.
    const empty = -PAINT_EDGE / scale - 2.5 / density;
    const land = (at: number, u: number, v: number): boolean => {
      if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return false;
      const i = u | 0;
      const j = v | 0;
      // Most of the box is empty: one look at the grid is enough there.
      if ((distance[j * nx + i] as number) < empty) return false;
      const fu = u - i;
      const fv = v - j;
      const n = j * nx + i;
      const w00 = (1 - fu) * (1 - fv);
      const w10 = fu * (1 - fv);
      const w01 = (1 - fu) * fv;
      const w11 = fu * fv;
      const d =
        ((distance[n] as number) * w00 +
          (distance[n + 1] as number) * w10 +
          (distance[n + nx] as number) * w01 +
          (distance[n + nx + 1] as number) * w11) *
        scale;
      if (d <= -PAINT_EDGE) return false;
      const old = data[at + 3] as number;
      const next = encode(d);
      // Bare floor takes the colour out to the end of the stored distance, so filtering at the outline
      // never mixes in black. Over older paint the new colour ends at its own outline, with a dark rim.
      const over = old >= 128;
      const cover = over ? clamp01(d / (2 * half) + 0.5) : next > old ? 1 : 0;
      if (cover > 0) {
        let t =
          (tone[n] as number) * w00 +
          (tone[n + 1] as number) * w10 +
          (tone[n + nx] as number) * w01 +
          (tone[n + nx + 1] as number) * w11;
        if (over && d < 0.09) t *= 0.62 + 0.38 * clamp01(d / 0.09);
        data[at] = Math.min(255, (data[at] as number) * (1 - cover) + cr * t * cover);
        data[at + 1] = Math.min(255, (data[at + 1] as number) * (1 - cover) + cg * t * cover);
        data[at + 2] = Math.min(255, (data[at + 2] as number) * (1 - cover) + cb * t * cover);
      }
      if (next > old) data[at + 3] = next;
      return cover > 0 || next > old;
    };
    this.rowsIn(bx0, bz0, bx1, bz1, (start, i0, i1, left, pz) => {
      const dz = pz - z;
      const dx = (left + 0.5) / ppm - x;
      const u0 = (dx * c + dz * s) * k - x0 * density;
      const v0 = (dz * c - dx * s) * k - z0 * density;
      const from = Math.max(i0, enters(u0, du, nx - 1), enters(v0, dv, nz - 1));
      const to = Math.min(i1, leaves(u0, du, nx - 1), leaves(v0, dv, nz - 1));
      let changed = false;
      for (let t = from; t <= to; t++) {
        if (land(start + t * 4, u0 + du * t, v0 + dv * t)) changed = true;
      }
      return changed;
    });
  }

  /** Takes the paint of one pointy-top hexagon away. `radius` is centre to corner, in metres. */
  eraseHex(x: number, z: number, radius: number): void {
    const { data } = this;
    const reach = radius + PAINT_EDGE;
    const apothem = radius * Math.cos(Math.PI / 6);
    this.rowsIn(x - reach, z - reach, x + reach, z + reach, (start, i0, i1, left, pz) => {
      const dz = Math.abs(pz - z) * Math.sin(Math.PI / 3);
      let changed = false;
      for (let i = i0; i <= i1; i++) {
        const dx = Math.abs((left + i + 0.5) / this.ppm - x);
        const limit = encode(Math.max(dx, dx * 0.5 + dz) - apothem);
        const at = start + i * 4 + 3;
        if ((data[at] as number) <= limit) continue;
        data[at] = limit;
        changed = true;
      }
      return changed;
    });
  }

  /** Filtered RGBA at a world point, 0..255, as the graphics card reads it. For tests and tools. */
  read(x: number, z: number): [number, number, number, number] {
    const px = x * this.ppm;
    const pz = z * this.ppm;
    const c = Math.min(this.cols - 1, Math.max(0, Math.floor(px / TILE_INNER)));
    const r = Math.min(this.rows - 1, Math.max(0, Math.floor(pz / TILE_INNER)));
    const u = Math.min(TILE_TEXELS - 1.001, Math.max(0, px - c * TILE_INNER + 0.5));
    const v = Math.min(TILE_TEXELS - 1.001, Math.max(0, pz - r * TILE_INNER + 0.5));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const base = (r * this.cols + c) * TILE_BYTES + (j * TILE_TEXELS + i) * 4;
    const mix = (o: number) =>
      lerp2(
        this.data[base + o] as number,
        this.data[base + 4 + o] as number,
        this.data[base + TILE_TEXELS * 4 + o] as number,
        this.data[base + TILE_TEXELS * 4 + 4 + o] as number,
        u - i,
        v - j,
      );
    return [mix(0), mix(1), mix(2), mix(3)];
  }
}

function lerp2(a: number, b: number, c: number, d: number, u: number, v: number): number {
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
