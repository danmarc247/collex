import {
  freeSteps,
  HEX_DIRS,
  HEX_R,
  HEX_ROW,
  hexToWorld,
  pushCircleOutOfHex,
  terrainRadius,
  worldToHex,
} from '../core';
import { isLineClear } from '../world/nav';
import type { NavGrid } from '../world/sim';
import { projectTangentialSlide } from './heroLocomotion';

const tmpHex = { col: 0, row: 0 };
const tmpWorld = { x: 0, z: 0 };
const tmpProbe = { x: 0, z: 0 };
/** `freeSteps` of a cell without a wall beside it. */
const ALL_FREE = 0b111111;
const _HEX_R = HEX_R;
const _HEX_ROW = HEX_ROW;
const _HEX_DIRS = HEX_DIRS;

let bfsQueue = new Uint32Array(0);
let bfsSeen = new Uint32Array(0);
let bfsStamp = 0;

function blocked(nav: NavGrid, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= nav.w || row >= nav.h) return true;
  return nav.walk[row * nav.w + col] !== 1;
}

/**
 * Pushes a circle out of every blocked hexagonal cell around it across successive passes.
 * Uses exact circle-vs-convex-hexagon geometry so entities glide smoothly along 60-degree
 * and 120-degree hex walls without ever getting stuck on corners.
 * Returns `true` when `pos` is guaranteed clear of all blocked hexes without needing recovery.
 */
function resolvePasses(nav: NavGrid, pos: { x: number; z: number }, r: number): boolean {
  const ring2 = r > _HEX_R;
  const span = ring2 ? Math.ceil((r + _HEX_R) / _HEX_ROW) : 1;
  // Opposing faces at a narrow corner converge slowly. Four passes can leave
  // a residual overlap and trigger a jump back to the cell centre every few ticks.
  for (let pass = 0; pass < 12; pass++) {
    const { col, row } = worldToHex(pos.x, pos.z, tmpHex);
    const inWall = blocked(nav, col, row);
    const free = ring2 ? 0 : freeSteps(nav, col, row);
    if (!ring2 && !inWall && free === ALL_FREE) return true;
    let moved = false;

    // Check owning hex first (in case of deep penetration).
    if (inWall) {
      const c = hexToWorld(col, row, tmpWorld);
      if (pushCircleOutOfHex(pos, c.x, c.z, r)) moved = true;
    }

    if (ring2) {
      for (let dr = -span; dr <= span; dr++) {
        for (let dc = -span; dc <= span; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nc = col + dc;
          const nr = row + dr;
          if (!blocked(nav, nc, nr)) continue;
          const c = hexToWorld(nc, nr, tmpWorld);
          if (pushCircleOutOfHex(pos, c.x, c.z, r)) moved = true;
        }
      }
    } else {
      // Check the 6 hex neighbours directly adjacent to the owning hex.
      const dirs = _HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
      for (let d = 0; d < 6; d++) {
        if (free & (1 << d)) continue;
        const pair = dirs[d] as readonly [number, number];
        const c = hexToWorld(col + pair[0], row + pair[1], tmpWorld);
        if (pushCircleOutOfHex(pos, c.x, c.z, r)) moved = true;
      }
    }

    if (!moved) return !inWall;
  }
  return false;
}

/**
 * BFS outward from the clamped hex cell to find the nearest cell where `nav.walk[c] === 1`
 * and `circleFree(nav, cx, cz, r)` (falling back to nearest `nav.walk[c] === 1` center + resolve).
 * Returns true if `pos` was relocated.
 */
export function recoverToNearestWalkable(nav: NavGrid, pos: { x: number; z: number }, r: number): boolean {
  const { w, h } = nav;
  if (w <= 0 || h <= 0) return false;
  const start = worldToHex(pos.x, pos.z, tmpHex);
  const startCol = start.col;
  const startRow = start.row;
  if (!blocked(nav, startCol, startRow) && circleFree(nav, pos.x, pos.z, r)) return false;

  const size = w * h;
  if (bfsQueue.length < size) {
    bfsQueue = new Uint32Array(size);
    bfsSeen = new Uint32Array(size);
    bfsStamp = 0;
  }
  bfsStamp++;
  if (bfsStamp === 0xffffffff) {
    bfsSeen.fill(0);
    bfsStamp = 1;
  }

  const clampedCol = Math.max(0, Math.min(w - 1, startCol));
  const clampedRow = Math.max(0, Math.min(h - 1, startRow));
  const seed = clampedRow * w + clampedCol;
  bfsSeen[seed] = bfsStamp;
  bfsQueue[0] = seed;
  let head = 0;
  let tail = 1;
  let fallback = -1;

  while (head < tail) {
    const c = bfsQueue[head++] as number;
    const col = c % w;
    const row = (c - col) / w;
    if (nav.walk[c] === 1) {
      if (fallback < 0) fallback = c;
      const world = hexToWorld(col, row, tmpWorld);
      const cx = world.x;
      const cz = world.z;
      if (circleFree(nav, cx, cz, r)) {
        pos.x = cx;
        pos.z = cz;
        return true;
      }
    }
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      const pair = dirs[d] as readonly [number, number];
      const nc = col + pair[0];
      const nr = row + pair[1];
      if (nc < 0 || nr < 0 || nc >= w || nr >= h) continue;
      const next = nr * w + nc;
      if (bfsSeen[next] === bfsStamp) continue;
      bfsSeen[next] = bfsStamp;
      bfsQueue[tail++] = next;
    }
  }

  if (fallback >= 0) {
    const fCol = fallback % w;
    const fRow = (fallback - fCol) / w;
    const world = hexToWorld(fCol, fRow, tmpWorld);
    pos.x = world.x;
    pos.z = world.z;
    resolvePasses(nav, pos, r);
    return true;
  }
  return false;
}

