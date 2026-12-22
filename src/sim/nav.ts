import { freeSteps, roomySteps } from './bodyRoom';
import { HEX_DIRS, HEX_R, hexToWorld, worldToHex } from './hex';
import { type Level, Tile } from './level';
/** Walkability and flow field over the level grid. Rebuilt on level load and when a solid prop breaks. */
export interface NavGrid {
  /** Clearance field allocated only for large enemies. */
  bossRoute?: NavGrid;
  /** Changes when a solid prop opens a cell in this grid. */
  walkRevision?: number;
  w: number;
  h: number;
  /** 1 where a body can stand (floor without a solid prop). */
  walk: Uint8Array;
  /** Steps-to-player distance per cell, 0xffff when unreachable or out of range. */
  dist: Uint16Array;
  /** Cell index the field was last built for, -1 when never. */
  target: number;
}

import { NAV } from './tuning';

export const UNREACHABLE = 0xffff;

const tmpHex = { col: 0, row: 0 };
const tmpWorld = { x: 0, z: 0 };

/** Hex cell index of a world point, or -1 outside the grid. */
export function cellAt(grid: { w: number; h: number }, x: number, z: number): number {
  const { col, row } = worldToHex(x, z, tmpHex);
  if (col < 0 || row < 0 || col >= grid.w || row >= grid.h) return -1;
  return row * grid.w + col;
}

/** Walkability per hex cell: floor without an unbroken solid prop. */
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
  for (const o of level.obstacles ?? []) {
    for (let i = 0; i < n; i++) {
      if (walk[i] !== 1) continue;
      const c = hexToWorld(i % level.w, Math.floor(i / level.w), tmpWorld);
      if (Math.hypot(c.x - o.x, c.z - o.z) <= o.radius) walk[i] = 0;
    }
    const centre = cellAt(level, o.x, o.z);
    if (centre >= 0) walk[centre] = 0;
  }
  const dist = new Uint16Array(n);
  dist.fill(UNREACHABLE);
  return { w: level.w, h: level.h, walk, dist, target: -1 };
}

export function walkable(nav: NavGrid, x: number, z: number): boolean {
  const c = cellAt(nav, x, z);
  return c >= 0 && nav.walk[c] === 1;
}

// Dial's algorithm with 4 rotating buckets (uniform hex edge cost = NAV.straight = 2).
const buckets: number[][] = [[], [], [], []];
let pending = 0;

function relax(out: Uint16Array, n: number, cost: number): void {
  if (cost < (out[n] as number)) {
    out[n] = cost;
    (buckets[cost & 3] as number[]).push(n);
    pending++;
  }
}

/** Reached cells beside a gap that no body fits through, in the order of their cost. */
const gapCells: number[] = [];

/**
 * Fills `out` with the hex travel cost from every cell to `goal` across the 6 true hex neighbours.
 * A step no body fits through is not used. Cells that have no other way get their cost through the
 * gap, so that whoever stands there comes up to it.
 */
export function fillField(nav: NavGrid, goal: number, out: Uint16Array, maxCost: number): void {
  out.fill(UNREACHABLE);
  if (goal < 0 || goal >= out.length) return;
  const { w } = nav;
  for (const b of buckets) b.length = 0;
  gapCells.length = 0;
  out[goal] = 0;
  (buckets[0] as number[]).push(goal);
  pending = 1;
  for (let cur = 0; pending > 0 && cur <= maxCost; cur++) {
    const b = buckets[cur & 3] as number[];
    for (let i = 0; i < b.length; i++) {
      const c = b[i] as number;
      if (out[c] !== cur) continue;
      const ns = cur + NAV.straight;
      if (ns > maxCost) continue;
      const cx = c % w;
      const cz = (c - cx) / w;
      const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
      const free = freeSteps(nav, cx, cz);
      const roomy = roomySteps(free);
      if (roomy !== free) gapCells.push(c);
      for (let d = 0; d < 6; d++) {
        if (!(roomy & (1 << d))) continue;
        const pair = dirs[d] as readonly [number, number];
        relax(out, (cz + pair[1]) * w + cx + pair[0], ns);
      }
    }
    pending -= b.length;
    b.length = 0;
  }
  for (const b of buckets) b.length = 0;
  fillBehindGaps(nav, out, maxCost);
}

