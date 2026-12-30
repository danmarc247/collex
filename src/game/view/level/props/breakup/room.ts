/** Walls and standing furniture as a flying piece meets them. */
import { HEX_APOTHEM, HEX_R, HEX_ROW, HEX_W } from '../../../../../sim/core';
import { type Level, Tile } from '../../../../../sim/level';

/** How far the piece reaches along a level direction. */
export type Reach = (nx: number, nz: number) => number;
export interface Push {
  /** Direction out of what it touched. */
  nx: number;
  nz: number;
  /** Metres to go, 0 if it touches nothing. */
  deep: number;
}

/** Half the width and the height of standing furniture. */
const THING = { r: 0.4, high: 1 } as const;
/** Level directions square to the sides of a cell, and the cell behind each side, for even and odd rows. */
const HALF = Math.sqrt(3) / 2;
const SIDES = [
  { nx: 1, nz: 0, even: [1, 0], odd: [1, 0] },
  { nx: 0.5, nz: HALF, even: [0, 1], odd: [1, 1] },
  { nx: -0.5, nz: HALF, even: [-1, 1], odd: [0, 1] },
  { nx: -1, nz: 0, even: [-1, 0], odd: [-1, 0] },
  { nx: -0.5, nz: -HALF, even: [-1, -1], odd: [0, -1] },
  { nx: 0.5, nz: -HALF, even: [0, -1], odd: [1, -1] },
] as const;

export class Room {
  private readonly things = new Map<number, number[]>();
  private readonly push: Push = { nx: 0, nz: 0, deep: 0 };

  constructor(private readonly level: Level) {
    (level.props ?? []).forEach((p, i) => {
      if (!p.solid) return;
      const cell = this.cellOf(p.x, p.z);
      this.things.set(cell, [...(this.things.get(cell) ?? []), i]);
    });
  }

  private cellOf(x: number, z: number): number {
    const row = Math.round(z / HEX_ROW - 0.5);
    return row * this.level.w + Math.round(x / HEX_W - 0.5 - (row & 1) * 0.5);
  }

  private open(col: number, row: number): boolean {
    const { w, h, tiles } = this.level;
    return col >= 0 && row >= 0 && col < w && row < h && tiles[row * w + col] === Tile.FLOOR;
  }

  /** A broken thing no longer stands in the way. */
  remove(index: number): void {
    const p = this.level.props[index];
    if (!p) return;
    const cell = this.cellOf(p.x, p.z);
    const list = this.things.get(cell);
    if (list)
      this.things.set(
        cell,
        list.filter((i) => i !== index),
      );
  }

  /** The deepest contact of a piece at (x, z) whose underside is `under` metres high. The result is reused. */
  touch(x: number, z: number, under: number, radius: number, reach: Reach): Push {
    const out = this.push;
    out.deep = 0;
    const far = radius + HEX_R;
    const { props } = this.level;
    const row0 = Math.floor((z - far) / HEX_ROW - 0.5);
    const row1 = Math.ceil((z + far) / HEX_ROW - 0.5);
    for (let row = row0; row <= row1; row++) {
      const shift = 0.5 + (row & 1) * 0.5;
      const cz = (row + 0.5) * HEX_ROW;
      const col0 = Math.floor((x - far) / HEX_W - shift);
      const col1 = Math.ceil((x + far) / HEX_W - shift);
      for (let col = col0; col <= col1; col++) {
        if (!this.open(col, row)) {
          this.wall(x - (col + shift) * HEX_W, z - cz, col, row, reach);
          continue;
        }
        if (under > THING.high) continue;
        for (const i of this.things.get(row * this.level.w + col) ?? []) {
          const p = props[i];
          if (!p) continue;
          const [dx, dz] = [x - p.x, z - p.z];
          const d = Math.hypot(dx, dz) || 1e-6;
          const deep = THING.r + reach(dx / d, dz / d) - d;
          if (deep <= out.deep) continue;
          out.deep = deep;
          out.nx = dx / d;
          out.nz = dz / d;
        }
      }
    }
    return out;
  }

  private wall(dx: number, dz: number, col: number, row: number, reach: Reach): void {
    if (Math.hypot(dx, dz) > HEX_R * 6) return;
    let least = Infinity;
    let side: (typeof SIDES)[number] | null = null;
    for (const s of SIDES) {
      const deep = HEX_APOTHEM + reach(s.nx, s.nz) - (dx * s.nx + dz * s.nz);
      if (deep <= 0) return;
      if (deep >= least) continue;
      const [c, r] = row & 1 ? s.odd : s.even;
      // A side against the next wall is no way out.
      if (!this.open(col + c, row + r)) continue;
      least = deep;
      side = s;
    }
    if (!side || least <= this.push.deep || least === Infinity) return;
    this.push.deep = least;
    this.push.nx = side.nx;
    this.push.nz = side.nz;
  }
}