function resolve(nav: NavGrid, pos: { x: number; z: number }, r: number): void {
  if (resolvePasses(nav, pos, r)) return;
  const { col, row } = worldToHex(pos.x, pos.z, tmpHex);
  if (blocked(nav, col, row) || !circleFree(nav, pos.x, pos.z, r)) {
    recoverToNearestWalkable(nav, pos, r);
  }
}

/**
 * Moves a circle by (dx, dz) against the blocked hexagons of the grid, sliding smoothly along
 * 60/120-degree walls. Sub-steps keep each move below half the radius so nothing tunnels.
 */
export function moveCircle(
  nav: NavGrid,
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  r: number,
): void {
  const dist = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(dist / (r * 0.5)));
  const sx = dx / n;
  const sz = dz / n;
  for (let i = 0; i < n; i++) {
    pos.x += sx;
    pos.z += sz;
    resolve(nav, pos, r);
  }
}

/** Moves an enemy: against walls and cover it is narrower than its body, see `terrainRadius`. */
export function moveEnemy(
  nav: NavGrid,
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  bodyRadius: number,
): void {
  moveCircle(nav, pos, dx, dz, terrainRadius(bodyRadius));
}

/** True when a circle at this world point overlaps no blocked hex cell. */
export function circleFree(nav: NavGrid, x: number, z: number, r: number): boolean {
  const { col, row } = worldToHex(x, z, tmpHex);
  const inWall = blocked(nav, col, row);
  if (r <= _HEX_R) {
    const free = freeSteps(nav, col, row);
    if (!inWall && free === ALL_FREE) return true;
    if (inWall) {
      const c = hexToWorld(col, row, tmpWorld);
      tmpProbe.x = x;
      tmpProbe.z = z;
      if (pushCircleOutOfHex(tmpProbe, c.x, c.z, r)) return false;
    }
    const dirs = _HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      if (free & (1 << d)) continue;
      const pair = dirs[d] as readonly [number, number];
      const c = hexToWorld(col + pair[0], row + pair[1], tmpWorld);
      tmpProbe.x = x;
      tmpProbe.z = z;
      if (pushCircleOutOfHex(tmpProbe, c.x, c.z, r)) return false;
    }
    return true;
  }

  const span = Math.ceil((r + _HEX_R) / _HEX_ROW);
  for (let dr = -span; dr <= span; dr++) {
    for (let dc = -span; dc <= span; dc++) {
      const nc = col + dc;
      const nr = row + dr;
      if (!blocked(nav, nc, nr)) continue;
      const c = hexToWorld(nc, nr, tmpWorld);
      tmpProbe.x = x;
      tmpProbe.z = z;
      if (pushCircleOutOfHex(tmpProbe, c.x, c.z, r)) return false;
    }
  }
  return true;
}

/** Moves the player circle, recovers if trapped at rest, and projects velocity along wall tangents. */
export function moveAndSlidePlayer(
  nav: NavGrid,
  pos: { x: number; z: number },
  vel: { x: number; z: number },
  mx: number,
  mz: number,
  bodyRadius: number,
  dodging: boolean,
): number {
  const ox = pos.x;
  const oz = pos.z;
  if (mx !== 0 || mz !== 0) {
    moveCircle(nav, pos, mx, mz, bodyRadius);
    if (!dodging) {
      const pushX = pos.x - (ox + mx);
      const pushZ = pos.z - (oz + mz);
      if (pushX * pushX + pushZ * pushZ > 1e-12) {
        const slid = projectTangentialSlide(vel.x, vel.z, pushX, pushZ);
        vel.x = slid.vx;
        vel.z = slid.vz;
      }
    }
  } else {
    // A neighbouring door can close over the rim even when the centre cell is free.
    resolve(nav, pos, bodyRadius);
  }
  return Math.hypot(pos.x - ox, pos.z - oz);
}

/** Clamps a projectile muzzle point so firing against a wall never spawns inside or past the wall. */
export function clampMuzzle(
  nav: NavGrid,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  r: number,
): { x: number; z: number } {
  const tx = ox + dx;
  const tz = oz + dz;
  if (isLineClear(nav, ox, oz, tx, tz) && circleFree(nav, tx, tz, r)) {
    return { x: tx, z: tz };
  }
  const p = { x: ox, z: oz };
  moveCircle(nav, p, dx, dz, Math.max(r, 0.05));
  if (!isLineClear(nav, ox, oz, p.x, p.z)) return { x: ox, z: oz };
  return p;
}
