/**
 * Where the Zone boss enters: on open floor it fits on, in the part of the level from which it can walk
 * to the player. A tile alone says nothing about that, a one-cell corridor is walkable for everybody else.
 */
import { freeSteps, HEX_DIRS, openFloor, roomySteps } from '../core';
import { NAV } from '../tuning';

export interface WorldPoint {
  readonly x: number;
  readonly z: number;
}

export interface WalkableTileCandidate {
  readonly x: number;
  readonly z: number;
  readonly col?: number;
  readonly row?: number;
  readonly walkable?: boolean;
}

export interface BossSpawnSelection {
  readonly x: number;
  readonly z: number;
  readonly col?: number;
  readonly row?: number;
  readonly distanceM: number;
  readonly usedFallback: boolean;
}

/** Minimum Euclidean distance in metres from K-04 for the summoned boss spawn tile. */
export const BOSS_SPAWN_MIN_DISTANCE_M = 8;

/** An area below this many cells (about 1 m² each) is a pocket between props. No fight fits in it. */
const MIN_ARENA_CELLS = 60;

/** The boss finds its way over at most `NAV.maxCost`. The rest is left for a player who walks on. */
const MAX_BOSS_STEPS = (0.75 * NAV.maxCost) / NAV.straight;

interface TileGrid {
  readonly w: number;
  readonly h: number;
  readonly walk: Uint8Array;
  readonly tiles: ReadonlyMap<number, WalkableTileCandidate>;
}

/** Null when a tile has no place on the hex grid. */
function gridOf(tiles: readonly WalkableTileCandidate[]): TileGrid | null {
  // Include the blocked outer border so diagonal steps cannot wrap into the next row.
  let w = 0;
  let h = 0;
  for (const { col, row } of tiles) {
    if (col === undefined || row === undefined) return null;
    w = Math.max(w, col + 2);
    h = Math.max(h, row + 2);
  }
  const walk = new Uint8Array(w * h);
  const byCell = new Map<number, WalkableTileCandidate>();
  for (const tile of tiles) {
    const cell = (tile.row as number) * w + (tile.col as number);
    walk[cell] = 1;
    byCell.set(cell, tile);
  }
  return { w, h, walk, tiles: byCell };
}

/** Cells a person can walk to from `start` within `maxSteps`, nearest first. */
function reachableFrom(grid: TileGrid, start: number, maxSteps = Infinity): number[] {
  const { w } = grid;
  const away = new Int32Array(grid.walk.length).fill(-1);
  away[start] = 0;
  const reached = [start];
  for (const cell of reached) {
    const walked = away[cell] as number;
    if (walked >= maxSteps) break;
    const row = Math.floor(cell / w);
    const steps = roomySteps(freeSteps(grid, cell % w, row));
    (HEX_DIRS[row & 1] ?? []).forEach(([dc, dr], d) => {
      const next = cell + dr * w + dc;
      if (!(steps & (1 << d)) || away[next] !== -1) return;
      away[next] = walked + 1;
      reached.push(next);
    });
  }
  return reached;
}

/** Groups of tiles from the best place for a boss to the last resort. */
function* placesFor(tiles: readonly WalkableTileCandidate[], player: WorldPoint) {
  const grid = gridOf(tiles);
  const start = nearest(tiles, player, 0);
  if (grid && start) {
    const at = (cells: readonly number[]) => cells.map((c) => grid.tiles.get(c) as WalkableTileCandidate);
    const home = (start.tile.row as number) * grid.w + (start.tile.col as number);
    const { area, sizes } = openFloor(grid);
    // First cell of each area close by. The map keeps the order in which the player gets to them on foot.
    const entries = new Map<number, number>();
    for (const cell of reachableFrom(grid, home, MAX_BOSS_STEPS)) {
      const id = area[cell] as number;
      if (id && !entries.has(id)) entries.set(id, cell);
    }
    const near = [...entries];
    const isArena = ([id]: [number, number]) => (sizes[id] as number) >= MIN_ARENA_CELLS;
    for (const [id, entry] of [...near.filter(isArena), ...near.filter((a) => !isArena(a))]) {
      // `bossRoute.ts` leads the boss to the cell of its area closest to the player, over open floor alone.
      const open = { ...grid, walk: Uint8Array.from(area, (a) => (a === id ? 1 : 0)) };
      yield at(reachableFrom(open, entry, MAX_BOSS_STEPS));
    }
    const reachable = reachableFrom(grid, home);
    yield at(reachable.filter((cell) => area[cell]));
    yield at(
      [...grid.tiles.keys()].filter((cell) => (sizes[area[cell] as number] as number) >= MIN_ARENA_CELLS),
    );
    yield at(reachable);
  }
  yield tiles;
}

function nearest(tiles: readonly WalkableTileCandidate[], from: WorldPoint, minDistanceM: number) {
  let best: { tile: WalkableTileCandidate; dist: number } | null = null;
  for (const tile of tiles) {
    const dist = Math.hypot(tile.x - from.x, tile.z - from.z);
    if (dist >= minDistanceM && (!best || isBefore(tile, dist, best, dist < best.dist)))
      best = { tile, dist };
  }
  return best;
}

function farthest(tiles: readonly WalkableTileCandidate[], from: WorldPoint) {
  let best: { tile: WalkableTileCandidate; dist: number } | null = null;
  for (const tile of tiles) {
    const dist = Math.hypot(tile.x - from.x, tile.z - from.z);
    if (!best || isBefore(tile, dist, best, dist > best.dist)) best = { tile, dist };
  }
  return best;
}

/** Equal distances go by position, so the order of the tiles does not matter. */
function isBefore(
  tile: WalkableTileCandidate,
  dist: number,
  best: { tile: WalkableTileCandidate; dist: number },
  better: boolean,
): boolean {
  if (dist !== best.dist) return better;
  return tile.z !== best.tile.z ? tile.z < best.tile.z : tile.x < best.tile.x;
}

/**
 * The nearest fitting tile at least `minDistanceM` from the player. When the whole level is smaller than
 * that, the farthest walkable tile.
 */
export function selectBossSpawnTile(
  candidates: readonly WalkableTileCandidate[],
  playerPos: WorldPoint,
  minDistanceM = BOSS_SPAWN_MIN_DISTANCE_M,
): BossSpawnSelection {
  const tiles = candidates.filter(
    ({ walkable, x, z }) => walkable !== false && Number.isFinite(x) && Number.isFinite(z),
  );
  const selection = (found: { tile: WalkableTileCandidate; dist: number }, usedFallback: boolean) => {
    const { x, z, col, row } = found.tile;
    return {
      x,
      z,
      ...(col !== undefined && { col }),
      ...(row !== undefined && { row }),
      distanceM: found.dist,
      usedFallback,
    };
  };
  for (const place of placesFor(tiles, playerPos)) {
    const found = nearest(place, playerPos, minDistanceM);
    if (found) return selection(found, false);
  }
  const last = farthest(tiles, playerPos);
  return last ? selection(last, true) : { x: playerPos.x, z: playerPos.z, distanceM: 0, usedFallback: true };
}
