import type { OpenFloor } from '../core';
import { HEX_APOTHEM, HEX_EDGE_NX, HEX_EDGE_NZ, HEX_R, HEX_ROW, HEX_W } from '../core';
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
  pursuit?: { target: number; dist: Uint16Array };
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

const _HEX_R = HEX_R;
const _HEX_W = HEX_W;
const _HEX_ROW = HEX_ROW;
const _HALF_HEX_W = 0.5 * _HEX_W;
const _HALF_HEX_ROW = 0.5 * _HEX_ROW;
const _HEX_APOTHEM = HEX_APOTHEM;
const _EDGE_NX = HEX_EDGE_NX;
const _EDGE_NZ = HEX_EDGE_NZ;
const _TILE_FLOOR = Tile.FLOOR;
const _TILE_WALL = Tile.WALL;
const _NAV_STRAIGHT = NAV.straight;
const _NAV_MAX_COST = NAV.maxCost;
const _LOS_STEP = _HEX_R * 0.45;

/** Hex cell index of a world point, or -1 outside the grid. */
export function cellAt(grid: { w: number; h: number }, x: number, z: number): number {
  const px = x - _HALF_HEX_W;
  const pz = z - _HALF_HEX_ROW;
  const rf = pz / _HEX_ROW;
  const qf = px / _HEX_W - rf * 0.5;
  const sf = -qf - rf;
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);
  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
  const row = rr | 0;
  if (col < 0 || row < 0 || col >= grid.w || row >= grid.h) return -1;
  return row * grid.w + col;
}

/** Walkability per hex cell: floor without an unbroken solid prop. */
export function buildNav(level: Level, brokenProps?: ReadonlySet<number>): NavGrid {
  const n = level.w * level.h;
  const walk = new Uint8Array(n);
  for (let i = 0; i < n; i++) walk[i] = level.tiles[i] === _TILE_FLOOR ? 1 : 0;
  for (let i = 0; i < level.props.length; i++) {
    const p = level.props[i];
    if (!p?.solid || brokenProps?.has(i)) continue;
    const c = cellAt(level, p.x, p.z);
    if (c >= 0) walk[c] = 0;
  }
  for (const o of level.obstacles ?? []) {
    for (let i = 0; i < n; i++) {
      if (walk[i] !== 1) continue;
      const col = i % level.w;
      const row = (i - col) / level.w;
      const cx = (col + (row & 1) * 0.5 + 0.5) * _HEX_W;
      const cz = (row + 0.5) * _HEX_ROW;
      if (Math.hypot(cx - o.x, cz - o.z) <= o.radius) walk[i] = 0;
    }
    const centre = cellAt(level, o.x, o.z);
    if (centre >= 0) walk[centre] = 0;
  }
  const dist = new Uint16Array(n);
  dist.fill(UNREACHABLE);
  touchedByField.set(dist, { cells: new Int32Array(0), count: 0, dirtyAll: false });
  return { w: level.w, h: level.h, walk, dist, target: -1 };
}

export function walkable(nav: NavGrid, x: number, z: number): boolean {
  const c = cellAt(nav, x, z);
  return c >= 0 && nav.walk[c] === 1;
}

// Each cell enters the queue at most once per pass. Reuse storage across synchronous fills.
let queue = new Uint32Array(0);
let gaps = new Uint32Array(0);
let gapMasks = new Uint8Array(0);

interface TouchedState {
  cells: Int32Array;
  count: number;
  dirtyAll: boolean;
}
const touchedByField = new WeakMap<Uint16Array, TouchedState>();

function resetField(out: Uint16Array): TouchedState {
  let state = touchedByField.get(out);
  if (!state) {
    out.fill(UNREACHABLE);
    state = { cells: new Int32Array(0), count: 0, dirtyAll: false };
    touchedByField.set(out, state);
  } else if (state.dirtyAll) {
    out.fill(UNREACHABLE);
    state.dirtyAll = false;
    state.count = 0;
  } else if (state.count > 0) {
    const cells = state.cells;
    for (let i = 0; i < state.count; i++) out[cells[i] as number] = UNREACHABLE;
    state.count = 0;
  }
  return state;
}

function recordTouched(state: TouchedState, q: Uint32Array, len: number, maxTracked: number): void {
  if (state.dirtyAll || len === 0) return;
  const nextCount = state.count + len;
  if (nextCount >= maxTracked) {
    state.dirtyAll = true;
    state.count = 0;
    return;
  }
  let cells = state.cells;
  if (cells.length < nextCount) {
    const grown = new Int32Array(Math.min(maxTracked, Math.max(nextCount, cells.length * 2, 1024)));
    if (state.count > 0) grown.set(cells.subarray(0, state.count));
    cells = state.cells = grown;
  }
  for (let i = 0, base = state.count; i < len; i++) cells[base + i] = q[i] as number;
  state.count = nextCount;
}

function prepareField(size: number): void {
  if (queue.length < size) {
    queue = new Uint32Array(size);
    gaps = new Uint32Array(size);
    gapMasks = new Uint8Array(size);
  }
}

