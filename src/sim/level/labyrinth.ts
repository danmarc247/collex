import { HEX_DIRS, hexDistance } from '../hex';
import { createRng, deriveSeed } from '../rng';
import type { LevelBuilder, Rect } from './builder';
import { rectCenter } from './builder';
import { generateRotCaveMask } from './rotAdapter';
import { propLimit } from './scatterTuning';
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

/** Rock mask (`1 = floor`) for one chamber from the rot-js hex automaton, in chamber-local odd-r order. */
export function caveMask(room: Rect, seed: number): Uint8Array {
  return generateRotCaveMask(room.w, room.h, seed, { ...LABYRINTH.rot, rowParity: room.y & 1 });
}

/**
 * Carves cellular-automata rock (rot-js hex automaton) into the chosen chambers: rock cells become void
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
): number[] {
  const changed = new Set<number>();
  for (const id of ids) {
    const room = rooms[id];
    if (!room) continue;
    const mask = caveMask(room, deriveSeed(levelSeed, `labyrinth:room:${id}`));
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

/** Centre-out offsets for the two row parities. Reverse the tie break for the second prop. */
function coverSites(row: number, direction: number) {
  const sites = [];
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      const x = dx * direction,
        y = dy * direction;
      const distance = hexDistance(0, row, x, row + y);
      if (distance > LABYRINTH.keepRadius && distance <= 5) sites.push({ x, y, distance });
    }
  return sites.sort((a, b) => a.distance - b.distance);
}
const searches = [0, 1].map((row) => [coverSites(row, 1), coverSites(row, -1)]);

/** Try the centre of spacious chambers after decoration. Reuse the tileset's density
 * target and the scatter pass's route, spacing, connectivity and budget checks. */
export function addCaveCover(
  b: LevelBuilder,
  ids: readonly number[],
  props: ReturnType<typeof import('./scatter').scatter>,
) {
  if (!ids.length) return;
  const limit = propLimit(b.tiles.reduce((n, t) => n + Number(t === Tile.FLOOR), 0));
  // A drop can scatter 1.2 m from a jittered spawn into the second ring.
  // Blocking that landing cell would force another draw from the loot stream.
  const blocked = new Set<number>();
  for (const { x, z } of b.lights) blocked.add(b.idx(Math.floor(x), Math.floor(z)));
  for (const { x, z } of b.spawns) {
    const col = Math.floor(x),
      row = Math.floor(z);
    for (let y = row - 2; y <= row + 2; y++)
      for (let x = col - 2; x <= col + 2; x++) if (hexDistance(col, row, x, y) <= 2) blocked.add(b.idx(x, y));
  }
  for (const id of ids) {
    const room = b.rooms[id];
    if (!room || props.targets(id, 0).islands < 3) continue;
    const c = rectCenter(room);
    let placed = 0;
    for (const sites of searches[c.y & 1] ?? []) {
      if (b.props.length >= limit) return;
      for (const offset of sites) {
        const x = c.x + offset.x,
          y = c.y + offset.y;
        const i = b.idx(x, y);
        if (
          blocked.has(i) ||
          b.roomOf[i] !== id ||
          !b.isFloor(x, y) ||
          b.lane[i] ||
          b.keep[i] ||
          b.occupied[i]
        )
          continue;
        if (props.add(placed ? 'crate' : 'barrel', x, y, id % 4, 'island')) {
          placed++;
          break;
        }
      }
    }
  }
}
