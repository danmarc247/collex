import { HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../core';
import { round2 } from '../math/rounding';
import { SAFE_RADIUS, VIEW_RANGE } from './placementTuning';
import { type Level, Tile } from './schema';

export function unsafeSpawn(
  grid: { w: number; h: number; tiles: ArrayLike<number> },
  point: { x: number; z: number },
  start: { x: number; z: number },
): boolean {
  const d = Math.hypot(point.x - start.x, point.z - start.z);
  return d < SAFE_RADIUS || (d < VIEW_RANGE && lineOfSight(grid, point, start));
}

/** True when the straight line between two world points crosses only floor cells. */
export function lineOfSight(
  b: { w: number; h: number; tiles: ArrayLike<number> },
  a: { x: number; z: number },
  c: { x: number; z: number },
): boolean {
  const dx = c.x - a.x;
  const dz = c.z - a.z;
  const d = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(d / 0.3));
  const bw = b.w;
  const bh = b.h;
  const tiles = b.tiles;
  const halfW = 0.5 * HEX_W;
  const halfRow = 0.5 * HEX_ROW;
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const px = a.x + dx * t - halfW;
    const pz = a.z + dz * t - halfRow;
    const rf = pz / HEX_ROW;
    const qf = px / HEX_W - rf * 0.5;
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
    if (col < 0 || row < 0 || col >= bw || row >= bh) return false;
    if (tiles[row * bw + col] !== Tile.FLOOR) return false;
  }
  return true;
}

export function correctSpawnOffsets(level: Level): void {
  // Jitter can cross the safe radius or expose a sight line around a wall.
  for (const spawn of level.spawns) {
    if (!unsafeSpawn(level, spawn, level.start)) continue;
    const { col, row } = worldToHex(spawn.x, spawn.z);
    const center = hexToWorld(col, row);
    spawn.x = round2(center.x);
    spawn.z = round2(center.z);
  }
}
