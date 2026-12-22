/** All coordinates, radii and half-widths here are world metres on the XZ plane. */
import { Corridor } from '@homie-rocks/scatter/corridor.js';
import { DiscIndex } from '@homie-rocks/scatter/discindex.js';
import { KeepOut } from '@homie-rocks/scatter/keepout.js';

type Point = { x: number; z: number };
type Centre = Point & { solid: boolean };

export { KeepOut as Claimed };

export class Route extends Corridor {
  constructor(points: readonly Point[], halfWidth: number) {
    super(
      points.map((p) => p.x),
      points.map((p) => p.z),
      halfWidth,
    );
  }
}

const SOLID_GAP = 1.1;
const MIN_GAP = 0.7;
function reach(p: Centre) {
  return p.solid ? SOLID_GAP : MIN_GAP;
}

/** DiscIndex is immutable. Batch new centres and check the short unindexed tail directly. */
export class Spacing {
  private readonly points: Centre[];
  private index: DiscIndex<Centre>;
  private indexed: number;
  constructor(existing: readonly Centre[] = []) {
    this.points = existing.slice();
    this.index = new DiscIndex(this.points, reach, SOLID_GAP);
    this.indexed = this.points.length;
  }
  claim(x: number, z: number, solid: boolean) {
    this.points.push({ x, z, solid });
    if (this.points.length - this.indexed === 64) {
      this.index = new DiscIndex(this.points, reach, SOLID_GAP);
      this.indexed = this.points.length;
    }
  }
  blocked(x: number, z: number, solid: boolean): boolean {
    const [start, end] = this.index.range(x, z);
    for (let i = start; i < end; i++) if (overlaps(this.index.at(i), x, z, solid)) return true;
    for (let i = this.indexed; i < this.points.length; i++)
      if (overlaps(this.points[i] as Centre, x, z, solid)) return true;
    return false;
  }
}
function overlaps(p: Centre, x: number, z: number, solid: boolean) {
  const gap = solid ? reach(p) : MIN_GAP;
  return (x - p.x) ** 2 + (z - p.z) ** 2 < gap ** 2;
}
