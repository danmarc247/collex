/** Puts the floor hazards of a level in their places: a pure function of the level and its seed. */
import { HEX_DIRS, hexToWorld, worldToHex } from '../hex';
import { type Level, levelRoute, type Room, roomInMetres, Tile } from '../level';
import { createRng, deriveSeed, type Rng } from '../rng';
import {
  addArcPylon,
  addCoolantConduit,
  addPressureVent,
  addSlagCanister,
  createTrapSimState,
  HAZARD_TUNING,
  type SectorNumber,
  type TrapSimState,
} from './trapsAndDestructibles';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

function resolveHazardSectorNumber(sceneId: string, depth: number): SectorNumber {
  if (sceneId === 'stacks') {
    const scaled = 2 + Math.floor(Math.max(0, depth - 1) / 3);
    return clamp(scaled, 2, 5) as SectorNumber;
  }
  return 2;
}

function isWalkableFloorCell(level: Level, x: number, z: number): boolean {
  const { col, row } = worldToHex(x, z);
  if (col < 0 || row < 0 || col >= level.w || row >= level.h) return false;
  return level.tiles[row * level.w + col] === Tile.FLOOR;
}

/** How far a strip of floor stays open from a point in a direction, in metres, at most `max`. */
function openDistance(level: Level, x: number, z: number, dirX: number, dirZ: number, max: number): number {
  // A strip, because a line along the border of two cells would count as open beside a wall.
  const open = (d: number) =>
    [-0.15, 0, 0.15].every((s) =>
      isWalkableFloorCell(level, x + dirX * d - dirZ * s, z + dirZ * d + dirX * s),
    );
  let n = 0;
  while ((n + 1) * 0.05 <= max && open((n + 1) * 0.05)) n++;
  return n * 0.05;
}

const START_SAFE_RADIUS = 3.0;
/** Free metres around the start, and between two jets or tripwires. */
const LINE_START_GAP = 6;
const LINE_GAP = 2.5;
const MAX_LEVEL_VENTS = 8;
const MAX_LEVEL_PYLONS = 6;
const MAX_LEVEL_SLAG = 6;
const MAX_LEVEL_COOLANT = 4;
/** Free metres around a canister or pipe. */
const WALL_ITEM_GAP = 1.2;

interface HazardLine {
  readonly x: number;
  readonly z: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly length: number;
}

/** A jet along the longer axis of a room, as far back and as long as the floor is open; null if it does not fit. */
function jetInRoom(level: Level, cells: Room): HazardLine | null {
  const room = roomInMetres(cells);
  const dirX = room.w >= room.h ? 1 : 0;
  const dirZ = 1 - dirX;
  if (!isWalkableFloorCell(level, room.x, room.z)) return null;
  const back = openDistance(level, room.x, room.z, -dirX, -dirZ, Math.max(room.w, room.h) * 0.5 - 1);
  const x = room.x - dirX * back;
  const z = room.z - dirZ * back;
  const length = openDistance(level, x, z, dirX, dirZ, HAZARD_TUNING.vent.range);
  return length >= 2.5 ? { x, z, dirX, dirZ, length } : null;
}

/** A tripwire across the middle of a room; null if it does not fit. */
function wireInRoom(level: Level, cells: Room): HazardLine | null {
  const { x, z, w, h } = roomInMetres(cells);
  const dirX = w >= h ? 0 : 1;
  const dirZ = 1 - dirX;
  if (!isWalkableFloorCell(level, x, z)) return null;
  const half = Math.min(openDistance(level, x, z, dirX, dirZ, 2), openDistance(level, x, z, -dirX, -dirZ, 2));
  return half >= 1 ? { x: x - dirX * half, z: z - dirZ * half, dirX, dirZ, length: half * 2 } : null;
}

/** Points on a hazard's line, at most 0.25 m apart, both ends included. */
function pointsOn(line: HazardLine): { x: number; z: number }[] {
  const n = Math.ceil(line.length / 0.25);
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: line.x + (line.dirX * line.length * i) / n,
    z: line.z + (line.dirZ * line.length * i) / n,
  }));
}

type Point = { x: number; z: number };

/** Most samples lie in other rooms. Preserve the exact radial test near the clearance boundary. */
function clearOf(taken: readonly Point[], p: Point, gap: number): boolean {
  for (const t of taken) {
    const dx = p.x - t.x;
    if (Math.abs(dx) >= gap) continue;
    const dz = p.z - t.z;
    if (Math.abs(dz) < gap && Math.hypot(dx, dz) < gap) return false;
  }
  return true;
}

interface Candidate {
  room: Room;
  x: number;
  z: number;
  distance: number;
}

interface Placement {
  route: ReturnType<typeof levelRoute>;
  rooms: Candidate[];
}

const nearer = (a: Candidate, b: Candidate) => a.distance - b.distance || a.room.id - b.room.id;

/** Usually the closest room fits. Only order the rest after a miss, preserving seeded tie breaks. */
function* nearest(rooms: Candidate[], spot: Point) {
  let first: Candidate | undefined;
  for (const candidate of rooms) {
    candidate.distance = Math.hypot(candidate.x - spot.x, candidate.z - spot.z);
    if (!first || nearer(candidate, first) < 0) first = candidate;
  }
  if (!first) return;
  yield first;
  rooms.sort(nearer);
  for (const candidate of rooms) if (candidate !== first) yield candidate;
}

/**
 * Jets and tripwires in turn at even distances along the way from the start to the exit, each in the
 * nearest room where it fits, so that the player meets one every so often. None reaches the start and
 * none crosses another.
 */
