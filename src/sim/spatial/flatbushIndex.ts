/**
 * Headless deterministic 2D spatial index adapter over `flatbush@4.10.0` (ISC).
 *
 * Wraps Flatbush's ArrayBuffer-backed packed Hilbert R-tree behind a pure `src/sim/` API:
 * - Handles empty collections safely (`numItems === 0` without throwing).
 * - Guarantees deterministic ascending index order on `searchBox` and `withinRadius` queries.
 * - Supports points, `{ x, z }` coordinates, axis-aligned boxes, and `ArrayBuffer` round-trips.
 */
import Flatbush from 'flatbush';
import { markUsed } from '../usage';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface PointXZ {
  readonly x: number;
  readonly z: number;
}

export interface Box2D {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

const DEFAULT_NODE_SIZE = 16;

function boxDistSq(x: number, y: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
  const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
  return dx * dx + dy * dy;
}

export class SpatialIndex2D {
  readonly size: number;
  private readonly tree: Flatbush | null;

  private constructor(size: number, tree: Flatbush | null) {
    markUsed('flatbush');
    this.size = size;
    this.tree = tree;
  }

  /** Builds a static spatial index over `(x, y)` points. */
  static fromPoints(points: readonly Point2D[], nodeSize = DEFAULT_NODE_SIZE): SpatialIndex2D {
    const n = points.length;
    if (n === 0) return new SpatialIndex2D(0, null);
    const tree = new Flatbush(n, nodeSize, Float64Array);
    for (let i = 0; i < n; i++) {
      const p = points[i] as Point2D;
      tree.add(p.x, p.y, p.x, p.y);
    }
    tree.finish();
    return new SpatialIndex2D(n, tree);
  }

  /** Builds a static spatial index over `{ x, z }` world points (mapping `z -> y`). */
  static fromXZ(points: readonly PointXZ[], nodeSize = DEFAULT_NODE_SIZE): SpatialIndex2D {
    const n = points.length;
    if (n === 0) return new SpatialIndex2D(0, null);
    const tree = new Flatbush(n, nodeSize, Float64Array);
    for (let i = 0; i < n; i++) {
      const p = points[i] as PointXZ;
      tree.add(p.x, p.z, p.x, p.z);
    }
    tree.finish();
    return new SpatialIndex2D(n, tree);
  }

  /** Builds a static spatial index over 2D axis-aligned bounding boxes. */
  static fromBoxes(boxes: readonly Box2D[], nodeSize = DEFAULT_NODE_SIZE): SpatialIndex2D {
    const n = boxes.length;
    if (n === 0) return new SpatialIndex2D(0, null);
    const tree = new Flatbush(n, nodeSize, Float64Array);
    for (let i = 0; i < n; i++) {
      const b = boxes[i] as Box2D;
      tree.add(b.minX, b.minY, b.maxX, b.maxY);
    }
    tree.finish();
    return new SpatialIndex2D(n, tree);
  }

  /**
   * Builds a static spatial index from a flat coordinate array (`[x0, y0, ...]` for points, or
   * `[minX0, minY0, maxX0, maxY0, ...]` for boxes) with zero intermediate object allocation.
   */
  static fromFlatCoords(
    coords: ArrayLike<number>,
    count: number,
    kind: 'points' | 'boxes' = 'points',
    nodeSize = DEFAULT_NODE_SIZE,
  ): SpatialIndex2D {
    if (count <= 0) return new SpatialIndex2D(0, null);
    const tree = new Flatbush(count, nodeSize, Float64Array);
    if (kind === 'points') {
      for (let i = 0; i < count; i++) {
        const x = coords[i * 2] as number;
        const y = coords[i * 2 + 1] as number;
        tree.add(x, y, x, y);
      }
    } else {
      for (let i = 0; i < count; i++) {
        const o = i * 4;
        tree.add(
          coords[o] as number,
          coords[o + 1] as number,
          coords[o + 2] as number,
          coords[o + 3] as number,
        );
      }
    }
    tree.finish();
    return new SpatialIndex2D(count, tree);
  }

  /** Reconstructs an index from raw serialized Flatbush `ArrayBuffer` data. */
  static fromBuffer(data: ArrayBufferLike, byteOffset = 0): SpatialIndex2D {
    const tree = Flatbush.from(data, byteOffset);
    return new SpatialIndex2D(tree.numItems, tree);
  }

  /** Returns the backing `ArrayBuffer` (or `null` for an empty index). */
  toBuffer(): ArrayBufferLike | null {
    return this.tree ? this.tree.data : null;
  }

  /**
   * Returns sorted item indices whose bounding boxes intersect or touch `[minX, minY, maxX, maxY]`.
   */
  searchBox(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    filter?: (index: number, minX: number, minY: number, maxX: number, maxY: number) => boolean,
  ): number[] {
    if (!this.tree || minX > maxX || minY > maxY) return [];
    const hits = this.tree.search(minX, minY, maxX, maxY, filter);
    if (hits.length > 1) hits.sort((a, b) => a - b);
    return hits;
  }

  /** Returns true if any item's bounding box intersects or touches `[minX, minY, maxX, maxY]`. */
  collidesBox(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    filter?: (index: number, minX: number, minY: number, maxX: number, maxY: number) => boolean,
  ): boolean {
    if (!this.tree || minX > maxX || minY > maxY) return false;
    return this.tree.collides(minX, minY, maxX, maxY, filter);
  }

  /**
   * Returns sorted item indices whose Euclidean distance to `(x, y)` is `<= radius`.
   */
  withinRadius(x: number, y: number, radius: number, filter?: (index: number) => boolean): number[] {
    if (!this.tree || radius < 0 || !Number.isFinite(x) || !Number.isFinite(y)) return [];
    const r2 = radius * radius;
    const hits = this.tree.search(
      x - radius,
      y - radius,
      x + radius,
      y + radius,
      (index, x0, y0, x1, y1) => boxDistSq(x, y, x0, y0, x1, y1) <= r2 && (filter ? filter(index) : true),
    );
    if (hits.length > 1) hits.sort((a, b) => a - b);
    return hits;
  }

  /**
   * Returns true if any item lies within Euclidean distance `<= radius` of `(x, y)`.
   */
  hasWithinRadius(x: number, y: number, radius: number, filter?: (index: number) => boolean): boolean {
    if (!this.tree || radius < 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const r2 = radius * radius;
    return this.tree.collides(
      x - radius,
      y - radius,
      x + radius,
      y + radius,
      (index, x0, y0, x1, y1) => boxDistSq(x, y, x0, y0, x1, y1) <= r2 && (filter ? filter(index) : true),
    );
  }

  /**
   * Returns up to `maxResults` item indices ordered by ascending Euclidean distance from `(x, y)`.
   */
  nearest(
    x: number,
    y: number,
    maxResults = 1,
    maxDistance = Number.POSITIVE_INFINITY,
    filter?: (index: number) => boolean,
  ): number[] {
    if (!this.tree || maxResults <= 0 || maxDistance < 0) return [];
    return this.tree.neighbors(x, y, maxResults, maxDistance, filter);
  }
}
