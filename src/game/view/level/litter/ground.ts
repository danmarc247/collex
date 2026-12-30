/** Reads the floor of a level for the litter: how far the next wall is, where it stands and what is kept free. */
import { HEX_APOTHEM, HEX_EDGE_NX, HEX_EDGE_NZ, hexToWorld, worldToHex } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';

export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** A disc nothing may lie in. */
export interface Disc extends Spot {
  readonly radius: number;
}

/** Cells looked at in each direction, enough for walls up to about 2.5 m away. */
const AROUND = 3;
export const FAR_FROM_WALLS = 2.5;

export interface Ground {
  /** Middle of every floor cell. */
  readonly cells: readonly Spot[];
  open(x: number, z: number): boolean;
  /** Metres to the nearest wall, at most `FAR_FROM_WALLS`. */
  wallGap(x: number, z: number): number;
  /** Unit vector towards the walls around a point, and the share of the surroundings they take. */
  wallSide(x: number, z: number): { x: number; z: number; share: number };
}

export function readGround(level: Level): Ground {
  const { w, h, tiles } = level;
  const isFloor = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < w && row < h && tiles[row * w + col] === Tile.FLOOR;
  const cells: Spot[] = [];
  for (let i = 0; i < tiles.length; i++)
    if (tiles[i] === Tile.FLOOR) cells.push(hexToWorld(i % w, Math.floor(i / w)));

  // Neighbouring questions ask about the same cell.
  const known = new Map<number, Spot[]>();
  const wallsNear = (x: number, z: number): Spot[] => {
    const { col, row } = worldToHex(x, z);
    const key = row * w + col;
    let walls = known.get(key);
    if (!walls) {
      walls = [];
      for (let r = row - AROUND; r <= row + AROUND; r++)
        for (let c = col - AROUND; c <= col + AROUND; c++) if (!isFloor(c, r)) walls.push(hexToWorld(c, r));
      known.set(key, walls);
    }
    return walls;
  };

  return {
    cells,
    open(x, z) {
      const { col, row } = worldToHex(x, z);
      return isFloor(col, row);
    },
    wallGap(x, z) {
      let gap = FAR_FROM_WALLS;
      for (const wall of wallsNear(x, z)) {
        const dx = x - wall.x;
        const dz = z - wall.z;
        if (Math.abs(dx) > gap + 1 || Math.abs(dz) > gap + 1) continue;
        let out = Number.NEGATIVE_INFINITY;
        for (let k = 0; k < 6; k++)
          out = Math.max(out, dx * (HEX_EDGE_NX[k] ?? 0) + dz * (HEX_EDGE_NZ[k] ?? 0));
        gap = Math.min(gap, out - HEX_APOTHEM);
      }
      return gap;
    },
    wallSide(x, z) {
      let [sx, sz, near] = [0, 0, 0];
      for (const wall of wallsNear(x, z)) {
        const d = Math.hypot(wall.x - x, wall.z - z);
        if (d > 2.3) continue;
        near++;
        sx += (wall.x - x) / (d * d);
        sz += (wall.z - z) / (d * d);
      }
      const length = Math.hypot(sx, sz);
      // 18 cells have their middle within 2.3 m of a cell's own.
      return length < 1e-6
        ? { x: 0, z: 0, share: 0 }
        : { x: sx / length, z: sz / length, share: Math.min(1, near / 18) };
    },
  };
}

/** Discs in a coarse grid, so that each question looks at the few beside it. */
export class DiscGrid {
  private readonly buckets = new Map<number, Disc[]>();
  private widest = 0;

  constructor(private readonly side: number) {}

  private key(x: number, z: number): number {
    return Math.floor(z / this.side) * 65_536 + Math.floor(x / this.side);
  }

  add(disc: Disc): void {
    const key = this.key(disc.x, disc.z);
    const bucket = this.buckets.get(key);
    if (bucket) bucket.push(disc);
    else this.buckets.set(key, [disc]);
    this.widest = Math.max(this.widest, disc.radius);
  }

  /** Whether a disc touches none of those in the grid; `share` lets them overlap a little. */
  clear(x: number, z: number, radius: number, share = 1): boolean {
    const reach = Math.ceil((radius + this.widest) / this.side);
    for (let r = -reach; r <= reach; r++)
      for (let c = -reach; c <= reach; c++)
        for (const d of this.buckets.get(this.key(x + c * this.side, z + r * this.side)) ?? [])
          if (Math.hypot(d.x - x, d.z - z) < (d.radius + radius) * share) return false;
    return true;
  }
}
