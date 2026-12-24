/**
 * Where light walls stand: a pure function of the level. They exist only in the view; the level, the
 * simulation, paths and the minimap know nothing of them.
 */
import { HEX_R, HEX_ROW, HEX_W, hexToWorld } from '../../../../sim/core';
import { type Level, type Room, Tile } from '../../../../sim/level';
import { seedOf, viewRng } from '../rng';
import type { TilesetId } from '../tilesets';
import { HERO_HEIGHT_M } from '../tuning';
import { LIGHT_WALL, LIGHT_WALLS, type LightWallKind } from './lightWallTuning';

export type WallSide = 'north' | 'west' | 'south' | 'east';
/** The resting camera looks north-west, so it sees the first two from the front. */
const SIDES: readonly WallSide[] = ['north', 'west', 'south', 'east'];
const inSight = (side: WallSide): boolean => side === 'north' || side === 'west';

export interface WallRun {
  readonly side: WallSide;
  readonly length: number;
  /** Middle of the run on the outer face of the room's wall. */
  readonly x: number;
  readonly z: number;
  /** Direction into the room. */
  readonly nx: number;
  readonly nz: number;
  /** Thickness of the room's wall, from its outer face to the floor. */
  readonly wall: number;
}

export interface LightWall {
  readonly room: number;
  readonly side: WallSide;
  readonly kind: LightWallKind;
  /** True for the wall that marks the way out. */
  readonly destination: boolean;
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
  readonly width: number;
  readonly foot: number;
  readonly top: number;
  /** From the panel to the first floor of the room. */
  readonly toFloor: number;
}

export function lightWallWidth(run: number, hub: boolean): number {
  const { width, inset } = LIGHT_WALL;
  return Math.min(hub ? width.hub : width.sector, Math.max(width.min, run - inset));
}

/** Light walls of a sector with `rooms` rooms that could carry one. */
export function lightWallCount(rooms: number): number {
  if (rooms === 0) return 0;
  return Math.min(LIGHT_WALL.most, 1 + Math.floor(rooms / LIGHT_WALL.roomsPerWall));
}

const tileAt = (level: Level, col: number, row: number): number =>
  col < 0 || row < 0 || col >= level.w || row >= level.h
    ? Tile.VOID
    : (level.tiles[row * level.w + col] ?? Tile.VOID);

/** The longest unbroken wall on one side of the room, or null if that side cannot carry a light wall. */
function runOf(level: Level, room: Room, side: WallSide): WallRun | null {
  const across = side === 'north' || side === 'south';
  const count = across ? room.w : room.h;
  const step = across ? HEX_W : HEX_ROW;
  const line =
    side === 'north'
      ? room.y - 1
      : side === 'south'
        ? room.y + room.h
        : side === 'west'
          ? room.x - 1
          : room.x + room.w;
  let from = 0;
  let cells = 0;
  let open = 0;
  for (let i = 0; i < count; i++) {
    const tile = across ? tileAt(level, room.x + i, line) : tileAt(level, line, room.y + i);
    if (tile === Tile.FLOOR) return null;
    open = tile === Tile.WALL ? open + 1 : 0;
    if (open > cells) {
      cells = open;
      from = i + 1 - open;
    }
  }
  const length = cells * step;
  if (length < LIGHT_WALL.minRun) return null;

  const along = across ? hexToWorld(room.x + from, line).x : hexToWorld(line, room.y + from).z;
  const middle = along - step / 2 + length / 2;
  // Every second row is shifted by half a cell, so an upright wall is half a cell thicker.
  const face =
    side === 'north'
      ? hexToWorld(0, line).z - HEX_R
      : side === 'south'
        ? hexToWorld(0, line).z + HEX_R
        : side === 'west'
          ? line * HEX_W
          : (line + 1.5) * HEX_W;
  const sign = side === 'north' || side === 'west' ? 1 : -1;
  const run: WallRun = {
    side,
    length,
    x: across ? middle : face,
    z: across ? face : middle,
    nx: across ? 0 : sign,
    nz: across ? sign : 0,
    wall: across ? 2 * HEX_R : 1.5 * HEX_W,
  };
  return clearBehind(level, run) ? run : null;
}

