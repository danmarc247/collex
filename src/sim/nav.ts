import { type Level, Tile } from './level/schema';
import type { NavGrid } from './sim';
import { NAV } from './tuning';

export const UNREACHABLE = 0xffff;

/** Cell index of a world point, or -1 outside the grid. */
export function cellAt(grid: { w: number; h: number }, x: number, z: number): number {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= grid.w || cz >= grid.h) return -1;
  return cz * grid.w + cx;
}

/** Walkability per cell: floor without an unbroken solid prop. `brokenProps` holds level.props indices. */
export function buildNav(level: Level, brokenProps?: ReadonlySet<number>): NavGrid {
  const n = level.w * level.h;
  const walk = new Uint8Array(n);
  for (let i = 0; i < n; i++) walk[i] = level.tiles[i] === Tile.FLOOR ? 1 : 0;
  for (let i = 0; i < level.props.length; i++) {
    const p = level.props[i];
    if (!p?.solid || brokenProps?.has(i)) continue;
    const c = cellAt(level, p.x, p.z);
    if (c >= 0) walk[c] = 0;
  }
  const dist = new Uint16Array(n);
  dist.fill(UNREACHABLE);
  return { w: level.w, h: level.h, walk, dist, target: -1 };
}

export function walkable(nav: NavGrid, x: number, z: number): boolean {
  const c = cellAt(nav, x, z);
  return c >= 0 && nav.walk[c] === 1;
}

// Dial's algorithm with four rotating buckets (edge costs are 2 and 3).
const buckets: number[][] = [[], [], [], []];
let pending = 0;

function relax(out: Uint16Array, n: number, cost: number): void {
  if (cost < (out[n] as number)) {
    out[n] = cost;
    (buckets[cost & 3] as number[]).push(n);
    pending++;
  }
}

/**
 * Fills `out` with the travel cost from every cell to `goal` (2 per straight step, 3 per diagonal, no
 * corner cutting), UNREACHABLE beyond `maxCost` or when blocked.
 */
export function fillField(nav: NavGrid, goal: number, out: Uint16Array, maxCost: number): void {
  out.fill(UNREACHABLE);
  if (goal < 0 || goal >= out.length) return;
  const { w, h, walk } = nav;
  for (const b of buckets) b.length = 0;
  out[goal] = 0;
  (buckets[0] as number[]).push(goal);
  pending = 1;
  for (let cur = 0; pending > 0 && cur <= maxCost; cur++) {
    const b = buckets[cur & 3] as number[];
    for (let i = 0; i < b.length; i++) {
      const c = b[i] as number;
      if (out[c] !== cur) continue;
      const cx = c % w;
      const cz = (c - cx) / w;
      const e = cx + 1 < w && walk[c + 1] === 1;
      const wst = cx > 0 && walk[c - 1] === 1;
      const s = cz + 1 < h && walk[c + w] === 1;
      const nn = cz > 0 && walk[c - w] === 1;
      const ns = cur + NAV.straight;
      const nd = cur + NAV.diagonal;
      if (ns <= maxCost) {
        if (e) relax(out, c + 1, ns);
        if (wst) relax(out, c - 1, ns);
        if (s) relax(out, c + w, ns);
        if (nn) relax(out, c - w, ns);
      }
      if (nd <= maxCost) {
        if (e && s && walk[c + w + 1] === 1) relax(out, c + w + 1, nd);
        if (e && nn && walk[c - w + 1] === 1) relax(out, c - w + 1, nd);
        if (wst && s && walk[c + w - 1] === 1) relax(out, c + w - 1, nd);
        if (wst && nn && walk[c - w - 1] === 1) relax(out, c - w - 1, nd);
      }
    }
    pending -= b.length;
    b.length = 0;
  }
  for (const b of buckets) b.length = 0;
}

/** Rebuilds the flow field toward the player's cell when that cell changed. */
export function updateFlow(nav: NavGrid, px: number, pz: number): void {
  const c = cellAt(nav, px, pz);
  if (c === nav.target) return;
  nav.target = c;
  fillField(nav, c, nav.dist, NAV.maxCost);
}

/** Forces the next updateFlow to rebuild (after walkability changed). */
export function invalidateFlow(nav: NavGrid): void {
  nav.target = -1;
}

/**
 * Direction (unit vector) to descend `field` from a point: toward the centre of the cheapest neighbour
 * cell. Returns false when the cell is unreachable or already the goal.
 */
export function descend(
  nav: NavGrid,
  field: Uint16Array,
  x: number,
  z: number,
  out: { x: number; z: number },
) {
  const c = cellAt(nav, x, z);
  if (c < 0) return false;
  const here = field[c] as number;
  if (here === UNREACHABLE || here === 0) return false;
  const { w, h, walk } = nav;
  const cx = c % w;
  const cz = (c - cx) / w;
  let best = here;
  let bx = 0;
  let bz = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dz === 0) continue;
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx;
      if (walk[n] !== 1) continue;
      if (dx !== 0 && dz !== 0 && (walk[c + dx] !== 1 || walk[c + dz * w] !== 1)) continue;
      const v = field[n] as number;
      if (v < best) {
        best = v;
        bx = nx;
        bz = nz;
      }
    }
  }
  if (best === here) return false;
  const tx = bx + 0.5 - x;
  const tz = bz + 0.5 - z;
  const len = Math.hypot(tx, tz) || 1;
  out.x = tx / len;
  out.z = tz / len;
  return true;
}

/** True when no wall cell lies on the segment between the two points (grid traversal). */
export function lineOfSight(
  nav: NavGrid,
  level: Level,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): boolean {
  const { w, h } = nav;
  let cx = Math.floor(ax);
  let cz = Math.floor(az);
  const ex = Math.floor(bx);
  const ez = Math.floor(bz);
  const dx = bx - ax;
  const dz = bz - az;
  const stepX = dx > 0 ? 1 : -1;
  const stepZ = dz > 0 ? 1 : -1;
  const tDx = dx !== 0 ? Math.abs(1 / dx) : Number.POSITIVE_INFINITY;
  const tDz = dz !== 0 ? Math.abs(1 / dz) : Number.POSITIVE_INFINITY;
  let tMaxX = dx !== 0 ? (dx > 0 ? cx + 1 - ax : ax - cx) * tDx : Number.POSITIVE_INFINITY;
  let tMaxZ = dz !== 0 ? (dz > 0 ? cz + 1 - az : az - cz) * tDz : Number.POSITIVE_INFINITY;
  for (let guard = 0; guard < 4 * (w + h); guard++) {
    if (cx < 0 || cz < 0 || cx >= w || cz >= h) return false;
    if (level.tiles[cz * w + cx] === Tile.WALL) return false;
    if (cx === ex && cz === ez) return true;
    if (tMaxX < tMaxZ) {
      if (tMaxX > 1) return true;
      tMaxX += tDx;
      cx += stepX;
    } else {
      if (tMaxZ > 1) return true;
      tMaxZ += tDz;
      cz += stepZ;
    }
  }
  return true;
}
