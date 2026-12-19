import { HEX_DIRS, hexDistance } from '../hex';
import { createRng, deriveSeed } from '../rng';
import type { LevelBuilder, Rect } from './builder';
import { rectCenter } from './builder';
import { generateLabyrinthMask } from './labyrinthosAdapter';
import { generateRotCaveMask } from './rotAdapter';
import { Tile } from './schema';
import type { SectorTheme } from './tuning';
import { LABYRINTH } from './tuning';

/** Generated room as the labyrinth pass sees it. */
export interface LabyrinthRoom extends Rect {
  id: number;
  template: unknown;
}

/**
 * Whether a sector gets cave interiors. Uses its own RNG stream derived from the
 * level seed, so every other stream (layout, decoration, spawns, lights) stays as it was.
 */
export function labyrinthActive(theme: SectorTheme, levelSeed: number, depth: number): boolean {
  const chance =
    theme === 'stacks' && depth >= LABYRINTH.deepStacksDepth
      ? LABYRINTH.deepStacksChance
      : LABYRINTH.sectorChance[theme];
  return createRng(deriveSeed(levelSeed, 'labyrinth')).chance(chance);
}

/** Room ids that get a cave interior: plain, big enough, not the start, exit or elite room. */
export function labyrinthRooms(
  rooms: readonly LabyrinthRoom[],
  reserved: readonly number[],
  levelSeed: number,
): number[] {
  const rng = createRng(deriveSeed(levelSeed, 'labyrinth:rooms'));
  const out: number[] = [];
  for (const r of rooms) {
    if (r.template || reserved.includes(r.id)) continue;
    if (r.w < LABYRINTH.minRoomSide || r.h < LABYRINTH.minRoomSide) continue;
    if (rng.chance(LABYRINTH.roomChance)) out.push(r.id);
  }
  return out;
}

/** Cave engine: rot-js hex automaton (default) or the Labyrinthos square automaton. */
export type CaveEngine = 'rot' | 'labyrinthos';

/** Rock mask (`1 = floor`) for one chamber from the chosen engine, in chamber-local odd-r order. */
export function caveMask(engine: CaveEngine, room: Rect, seed: number): Uint8Array {
  if (engine === 'labyrinthos')
    return generateLabyrinthMask('cellular', room.w, room.h, seed, LABYRINTH.cellular);
  return generateRotCaveMask(room.w, room.h, seed, { ...LABYRINTH.rot, rowParity: room.y & 1 });
}

/**
 * Carves cellular-automata rock (engine from `LABYRINTH.engine`) into the chosen chambers: rock cells become void
 * (walled later by `enclose`). Corridor lanes and the chamber centre stay floor, and any chamber
 * floor left cut off from `from` is filled in, so connectivity is unchanged.
 * Call after all floor carving and before `b.enclose()`. Returns the ids that were changed.
 */
export function applyLabyrinthInteriors(
  b: LevelBuilder,
  rooms: readonly LabyrinthRoom[],
  ids: readonly number[],
  levelSeed: number,
  from: { x: number; y: number },
  engine: CaveEngine = LABYRINTH.engine,
): number[] {
  const changed = new Set<number>();
  for (const id of ids) {
    const room = rooms[id];
    if (!room) continue;
    const mask = caveMask(engine, room, deriveSeed(levelSeed, `labyrinth:room:${id}`));
    const c = rectCenter(room);
    for (let y = room.y; y < room.y + room.h; y++)
      for (let x = room.x; x < room.x + room.w; x++) {
        const i = b.idx(x, y);
        if (b.roomOf[i] !== id || b.tiles[i] !== Tile.FLOOR || b.lane[i]) continue;
        if (hexDistance(x, y, c.x, c.y) <= LABYRINTH.keepRadius) continue;
        if (mask[(y - room.y) * room.w + (x - room.x)] === 1) continue;
        clear(b, i);
        changed.add(id);
      }
  }
  if (changed.size === 0) return [];

  // Fill chamber pockets the rock cut off from the start.
  const seen = new Uint8Array(b.w * b.h);
  const queue = new Int32Array(b.w * b.h);
  let head = 0;
  let tail = 0;
  if (b.isFloor(from.x, from.y)) {
    const s = b.idx(from.x, from.y);
    seen[s] = 1;
    queue[tail++] = s;
  }
  while (head < tail) {
    const cell = queue[head++] as number;
    const x = cell % b.w;
    const y = (cell - x) / b.w;
    for (const [dx, dy] of HEX_DIRS[y & 1] as readonly (readonly [number, number])[]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!b.isFloor(nx, ny)) continue;
      const n = b.idx(nx, ny);
      if (seen[n]) continue;
      seen[n] = 1;
      queue[tail++] = n;
    }
  }
  for (let i = 0; i < b.tiles.length; i++)
    if (!seen[i] && b.tiles[i] === Tile.FLOOR && changed.has(b.roomOf[i] as number)) clear(b, i);
  return [...changed].sort((a, c) => a - c);
}

function clear(b: LevelBuilder, i: number) {
  b.tiles[i] = Tile.VOID;
  b.surface[i] = 0;
  b.roomOf[i] = -1;
}