function clearBehind(level: Level, run: WallRun): boolean {
  const far = LIGHT_WALL.clearBehind + HEX_R;
  const half = run.length / 2 + HEX_R;
  const at = { x: 0, z: 0 };
  const reach = Math.max(far, half);
  const row0 = Math.floor((run.z - reach) / HEX_ROW) - 1;
  const row1 = Math.ceil((run.z + reach) / HEX_ROW) + 1;
  const col0 = Math.floor((run.x - reach) / HEX_W) - 1;
  const col1 = Math.ceil((run.x + reach) / HEX_W) + 1;
  for (let row = row0; row <= row1; row++)
    for (let col = col0; col <= col1; col++) {
      if (tileAt(level, col, row) !== Tile.FLOOR) continue;
      hexToWorld(col, row, at);
      const behind = (run.x - at.x) * run.nx + (run.z - at.z) * run.nz;
      const beside = Math.abs((at.x - run.x) * run.nz - (at.z - run.z) * run.nx);
      if (behind > 0 && behind <= far && beside <= half) return false;
    }
  return true;
}

export function qualifyingRuns(level: Level, room: Room): WallRun[] {
  return SIDES.flatMap((side) => runOf(level, room, side) ?? []);
}

interface Candidate {
  readonly room: Room;
  readonly run: WallRun;
  readonly tie: number;
}

/** In sight of the resting camera first, then the longer one. */
const better = (a: Candidate, b: Candidate): number =>
  Number(inSight(b.run.side)) - Number(inSight(a.run.side)) || b.run.length - a.run.length || a.tie - b.tie;

function place({ room, run }: Candidate, kind: LightWallKind, hub: boolean, destination: boolean): LightWall {
  const { gap, heroes, foot } = LIGHT_WALL;
  return {
    room: room.id,
    side: run.side,
    kind,
    destination,
    x: run.x - run.nx * gap,
    z: run.z - run.nz * gap,
    nx: run.nx,
    nz: run.nz,
    width: lightWallWidth(run.length, hub),
    foot,
    top: (hub ? heroes.hub : heroes.sector) * HERO_HEIGHT_M,
    toFloor: gap + run.wall,
  };
}

function floorCells(level: Level, room: Room): number {
  let n = 0;
  for (let y = room.y; y < room.y + room.h; y++)
    for (let x = room.x; x < room.x + room.w; x++) if (tileAt(level, x, y) === Tile.FLOOR) n++;
  return n;
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

export function resolveLightWalls(level: Level, tilesetId: TilesetId): LightWall[] {
  const { kind } = LIGHT_WALLS[tilesetId];
  if (kind === 'none') return [];
  const hub = level.theme === 'hub';
  const random = viewRng(seedOf(level.seed, level.depth, 9));
  const candidates: Candidate[] = [];
  for (const room of level.rooms) {
    if (room.kind === 'corridor' || (room.kind === 'start' && !hub)) continue;
    // A hub looks the same in every game: there the order of rooms and sides decides.
    const runs = qualifyingRuns(level, room).map((run) => ({ room, run, tie: hub ? 0 : random() }));
    const best = runs.sort(better)[0];
    if (best) candidates.push(best);
  }
  if (hub) {
    const size = new Map(candidates.map((c) => [c, floorCells(level, c.room)]));
    const largest = candidates.sort((a, b) => (size.get(b) ?? 0) - (size.get(a) ?? 0) || better(a, b))[0];
    return largest ? [place(largest, kind, true, true)] : [];
  }

  candidates.sort(better);
  const isDestination = [
    (r: Room) => r.kind === 'exit',
    (r: Room) => r.kind === 'boss',
    (r: Room) => r.anchor,
  ];
  let goal: Candidate | undefined;
  for (const is of isDestination) goal ??= candidates.find((c) => is(c.room));
  const walls = goal ? [place(goal, kind, false, true)] : [];
  const count = lightWallCount(candidates.length);
  for (const c of candidates) {
    if (walls.length >= count) break;
    if (c === goal) continue;
    const wall = place(c, kind, false, false);
    if (apart(wall, level.start) < LIGHT_WALL.fromStart) continue;
    if (walls.every((w) => apart(w, wall) >= LIGHT_WALL.apart)) walls.push(wall);
  }
  return walls;
}