function freeBits(
  walk: Uint8Array,
  w: number,
  h: number,
  w1: number,
  h1: number,
  c: number,
  col: number,
  row: number,
  parity: number,
  dUp: number,
  dDn: number,
): number {
  if (col > 0 && col < w1 && row > 0 && row < h1) {
    return (
      (walk[c + 1] === 1 ? 1 : 0) |
      (walk[dDn] === 1 ? 2 : 0) |
      (walk[dDn - 1] === 1 ? 4 : 0) |
      (walk[c - 1] === 1 ? 8 : 0) |
      (walk[dUp - 1] === 1 ? 16 : 0) |
      (walk[dUp] === 1 ? 32 : 0)
    );
  }
  let free = 0;
  if (col + 1 < w && walk[c + 1] === 1) free |= 1;
  if (row + 1 < h) {
    if (col + parity < w && walk[dDn] === 1) free |= 2;
    if (col + parity - 1 >= 0 && walk[dDn - 1] === 1) free |= 4;
  }
  if (col > 0 && walk[c - 1] === 1) free |= 8;
  if (row > 0) {
    if (col + parity - 1 >= 0 && walk[dUp - 1] === 1) free |= 16;
    if (col + parity < w && walk[dUp] === 1) free |= 32;
  }
  return free;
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
  const touched = resetField(out);
  const w = nav.w;
  const h = nav.h;
  if (goal < 0 || goal >= out.length || w <= 0 || h <= 0) return;
  const maxTracked = out.length >>> 1;
  prepareField(out.length);
  const walk = nav.walk;
  const w1 = w - 1;
  const h1 = h - 1;
  const step = _NAV_STRAIGHT;
  const q = queue;
  const g = gaps;
  const gm = gapMasks;
  out[goal] = 0;
  q[0] = goal;
  let gapCount = 0;

  // Pass 0: roomy steps only; record cells that also have narrow (non-roomy) free neighbours.
  let head = 0;
  let tail = 1;
  while (head < tail) {
    const c = q[head++] as number;
    const cost = (out[c] as number) + step;
    if (cost > maxCost || cost >= UNREACHABLE) break;
    const row = (c / w) | 0;
    const col = c - row * w;
    const parity = row & 1;
    const dUp = c + parity - w;
    const dDn = c + parity + w;
    const free = freeBits(walk, w, h, w1, h1, c, col, row, parity, dUp, dDn);
    const steps = free & ((free << 1) | (free >> 5) | (free >> 1) | (free << 5));
    if (steps !== free) {
      g[gapCount] = c;
      gm[gapCount] = free ^ steps;
      gapCount++;
    }
    if (steps & 1 && out[c + 1] === UNREACHABLE) {
      out[c + 1] = cost;
      q[tail++] = c + 1;
    }
    if (steps & 2 && out[dDn] === UNREACHABLE) {
      out[dDn] = cost;
      q[tail++] = dDn;
    }
    if (steps & 4 && out[dDn - 1] === UNREACHABLE) {
      out[dDn - 1] = cost;
      q[tail++] = dDn - 1;
    }
    if (steps & 8 && out[c - 1] === UNREACHABLE) {
      out[c - 1] = cost;
      q[tail++] = c - 1;
    }
    if (steps & 16 && out[dUp - 1] === UNREACHABLE) {
      out[dUp - 1] = cost;
      q[tail++] = dUp - 1;
    }
    if (steps & 32 && out[dUp] === UNREACHABLE) {
      out[dUp] = cost;
      q[tail++] = dUp;
    }
  }

  recordTouched(touched, q, tail, maxTracked);
  if (roomyOnly || gapCount === 0) return;

  // Pass 1: merge gap sources and newly reached cells without sorting or allocating frontiers.
  head = 0;
  tail = 0;
  let seed = 0;
  while (head < tail || seed < gapCount) {
    const takeGap =
      seed < gapCount &&
      (head === tail || (out[g[seed] as number] as number) < (out[q[head] as number] as number));
    let c: number;
    let steps: number;
    let cost: number;
    let dUp: number;
    let dDn: number;
    if (takeGap) {
      c = g[seed] as number;
      steps = gm[seed] as number;
      seed++;
      cost = (out[c] as number) + step;
      if (cost > maxCost || cost >= UNREACHABLE) break;
      const row = (c / w) | 0;
      const parity = row & 1;
      dUp = c + parity - w;
      dDn = c + parity + w;
    } else {
      c = q[head++] as number;
      cost = (out[c] as number) + step;
      if (cost > maxCost || cost >= UNREACHABLE) break;
      const row = (c / w) | 0;
      const col = c - row * w;
      const parity = row & 1;
      dUp = c + parity - w;
      dDn = c + parity + w;
      steps = freeBits(walk, w, h, w1, h1, c, col, row, parity, dUp, dDn);
    }
    if (steps & 1 && out[c + 1] === UNREACHABLE) {
      out[c + 1] = cost;
      q[tail++] = c + 1;
    }
    if (steps & 2 && out[dDn] === UNREACHABLE) {
      out[dDn] = cost;
      q[tail++] = dDn;
    }
    if (steps & 4 && out[dDn - 1] === UNREACHABLE) {
      out[dDn - 1] = cost;
      q[tail++] = dDn - 1;
    }
    if (steps & 8 && out[c - 1] === UNREACHABLE) {
      out[c - 1] = cost;
      q[tail++] = c - 1;
    }
    if (steps & 16 && out[dUp - 1] === UNREACHABLE) {
      out[dUp - 1] = cost;
      q[tail++] = dUp - 1;
    }
    if (steps & 32 && out[dUp] === UNREACHABLE) {
      out[dUp] = cost;
      q[tail++] = dUp;
    }
  }
  recordTouched(touched, q, tail, maxTracked);
}

