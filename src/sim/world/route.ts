import { HEX_APOTHEM, hexToWorld } from '../core';
import { cellAt, downhillCell, isLineClear, walkable } from './nav';
import type { NavGrid } from './sim';

type Point = { x: number; z: number };
const SAMPLE_METRES = 0.279;

export function walkableLine(nav: NavGrid, a: Point, b: Point): boolean {
  return sampleLine(nav, a, b, false);
}

function sampleLine(nav: NavGrid, a: Point, b: Point, knownCentres: boolean): boolean {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / SAMPLE_METRES);
  // A route joins known walkable centres. Samples strictly inside their incircles are redundant.
  const inset = knownCentres ? Math.ceil(HEX_APOTHEM / SAMPLE_METRES) : 0;
  const canWalk = walkable;
  const stop = knownCentres ? steps - inset + 1 : steps;
  for (let i = inset; i < stop; i++) {
    const t = i / steps;
    if (!canWalk(nav, a.x + t * dx, a.z + t * dz)) return false;
  }
  return knownCentres || canWalk(nav, b.x, b.z);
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
    if (previous !== anchor && (!smooth || !sampleLine(nav, anchor, next, true))) {
      points.push(previous);
      anchor = previous;
    }
    previous = next;
  }
  points.push(previous);
  return points;
}

/** Check both sides of the player's path as well as the centre to avoid clipping wall corners. */
export function clearLane(
  nav: NavGrid,
  x: number,
  z: number,
  tx: number,
  tz: number,
  radius: number,
): boolean {
  const dx = tx - x;
  const dz = tz - z;
  const scale = radius / (Math.hypot(dx, dz) || 1);
  const sx = -dz * scale;
  const sz = dx * scale;
  return (
    isLineClear(nav, x, z, tx, tz) &&
    isLineClear(nav, x + sx, z + sz, tx + sx, tz + sz) &&
    isLineClear(nav, x - sx, z - sz, tx - sx, tz - sz)
  );
}

/** Shorten the next few steps of the click path without rebuilding the entire route every tick. */
export function steerAlongRoute(
  nav: NavGrid,
  field: Uint16Array,
  x: number,
  z: number,
  radius: number,
  out: Point,
): boolean {
  let cell = downhillCell(nav, field, cellAt(nav, x, z));
  if (cell < 0) return false;
  let best = cell;
  for (let i = 0; i < 5; i++) {
    cell = downhillCell(nav, field, cell);
    if (cell < 0) break;
    hexToWorld(cell % nav.w, Math.floor(cell / nav.w), out);
    if (!clearLane(nav, x, z, out.x, out.z, radius)) break;
    best = cell;
  }
  hexToWorld(best % nav.w, Math.floor(best / nav.w), out);
  const distance = Math.hypot(out.x - x, out.z - z) || 1;
  out.x = (out.x - x) / distance;
  out.z = (out.z - z) / distance;
  return true;
}
