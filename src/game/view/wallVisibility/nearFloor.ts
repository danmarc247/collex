import { HEX_DIRS } from '../../../sim/hex';
import { cellIndex, type Level, Tile } from '../../../sim/level';

/** 1 for every wall cell at most `rings` cells from the floor: only those can ever be cut down. */
export function nearFloor(level: Level, rings = 5): Uint8Array {
  const near = new Uint8Array(level.w * level.h);
  let edge: number[] = [];
  for (let i = 0; i < near.length; i++) if (level.tiles[i] === Tile.FLOOR) edge.push(i);
  for (let r = 0; r < rings; r++) {
    const next: number[] = [];
    for (const i of edge) {
      const col = i % level.w;
      const row = Math.floor(i / level.w);
      for (const [dc, dr] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
        const c = col + dc;
        const d = row + dr;
        if (c < 0 || d < 0 || c >= level.w || d >= level.h) continue;
        const k = cellIndex(level, c, d);
        if (near[k] || level.tiles[k] === Tile.FLOOR) continue;
        near[k] = 1;
        next.push(k);
      }
    }
    edge = next;
  }
  return near;
}