/** Breadth first from `gapCells` into the cells the field has not reached. */
function fillBehindGaps(nav: NavGrid, out: Uint16Array, maxCost: number): void {
  const { w } = nav;
  let behind: number[] = [];
  let next = 0;
  for (let cost: number = NAV.straight; cost <= maxCost; cost += NAV.straight) {
    if (next === gapCells.length && behind.length === 0) return;
    const from = behind;
    behind = [];
    while (next < gapCells.length && out[gapCells[next] as number] === cost - NAV.straight)
      from.push(gapCells[next++] as number);
    for (const c of from) {
      const cx = c % w;
      const cz = (c - cx) / w;
      const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
      const free = freeSteps(nav, cx, cz);
      for (let d = 0; d < 6; d++) {
        if (!(free & (1 << d))) continue;
        const pair = dirs[d] as readonly [number, number];
        const n = (cz + pair[1]) * w + cx + pair[0];
        if (out[n] !== UNREACHABLE) continue;
        out[n] = cost;
        behind.push(n);
      }
    }
  }
}

/** Rebuilds the flow field toward the player's hex cell when that cell changed. */
export function updateFlow(nav: NavGrid, px: number, pz: number): void {
  const c = cellAt(nav, px, pz);
  if (c === nav.target) return;
  nav.target = c;
  fillField(nav, c, nav.dist, NAV.maxCost);
}

/** Forces the next updateFlow to rebuild (after walkability changed). */
export function invalidateFlow(nav: NavGrid): void {
  nav.walkRevision = (nav.walkRevision ?? 0) + 1;
  nav.target = -1;
  delete nav.bossRoute;
}

/**
 * Direction (unit vector) to descend `field` from a point: toward the world centre of the cheapest
 * of the 6 hex neighbours. Returns false when unreachable or already at the goal.
 */
export function descend(
  nav: NavGrid,
  field: Uint16Array,
  x: number,
  z: number,
  out: { x: number; z: number },
): boolean {
  const next = downhillCell(nav, field, cellAt(nav, x, z));
  if (next < 0) return false;
  const pt = hexToWorld(next % nav.w, Math.floor(next / nav.w), tmpWorld);
  const tx = pt.x - x;
  const tz = pt.z - z;
  const len = Math.hypot(tx, tz) || 1;
  out.x = tx / len;
  out.z = tz / len;
  return true;
}

/** True when no wall hex lies on the segment between the two world points. */
export function lineOfSight(
  nav: NavGrid,
  level: Level,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): boolean {
  const { w, h } = nav;
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / (HEX_R * 0.45)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { col, row } = worldToHex(ax + dx * t, az + dz * t, tmpHex);
    if (col < 0 || row < 0 || col >= w || row >= h) return false;
    if (level.tiles[row * w + col] === Tile.WALL) return false;
  }
  return true;
}

/** Shared neighbour order keeps route queries and movement in agreement on ties. */
export function downhillCell(nav: NavGrid, field: Uint16Array, c: number): number {
  if (c < 0) return -1;
  const here = field[c] as number;
  if (here === UNREACHABLE || here === 0) return -1;
  const { w } = nav;
  const cx = c % w;
  const cz = (c - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  const free = freeSteps(nav, cx, cz);
  let best = here;
  let bx = cx;
  let bz = cz;
  // Only a cell behind a gap has no roomy step that leads down.
  for (const steps of [roomySteps(free), free]) {
    for (let d = 0; d < 6; d++) {
      if (!(steps & (1 << d))) continue;
      const pair = dirs[d] as readonly [number, number];
      const nx = cx + pair[0];
      const nz = cz + pair[1];
      const v = field[nz * w + nx] as number;
      if (v < best) {
        best = v;
        bx = nx;
        bz = nz;
      }
    }
    if (best < here) break;
  }
  return best === here ? -1 : bz * w + bx;
}

/**
 * True when every cell on the straight line can be walked on. Cover blocks shots and steps, but not
 * `lineOfSight`.
 */
export function isLineClear(nav: NavGrid, ax: number, az: number, bx: number, bz: number): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (HEX_R * 0.45)));
  for (let i = 0; i <= steps; i++) {
    const cell = cellAt(nav, ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps);
    if (cell < 0 || nav.walk[cell] !== 1) return false;
  }
  return true;
}
