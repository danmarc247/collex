/**
 * Puts one point of interest on a finished floor: a locked store or a rigged offer, in a room beside the
 * shortest way. It runs after the generator with its own random source, so no other layout changes, and
 * takes its enemies from the packs the floor already has.
 */
import { createRng, deriveSeed, HEX_DIRS, HEX_W, hexToWorld, type Rng, worldToHex } from '../core';
import { clearOfWalls } from './playView';
import { POINT } from './pointsOfInterest.data';
import { levelRoute } from './route';
import { type Level, type PointOfInterest, type Room, type Spawn, Tile } from './schema';
import { lineOfSight, unsafeSpawn } from './spawnSafety';

type Spot = { readonly x: number; readonly z: number };

function createGrid(level: Level) {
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
type Grid = ReturnType<typeof createGrid>;

/** Rooms beside the way, each with the cells that can hold the point: those no wall hides, if there are any. */
function sideRooms(level: Level, grid: Grid) {
  const route = levelRoute(level).map(grid.cellOf);
  const onRoute = new Set(route);
  // Rooms may overlap, and every centre has to stay reachable.
  const centres = new Set(
    level.rooms.map((r) => (r.y + Math.floor(r.h / 2)) * level.w + r.x + Math.floor(r.w / 2)),
  );
  const maxSteps = Math.floor(POINT.maxDetour / HEX_W);
  const steps = grid.walk(route.filter(grid.open), maxSteps);
  return level.rooms
    .filter((room) => room.kind === 'combat' || room.kind === 'anchor')
    .map((room) => ({ room, cells: grid.cells(room) }))

    .map(({ room, cells }) => {
      const spots = cells.filter(
        (cell) =>
          !centres.has(cell) &&
          !onRoute.has(cell) &&
          (steps.get(cell) ?? 0) >= 4 &&
          Math.hypot(grid.at(cell).x - level.start.x, grid.at(cell).z - level.start.z) > POINT.sight &&
          grid.free(cell) &&
          grid.canBlock(cell),
      );
      // Against a wall it blocks nothing and is easy to read.
      const walled = (cell: number) => grid.ring(cell).some((n) => level.tiles[n] === Tile.WALL);
      const shown = spots.filter((cell) => clearOfWalls(level, grid.at(cell), POINT.showFrom));
      const pool = shown.length > 0 ? shown : spots;
      const best = pool.filter(walled);
      return { room, shown: shown.length > 0, spots: best.length > 0 ? best : pool };
    })
    .filter(({ spots }) => spots.length > 0);
}

/** Packs that may move: neither the guards of the exit nor a single straggler. */
function freePacks(level: Level): { pack: number; members: Spawn[] }[] {
  const fixed = new Set(level.rooms.filter((r) => r.kind === 'elite' || r.kind === 'boss').map((r) => r.id));
  const packs = new Map<number, Spawn[]>();
  for (const s of level.spawns) packs.set(s.pack, [...(packs.get(s.pack) ?? []), s]);
  return Array.from(packs, ([pack, members]) => ({ pack, members })).filter(
    ({ members }) =>
      members.length >= POINT.minPack && !members.some((s) => fixed.has(s.room) || s.kind === 'understudy'),
  );
}

/** Quarter turn away from the wall behind a cell, as the generator turns its furniture. */
function turnFromWall(level: Level, cell: number): number {
  const wall = (n: number) => level.tiles[n] === Tile.WALL;
  if (wall(cell - level.w)) return 0;
  if (wall(cell - 1)) return 1;
  if (wall(cell + level.w)) return 2;
  return wall(cell + 1) ? 3 : 0;
}

/** Where the ambush appears: near the offer on foot, out of its sight where the floor allows it. */
function ambushCells(level: Level, grid: Grid, from: number, count: number, rng: Rng): number[] {
  const offer = grid.at(from);
  const cells = [...grid.walk([from], Math.ceil((POINT.ambushReach * 1.5) / HEX_W)).keys()].filter((cell) => {
    const p = grid.at(cell);
    const d = Math.hypot(p.x - offer.x, p.z - offer.z);
    return (
      d >= POINT.ambushFrom &&
      d <= POINT.ambushReach &&
      grid.free(cell) &&
      !unsafeSpawn(level, p, level.start)
    );
  });
  const ranked = cells
    .map((cell) => ({ cell, rank: rng.next() + (lineOfSight(level, grid.at(cell), offer) ? 1 : 0) }))
    .sort((a, b) => a.rank - b.rank || a.cell - b.cell);
  return ranked.slice(0, count).map(({ cell }) => cell);
}

function withPoint(level: Level, point: Omit<PointOfInterest, 'prop'>, rot: number, spawns: Spawn[]): Level {
  const { x, z } = point;
  const kind = point.kind === 'store' ? ('locker' as const) : ('cart' as const);
  return {
    ...level,
    props: [...level.props, { kind, x, z, rot, solid: true, breakable: false }],
    spawns,
    point: { ...point, prop: level.props.length },
  };
}

/** True for an enemy that lies in ambush: the floor starts without it. */
export const isAmbush = (level: Level, spawn: Spawn): boolean =>
  level.point?.kind === 'offer' && level.point.pack === spawn.pack;

/** Enemies a floor starts with. */
export const openingHostiles = (level: Level): number =>
  level.spawns.reduce((n, s) => n + (isAmbush(level, s) ? 0 : 1), 0);

export function placePointOfInterest(level: Level, zoneId: string): Level {
  if (!POINT.zones.includes(zoneId)) return level;
  const rng = createRng(deriveSeed(level.seed, `point-of-interest:${level.depth}`));
  const grid = createGrid(level);
  const rooms = sideRooms(level, grid);
  const packs = freePacks(level);
  const stores = rooms.flatMap(({ room, spots, shown }) =>
    packs
      .filter(({ members }) => members.every((s) => s.room === room.id))
      .slice(0, 1)
      .map(({ pack }) => ({ room, spots, shown, pack })),
  );

  if (stores.length > 0 && rng.chance(0.5)) {
    const open = stores.filter((s) => s.shown);
    const { room, spots, pack } = rng.pick(open.length > 0 ? open : stores);
    const cell = rng.pick(spots);
    return withPoint(
      level,
      { kind: 'store', ...grid.at(cell), pack, room: room.id },
      turnFromWall(level, cell),
      level.spawns,
    );
  }

  // Rooms where a wall would hide the offer come last.
  const order = rng.shuffle([...rooms]).sort((a, b) => Number(b.shown) - Number(a.shown));
  for (const { room, spots } of order) {
    const cell = rng.pick(spots);
    const at = grid.at(cell);
    const far = ({ members }: { members: Spawn[] }) =>
      Math.min(...members.map((s) => Math.hypot(s.x - at.x, s.z - at.z)));
    const nearest = packs.map((p) => ({ ...p, d: far(p) })).sort((a, b) => a.d - b.d || a.pack - b.pack)[0];
    if (!nearest) return level;
    const cells = ambushCells(level, grid, cell, nearest.members.length, rng);
    if (cells.length < nearest.members.length) continue;
    const lead =
      nearest.members.find((s) => s.elite) ?? nearest.members.find((s) => !s.support) ?? nearest.members[0];
    const spawns = level.spawns.map((s) => {
      const i = nearest.members.indexOf(s);
      return i < 0
        ? s
        : { ...s, ...grid.at(cells[i] as number), room: room.id, elite: s.elite || s === lead };
    });
    return withPoint(
      level,
      { kind: 'offer', ...at, pack: nearest.pack, room: room.id },
      turnFromWall(level, cell),
      spawns,
    );
  }
  return level;
}
