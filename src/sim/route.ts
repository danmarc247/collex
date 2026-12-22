import { hexToWorld } from './hex';
import { cellAt, downhillCell, walkable } from './nav';
import type { NavGrid } from './sim';

type Point = { x: number; z: number };
const SAMPLE_METRES = 0.279;

export function walkableLine(nav: NavGrid, a: Point, b: Point): boolean {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / SAMPLE_METRES);
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    if (!walkable(nav, a.x + t * dx, a.z + t * dz)) return false;
  }
  return walkable(nav, b.x, b.z);
}

export function routeLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point,
      b = points[i] as Point;
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return length;
}

/** Stream the descent, committing the previous centre only when a shortcut fails. */
export function routeBetween(nav: NavGrid, field: Uint16Array, x: number, z: number, smooth = true): Point[] {
  let cell = cellAt(nav, x, z);
  if (nav.walk[cell] !== 1 || field[cell] === 0) return [];
  let anchor = hexToWorld(cell % nav.w, Math.floor(cell / nav.w));
  let previous = anchor;
  const points = [anchor];
  while (field[cell] !== 0) {
    cell = downhillCell(nav, field, cell);
    if (cell < 0) return [];
    const next = hexToWorld(cell % nav.w, Math.floor(cell / nav.w));
    if (previous !== anchor && (!smooth || !walkableLine(nav, anchor, next))) {
      points.push(previous);
      anchor = previous;
    }
    previous = next;
  }
  points.push(previous);
  return points;
}
