import type { OpenFloor } from '../core';
import {
  freeSteps,
  HEX_APOTHEM,
  HEX_DIRS,
  HEX_EDGE_NX,
  HEX_EDGE_NZ,
  HEX_R,
  hexToWorld,
  roomySteps,
  worldToHex,
} from '../core';
import { type Level, Tile } from '../level';
/** Walkability and flow field over the level grid. Rebuilt on level load and when a solid prop breaks. */
/** Where bosses can walk, and one way to the player per area. Filled by `bossRoute.ts`. */
export interface BossRoutes {
  readonly floor: OpenFloor;
  readonly byArea: Map<number, NavGrid>;
}

export interface NavGrid {
  /** Clearance field allocated only for large enemies. */
  bossRoute?: BossRoutes;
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

import { NAV } from '../tuning';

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

// Each cell enters the queue at most once per pass. Reuse storage across synchronous fills.
let queue = new Uint32Array(0);
let gaps = new Uint32Array(0);
const offsets = [new Int32Array(6), new Int32Array(6)] as const;
let offsetWidth = 0;

function prepareField(size: number, width: number): void {
  if (queue.length < size) {
    queue = new Uint32Array(size);
    gaps = new Uint32Array(size);
  }
  prepareOffsets(width);
}

function prepareOffsets(width: number): void {
  if (offsetWidth === width) return;
  offsetWidth = width;
  for (const parity of [0, 1] as const) {
    const dirs = HEX_DIRS[parity] as readonly (readonly [number, number])[];
    for (const [d, [dx, dz]] of dirs.entries()) offsets[parity][d] = dz * width + dx;
  }
}

/**
 * Uniform-cost hex steps allow a FIFO search. Prefer routes with clearance, then seed a second
 * search at the narrow gaps in increasing cost order. It may only fill still-unreachable cells.
 */
export function fillField(
  nav: NavGrid,
  goal: number,
  out: Uint16Array,
  maxCost: number,
  roomyOnly = false,
): void {
  out.fill(UNREACHABLE);
  if (goal < 0 || goal >= out.length) return;
  const { w } = nav;
  prepareField(out.length, w);
  const step = NAV.straight;
  out[goal] = 0;
  queue[0] = goal;
  let gapCount = 0;
  const passes = roomyOnly ? 1 : 2;
  for (let pass = 0; pass < passes; pass++) {
    let head = 0;
    let tail = pass === 0 ? 1 : 0;
    let seed = 0;
    while (head < tail || (pass === 1 && seed < gapCount)) {
      // Merge the gap sources and the growing queue without sorting or allocating frontiers.
      const gap = gaps[seed] as number;
      const front = queue[head] as number;
      const takeGap =
        pass === 1 && seed < gapCount && (head === tail || (out[gap] as number) < (out[front] as number));
      const c = takeGap ? gap : front;
      if (takeGap) seed++;
      else head++;
      const cost = (out[c] as number) + step;
      if (cost > maxCost || cost >= UNREACHABLE) break;
      const row = Math.floor(c / w);
      const free = freeSteps(nav, c - row * w, row);
      const steps = pass === 0 ? roomySteps(free) : free;
      if (steps !== free) gaps[gapCount++] = c;
      const delta = offsets[row & 1] as Int32Array;
      for (let bits = steps; bits; bits &= bits - 1) {
        const d = 31 - Math.clz32(bits & -bits);
        const n = c + (delta[d] as number);
        if (out[n] !== UNREACHABLE) continue;
        out[n] = cost;
        queue[tail++] = n;
      }
    }
    if (!gapCount) break;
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
  prepareOffsets(w);
  const delta = offsets[cz & 1] as Int32Array;
  const free = freeSteps(nav, cx, cz);
  const roomy = roomySteps(free);
  // Only a cell behind a gap has no roomy step that leads down.
  for (let pass = 0; pass < 2; pass++) {
    let best = here;
    let next = -1;
    // Visit set bits in direction order, preserving ties.
    for (let bits = pass === 0 ? roomy : free ^ roomy; bits; bits &= bits - 1) {
      const d = 31 - Math.clz32(bits & -bits);
      const n = c + (delta[d] as number);
      const v = field[n] as number;
      if (v < best) {
        best = v;
        next = n;
      }
    }
    if (next >= 0) return next;
  }
  return -1;
}

/**
 * True when every cell on the straight line can be walked on. Cover blocks shots and steps, but not
 * `lineOfSight`.
 */
export function isLineClear(nav: NavGrid, ax: number, az: number, bx: number, bz: number): boolean {
  const end = cellAt(nav, bx, bz);
  if (end < 0 || nav.walk[end] !== 1) return false;
  const dx = bx - ax;
  const dz = bz - az;
  let cell = cellAt(nav, ax, az);
  // A fixed stride can skip a wall corner between two clear samples. Cross the
  // next facing edge instead. Step just beyond it to resolve shared vertices.
  let t = 0;
  while (cell !== end) {
    if (cell < 0 || nav.walk[cell] !== 1) return false;
    const center = hexToWorld(cell % nav.w, Math.floor(cell / nav.w), tmpWorld);
    let exit = 1;
    for (let edge = 0; edge < 6; edge++) {
      const nx = HEX_EDGE_NX[edge] as number;
      const nz = HEX_EDGE_NZ[edge] as number;
      const speed = nx * dx + nz * dz;
      if (speed <= 0) continue;
      const distance = HEX_APOTHEM + nx * (center.x - ax) + nz * (center.z - az);
      exit = Math.min(exit, distance / speed);
    }
    if (exit >= 1 - 1e-10) return true;
    const next = exit + 1e-10;
    if (next <= t) return false;
    t = next;
    cell = cellAt(nav, ax + t * dx, az + t * dz);
  }
  return true;
}
