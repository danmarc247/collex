import { freeSteps, hexToWorld, roomySteps } from '../../core';
import { round2 } from '../../math/rounding';
import type { LevelBuilder, Rect } from '../builder';
import { lineOfSight, unsafeSpawn } from '../spawnSafety';
import {
  C_HEX_DIRS_EVEN,
  C_HEX_DIRS_ODD,
  C_HEX_ROW,
  C_HEX_W,
  C_SAFE_RADIUS,
  C_VIEW_RANGE,
  TILE_FLOOR,
} from './constants';

/** Fast BFS over walkable cells matching `LevelBuilder.reach` bit-for-bit. */
export function fastReach(b: LevelBuilder, cx: number, cy: number, bodyClearance = false): Int32Array {
  const w = b.w;
  const h = b.h;
  const n = w * h;
  const dist = new Int32Array(n).fill(-1);
  if (cx < 0 || cy < 0 || cx >= w || cy >= h) return dist;
  const tiles = b.tiles;
  const solid = b.solid;
  const s = cy * w + cx;
  if (tiles[s] !== TILE_FLOOR || solid[s] !== 0) return dist;
  // The hero cannot pass a single 62 cm edge between two blocked neighbours.
  const grid = bodyClearance
    ? { w, h, walk: Uint8Array.from(tiles, (t, i) => Number(t === TILE_FLOOR && !solid[i])) }
    : null;
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  dist[s] = 0;
  queue[tail++] = s;
  while (head < tail) {
    const c = queue[head++] as number;
    const x = c % w;
    const y = (c - x) / w;
    const nextDist = (dist[c] as number) + 1;
    const dirs = (y & 1) === 0 ? C_HEX_DIRS_EVEN : C_HEX_DIRS_ODD;
    const mask = grid ? roomySteps(freeSteps(grid, x, y)) : 63;
    for (let d = 0; d < 6; d++) {
      if (!(mask & (1 << d))) continue;
      const pair = dirs[d] as readonly [number, number];
      const nx = x + pair[0];
      const ny = y + pair[1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (tiles[ni] !== TILE_FLOOR || solid[ni] !== 0 || dist[ni] !== -1) continue;
      dist[ni] = nextDist;
      queue[tail++] = ni;
    }
  }
  return dist;
}

/** Computes the banned-spawn cell mask (start room, `SAFE_RADIUS`, and `VIEW_RANGE` line of sight). */
export function computeBannedCells(
  b: { w: number; h: number; tiles: ArrayLike<number>; roomOf: ArrayLike<number> },
  startRoom: Rect & { id: number },
  sc: { x: number; y: number },
): Uint8Array {
  const w = b.w;
  const h = b.h;
  const tiles = b.tiles;
  const banned = new Uint8Array(w * h);
  const startW = hexToWorld(sc.x, sc.y);
  const roundedStart = { x: round2(startW.x), z: round2(startW.z) };

  const rx0 = Math.max(0, startRoom.x);
  const ry0 = Math.max(0, startRoom.y);
  const rx1 = Math.min(w, startRoom.x + startRoom.w);
  const ry1 = Math.min(h, startRoom.y + startRoom.h);
  for (let y = ry0; y < ry1; y++) {
    const rowOff = y * w;
    for (let x = rx0; x < rx1; x++) {
      if (tiles[rowOff + x] === TILE_FLOOR) banned[rowOff + x] = 1;
    }
  }

  const padX = Math.ceil(C_VIEW_RANGE / C_HEX_W) + 2;
  const padY = Math.ceil(C_VIEW_RANGE / C_HEX_ROW) + 2;
  const vx0 = Math.max(0, sc.x - padX);
  const vy0 = Math.max(0, sc.y - padY);
  const vx1 = Math.min(w, sc.x + padX + 1);
  const vy1 = Math.min(h, sc.y + padY + 1);
  const pt = { x: 0, z: 0 };
  for (let y = vy0; y < vy1; y++) {
    const wz = (y + 0.5) * C_HEX_ROW;
    const dz = wz - startW.z;
    if (Math.abs(dz) >= C_VIEW_RANGE + 0.02) continue;
    const rowOff = y * w;
    const rowShift = (y & 1) * 0.5 + 0.5;
    pt.z = wz;
    for (let x = vx0; x < vx1; x++) {
      const i = rowOff + x;
      if (banned[i] || tiles[i] !== TILE_FLOOR) continue;
      const wx = (x + rowShift) * C_HEX_W;
      const d = Math.hypot(wx - startW.x, dz);
      if (d < C_SAFE_RADIUS) {
        banned[i] = 1;
      } else if (d < C_VIEW_RANGE) {
        pt.x = wx;
        if (lineOfSight(b, pt, startW)) banned[i] = 1;
      }
      // The unjittered fallback must also be safe after rounding to world coordinates.
      if (
        !banned[i] &&
        d < C_VIEW_RANGE + 0.02 &&
        unsafeSpawn(b, { x: round2(wx), z: round2(wz) }, roundedStart)
      )
        banned[i] = 1;
    }
  }
  return banned;
}

// ---------------------------------------------------------------- geometry helpers

/** Room ids on the shortest room-graph path from `from` to `to` (both included). */
export function routeRooms(
  count: number,
  links: readonly (readonly [number, number])[],
  from: number,
  to: number,
): number[] {
  const adj: number[][] = Array.from({ length: count }, () => []);
  for (const [a, c] of links) {
    adj[a]?.push(c);
    adj[c]?.push(a);
  }
  const parent = new Array<number>(count).fill(-2);
  parent[from] = -1;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    for (const nb of adj[c] ?? []) {
      if (parent[nb] !== -2) continue;
      parent[nb] = c;
      queue.push(nb);
    }
  }
  if (parent[to] === -2) return [];
  const path: number[] = [];
  for (let c = to; c !== -1; c = parent[c] as number) path.push(c);
  return path.reverse();
}
