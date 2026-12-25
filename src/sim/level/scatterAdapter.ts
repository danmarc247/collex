/** All coordinates, radii and half-widths here are world metres on the XZ plane. */
import { Corridor } from '@homie-rocks/scatter/corridor.js';
import { KeepOut } from '@homie-rocks/scatter/keepout.js';

type Point = { x: number; z: number };
type Centre = Point & { solid: boolean };

export { KeepOut as Claimed };

export class Route extends Corridor {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;

  constructor(points: readonly Point[], halfWidth: number) {
    const xs = new Array<number>(points.length);
    const zs = new Array<number>(points.length);
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < points.length; i++) {
      const p = points[i] as Point;
      xs[i] = p.x;
      zs[i] = p.z;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    super(xs, zs, halfWidth);
    this.minX = minX - halfWidth;
    this.maxX = maxX + halfWidth;
    this.minZ = minZ - halfWidth;
    this.maxZ = maxZ + halfWidth;
  }

  override blocked(x: number, z: number, pad = 0): boolean {
    if (x + pad < this.minX || x - pad > this.maxX || z + pad < this.minZ || z - pad > this.maxZ) {
      return false;
    }
    return super.blocked(x, z, pad);
  }
}

const SOLID_GAP = 1.1;
const MIN_GAP = 0.7;
const SOLID_GAP_SQ = SOLID_GAP ** 2;
const MIN_GAP_SQ = MIN_GAP ** 2;
/** 1.25 m cell (> 1.1 m SOLID_GAP, exact binary float 1/0.8) so a 3x3 cell probe always covers all neighbours. */
const INV_CELL = 0.8;
const HASH_BIAS = 0x100000;
const HASH_STRIDE = 0x200000;

/** O(1) incremental fixed-cell spatial hash with exact Euclidean overlap predicate. */
export class Spacing {
  private readonly xs: number[] = [];
  private readonly zs: number[] = [];
  private readonly solids: number[] = [];
  private readonly cells = new Map<number, number[]>();

  constructor(existing: readonly Centre[] = []) {
    for (let i = 0; i < existing.length; i++) {
      const p = existing[i] as Centre;
      this.claim(p.x, p.z, p.solid);
    }
  }

  claim(x: number, z: number, solid: boolean): void {
    const idx = this.xs.length;
    this.xs.push(x);
    this.zs.push(z);
    this.solids.push(solid ? 1 : 0);
    const cx = Math.floor(x * INV_CELL);
    const cz = Math.floor(z * INV_CELL);
    const key = (cx + HASH_BIAS) * HASH_STRIDE + (cz + HASH_BIAS);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push(idx);
  }

  blocked(x: number, z: number, solid: boolean): boolean {
    const cx = Math.floor(x * INV_CELL);
    const cz = Math.floor(z * INV_CELL);
    const xs = this.xs;
    const zs = this.zs;
    const solids = this.solids;
    const cells = this.cells;
    const base = (cx + HASH_BIAS) * HASH_STRIDE + (cz + HASH_BIAS);
    for (let dx = -1; dx <= 1; dx++) {
      const rowBase = base + dx * HASH_STRIDE;
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = cells.get(rowBase + dz);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i] as number;
          const ddx = x - (xs[idx] as number);
          const ddz = z - (zs[idx] as number);
          const gapSq = solid && solids[idx] === 1 ? SOLID_GAP_SQ : MIN_GAP_SQ;
          if (ddx * ddx + ddz * ddz < gapSq) return true;
        }
      }
    }
    return false;
  }
}
