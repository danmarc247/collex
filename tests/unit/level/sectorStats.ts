/**
 * Sector statistics for `growing-sectors` (openspec/changes/archive/2026-12-23-growing-sectors): side, floor cells,
 * spawn total, density per 100 floor cells and the sizes of opening packs (packs in rooms whose
 * progress along the walk from start to exit is below 0.25).
 */
import { HEX_DIRS, worldToHex } from '../../../src/sim/core';
import type { Level } from '../../../src/sim/level/schema';
import { Tile } from '../../../src/sim/level/schema';

export interface SectorStats {
  side: number;
  floor: number;
  total: number;
  per100: number;
  /** Member counts of packs whose room has progress below 0.25. */
  openingPacks: number[];
}

const cellOf = (x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return [col, row] as const;
};

/** Hex walk distance from the start over floor without solid props; -1 unreachable. */
function walk(level: Level): Int32Array {
  const { w, h, tiles } = level;
  const solid = new Uint8Array(w * h);
  for (const p of level.props) {
    if (!p.solid) continue;
    const [c, r] = cellOf(p.x, p.z);
    solid[r * w + c] = 1;
  }
  const dist = new Int32Array(w * h).fill(-1);
  const [sx, sy] = cellOf(level.start.x, level.start.z);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    const x = c % w;
    const y = (c - x) / w;
    for (const [dx, dy] of HEX_DIRS[y & 1] as readonly (readonly [number, number])[]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (tiles[n] !== Tile.FLOOR || solid[n] || dist[n] !== -1) continue;
      dist[n] = (dist[c] as number) + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** Progress of each room (walk distance of its centre / that of the exit); 0.5 if the centre is not reached. */
export function roomProgress(level: Level): Map<number, number> {
  const d = walk(level);
  const [ex, ey] = cellOf(level.exit.x, level.exit.z);
  const exitD = Math.max(1, d[ey * level.w + ex] as number);
  const out = new Map<number, number>();
  for (const r of level.rooms) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    const v = d[cy * level.w + cx] as number;
    out.set(r.id, v >= 0 ? v / exitD : 0.5);
  }
  return out;
}

export function sectorStats(level: Level): SectorStats {
  let floor = 0;
  for (let i = 0; i < level.tiles.length; i++) if (level.tiles[i] === Tile.FLOOR) floor++;
  const progress = roomProgress(level);
  const packs = new Map<number, { room: number; n: number }>();
  for (const s of level.spawns) {
    const p = packs.get(s.pack);
    if (p) p.n++;
    else packs.set(s.pack, { room: s.room, n: 1 });
  }
  const openingPacks: number[] = [];
  for (const p of packs.values()) if ((progress.get(p.room) ?? 0.5) < 0.25) openingPacks.push(p.n);
  return {
    side: level.w,
    floor,
    total: level.spawns.length,
    per100: (level.spawns.length / Math.max(1, floor)) * 100,
    openingPacks,
  };
}

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}
