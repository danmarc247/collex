import { HEX_DIRS, hexToWorld, worldToHex } from '../core';
import { type Level, Tile } from './schema';

/** Shortest way over the floor from the start to the exit in metres, cell by cell; empty if there is none. */
export function levelRoute(level: Level): { x: number; z: number }[] {
  const { w, h, tiles } = level;
  const cellOf = (p: { x: number; z: number }) => {
    const { col, row } = worldToHex(p.x, p.z);
    return col < 0 || row < 0 || col >= w || row >= h ? -1 : row * w + col;
  };
  const from = cellOf(level.start);
  const to = cellOf(level.exit);
  if (from < 0 || to < 0) return [];
  // Search from the exit, so that following `next` leads from the start to the exit.
  const next = new Int32Array(w * h).fill(-1);
  const queue = [to];
  next[to] = to;
  for (let i = 0; i < queue.length && next[from] === -1; i++) {
    const cell = queue[i] as number;
    const row = Math.floor(cell / w);
    const col = cell - row * w;
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      const c = col + dc;
      const r = row + dr;
      const n = r * w + c;
      if (c < 0 || r < 0 || c >= w || r >= h || tiles[n] !== Tile.FLOOR || next[n] !== -1) continue;
      next[n] = cell;
      queue.push(n);
    }
  }
  if (next[from] === -1) return [];
  const route: { x: number; z: number }[] = [];
  for (let cell = from; ; cell = next[cell] as number) {
    const { x, z } = hexToWorld(cell % w, Math.floor(cell / w));
    route.push({ x, z });
    if (cell === to) return route;
  }
}