/** Rebuilds the flow field toward the player's hex cell when that cell changed. */
export function updateFlow(nav: NavGrid, px: number, pz: number): void {
  const c = cellAt(nav, px, pz);
  if (c === nav.target) return;
  nav.target = c;
  if (nav.pursuit) nav.pursuit.target = -1;
  fillField(nav, c, nav.dist, _NAV_MAX_COST);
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
  const col = next % nav.w;
  const row = (next - col) / nav.w;
  const ptx = (col + (row & 1) * 0.5 + 0.5) * _HEX_W;
  const ptz = (row + 0.5) * _HEX_ROW;
  const tx = ptx - x;
  const tz = ptz - z;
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
  const w = nav.w;
  const h = nav.h;
  const tiles = level.tiles;
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / _LOS_STEP));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = ax + dx * t - _HALF_HEX_W;
    const pz = az + dz * t - _HALF_HEX_ROW;
    const rf = pz / _HEX_ROW;
    const qf = px / _HEX_W - rf * 0.5;
    const sf = -qf - rf;
    let rq = Math.round(qf);
    let rr = Math.round(rf);
    const rs = Math.round(sf);
    const dq = Math.abs(rq - qf);
    const dr = Math.abs(rr - rf);
    const ds = Math.abs(rs - sf);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
    const row = rr | 0;
    if (col < 0 || row < 0 || col >= w || row >= h) return false;
    if (tiles[row * w + col] === _TILE_WALL) return false;
  }
  return true;
}

/** Shared neighbour order keeps route queries and movement in agreement on ties. */
export function downhillCell(nav: NavGrid, field: Uint16Array, c: number): number {
  if (c < 0) return -1;
  const here = field[c] as number;
  if (here === UNREACHABLE || here === 0) return -1;
  const w = nav.w;
  const h = nav.h;
  const cz = (c / w) | 0;
  const cx = c - cz * w;
  const parity = cz & 1;
  const dUp = c + parity - w;
  const dDn = c + parity + w;
  const free = freeBits(nav.walk, w, h, w - 1, h - 1, c, cx, cz, parity, dUp, dDn);
  const roomy = free & ((free << 1) | (free >> 5) | (free >> 1) | (free << 5));
  // Only a cell behind a gap has no roomy step that leads down.
  for (let pass = 0; pass < 2; pass++) {
    const bits = pass === 0 ? roomy : free ^ roomy;
    if (!bits) continue;
    let best = here;
    let next = -1;
    if (bits & 1 && (field[c + 1] as number) < best) {
      best = field[c + 1] as number;
      next = c + 1;
    }
    if (bits & 2 && (field[dDn] as number) < best) {
      best = field[dDn] as number;
      next = dDn;
    }
    if (bits & 4 && (field[dDn - 1] as number) < best) {
      best = field[dDn - 1] as number;
      next = dDn - 1;
    }
    if (bits & 8 && (field[c - 1] as number) < best) {
      best = field[c - 1] as number;
      next = c - 1;
    }
    if (bits & 16 && (field[dUp - 1] as number) < best) {
      best = field[dUp - 1] as number;
      next = dUp - 1;
    }
    if (bits & 32 && (field[dUp] as number) < best) {
      best = field[dUp] as number;
      next = dUp;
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
  const w = nav.w;
  const walk = nav.walk;
  let cell = cellAt(nav, ax, az);
  // A fixed stride can skip a wall corner between two clear samples. Cross the
  // next facing edge instead. Step just beyond it to resolve shared vertices.
  let t = 0;
  while (cell !== end) {
    if (cell < 0 || walk[cell] !== 1) return false;
    const row = (cell / w) | 0;
    const col = cell - row * w;
    const cx = (col + (row & 1) * 0.5 + 0.5) * _HEX_W;
    const cz = (row + 0.5) * _HEX_ROW;
    let exit = 1;
    for (let edge = 0; edge < 6; edge++) {
      const nx = _EDGE_NX[edge] as number;
      const nz = _EDGE_NZ[edge] as number;
      const speed = nx * dx + nz * dz;
      if (speed <= 0) continue;
      const distance = _HEX_APOTHEM + nx * (cx - ax) + nz * (cz - az);
      const frac = distance / speed;
      if (frac < exit) exit = frac;
    }
    if (exit >= 1 - 1e-10) return true;
    const next = exit + 1e-10;
    if (next <= t) return false;
    t = next;
    cell = cellAt(nav, ax + t * dx, az + t * dz);
  }
  return true;
}