function placeAlongRoute(level: Level, state: TrapSimState, rng: Rng, { route, rooms }: Placement): void {
  const total = MAX_LEVEL_VENTS + MAX_LEVEL_PYLONS;
  const free = rooms.filter(
    (r) => Math.hypot(r.x - level.start.x, r.z - level.start.z) >= START_SAFE_RADIUS + 2,
  );
  const taken: Point[] = [];
  const isClear = (samples: Point[]) =>
    samples.every(
      (p) =>
        Math.hypot(p.x - level.start.x, p.z - level.start.z) >= LINE_START_GAP + 0.25 &&
        clearOf(taken, p, LINE_GAP + 0.25),
    );
  for (let i = 0; i < total; i++) {
    const spot = route[Math.floor(((i + 0.5) / total) * route.length)];
    if (!spot) return;
    const jet = state.pressureVents.length / MAX_LEVEL_VENTS <= state.arcPylons.length / MAX_LEVEL_PYLONS;
    for (const candidate of nearest(free, spot)) {
      const { room } = candidate;
      const line = jet ? jetInRoom(level, room) : wireInRoom(level, room);
      if (!line) continue;
      const samples = pointsOn(line);
      if (!isClear(samples)) continue;
      free.splice(free.indexOf(candidate), 1);
      taken.push(...samples);
      if (jet)
        addPressureVent(state, {
          id: `vent_${room.id}_${state.pressureVents.length}`,
          x: r4(line.x),
          z: r4(line.z),
          dirX: line.dirX,
          dirZ: line.dirZ,
          range: r4(line.length),
          phaseSteps: rng.int(0, HAZARD_TUNING.vent.intervalSteps - 1),
        });
      else
        addArcPylon(state, {
          id: `pylon_${room.id}_${state.arcPylons.length}`,
          ax: r4(line.x),
          az: r4(line.z),
          bx: r4(line.x + line.dirX * line.length),
          bz: r4(line.z + line.dirZ * line.length),
        });
      break;
    }
  }
}

/** Floor cells of a room that touch a wall. */
function cellsAtWall(level: Level, room: Room): { x: number; z: number }[] {
  const tile = (col: number, row: number) => level.tiles[row * level.w + col];
  const out: { x: number; z: number }[] = [];
  for (let row = room.y; row < room.y + room.h; row++)
    for (let col = room.x; col < room.x + room.w; col++) {
      if (tile(col, row) !== Tile.FLOOR) continue;
      if ((HEX_DIRS[row & 1] ?? []).some(([c, r]) => tile(col + c, row + r) === Tile.WALL))
        out.push(hexToWorld(col, row));
    }
  return out;
}

/**
 * Canisters and coolant pipes, each kind at even distances along the way to the exit, against a wall
 * of the nearest room that has a free place. They do not block the way, so none stands in the open.
 */
function placeAtWalls(level: Level, state: TrapSimState, rng: Rng, { route, rooms }: Placement): void {
  const taken = [
    ...state.pressureVents.flatMap((v) => pointsOn({ ...v, length: v.range })),
    ...state.arcPylons.flatMap((p) => {
      const length = Math.hypot(p.bx - p.ax, p.bz - p.az);
      return pointsOn({
        x: p.ax,
        z: p.az,
        dirX: (p.bx - p.ax) / length,
        dirZ: (p.bz - p.az) / length,
        length,
      });
    }),
    ...level.props,
    ...level.stations,
  ].map(({ x, z }) => ({ x, z }));
  const isFree = (p: { x: number; z: number }) =>
    Math.hypot(p.x - level.start.x, p.z - level.start.z) >= LINE_START_GAP &&
    Math.hypot(p.x - level.exit.x, p.z - level.exit.z) >= START_SAFE_RADIUS &&
    clearOf(taken, p, WALL_ITEM_GAP);
  const place = (total: number, add: (room: Room, x: number, z: number, i: number) => void) => {
    for (let i = 0; i < total; i++) {
      const spot = route[Math.floor(((i + 0.5) / total) * route.length)];
      if (!spot) return;
      for (const { room } of nearest(rooms, spot)) {
        const cells = cellsAtWall(level, room).filter(isFree);
        const cell = cells[rng.int(0, Math.max(0, cells.length - 1))];
        if (!cell) continue;
        taken.push(cell);
        add(room, r4(cell.x), r4(cell.z), i);
        break;
      }
    }
  };
  place(MAX_LEVEL_SLAG, (room, x, z, i) => addSlagCanister(state, { id: `slag_${room.id}_${i}`, x, z }));
  place(MAX_LEVEL_COOLANT, (room, x, z, i) =>
    addCoolantConduit(state, { id: `coolant_${room.id}_${i}`, x, z }),
  );
}

export function buildWorldFloorHazardsState(level: Level, sceneId: string, tilesetId: string): TrapSimState {
  const seed = deriveSeed(level.seed, `floor_hazards:${sceneId}:${tilesetId}`);
  const rng = createRng(seed);
  const sector = resolveHazardSectorNumber(sceneId, level.depth);
  const state = createTrapSimState({ seed, sector });

  const rooms = level.rooms
    .filter((r) => r.kind !== 'start' && r.kind !== 'vendor' && r.w >= 3 && r.h >= 3)
    .map((room) => {
      const { x, z } = roomInMetres(room);
      return { room, x, z, distance: 0 };
    });
  const placement = { route: levelRoute(level), rooms };
  placeAlongRoute(level, state, rng, placement);
  placeAtWalls(level, state, rng, placement);
  return state;
}
