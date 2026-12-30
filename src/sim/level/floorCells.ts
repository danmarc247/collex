/** The walkable cells of a finished floor, for whoever moves or adds something after the generator. */
import { HEX_DIRS, hexToWorld, worldToHex } from '../core';
import { type Level, type Room, Tile } from './schema';

type Spot = { readonly x: number; readonly z: number };

export function createFloorCells(level: Level) {
  const { w, tiles } = level;
  const cellOf = (p: Spot) => {
    const { col, row } = worldToHex(p.x, p.z);
    return row * w + col;
  };
  const solid = new Set(level.props.filter((p) => p.solid).map(cellOf));
  const taken = new Set([...level.props, ...level.spawns, ...level.stations, ...level.lights].map(cellOf));
  const open = (cell: number) => tiles[cell] === Tile.FLOOR && !solid.has(cell);
  /** The six cells around one, in order. Floor never lies on the edge of the grid. */
  const ring = (cell: number) => {
    const row = Math.floor(cell / w);
    return (HEX_DIRS[row & 1] ?? []).map(([dc, dr]) => (row + dr) * w + (cell % w) + dc);
  };
  return {
    cellOf,
    open,
    ring,
    at: (cell: number) => hexToWorld(cell % w, Math.floor(cell / w)),
    free: (cell: number) => open(cell) && !taken.has(cell),
    /** A prop here cannot cut the floor in two: its open neighbours are one connected run. */
    canBlock(cell: number) {
      const around = ring(cell).map(open);
      const runs = around.filter((is, i) => is && !around[(i + 5) % 6]).length;
      return runs <= 1 && around.filter(Boolean).length >= 3;
    },
    /** Steps on foot from the given cells, up to `max`. */
    walk(from: readonly number[], max: number) {
      const steps = new Map<number, number>();
      const queue = from.filter((cell) => tiles[cell] === Tile.FLOOR);
      for (const cell of queue) steps.set(cell, 0);
      for (let i = 0; i < queue.length; i++) {
        const cell = queue[i] as number;
        const next = (steps.get(cell) as number) + 1;
        if (next > max) break;
        for (const n of ring(cell)) {
          if (!open(n) || steps.has(n)) continue;
          steps.set(n, next);
          queue.push(n);
        }
      }
      return steps;
    },
    cells(room: Room) {
      const out: number[] = [];
      for (let row = room.y; row < room.y + room.h; row++)
        for (let col = room.x; col < room.x + room.w; col++) out.push(row * w + col);
      return out;
    },
  };
}
export type FloorCells = ReturnType<typeof createFloorCells>;
