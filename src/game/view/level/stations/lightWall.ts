/**
 * Where light walls stand: a pure function of the level. They exist only in the view; the level, the
 * simulation, paths and the minimap know nothing of them.
 */
import { HEX_R, HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../../../../sim/core';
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

function panelClearOfFloor(level: Level, run: WallRun, hub: boolean): boolean {
  const x = run.x - run.nx * LIGHT_WALL.gap;
  const z = run.z - run.nz * LIGHT_WALL.gap;
  const half = lightWallWidth(run.length, hub) / 2;
  const at = { col: 0, row: 0 };
  for (let s = -half; s <= half + 1e-6; s += 0.25) {
    const clamped = Math.min(half, s);
    for (let a = 0; a < 8; a++) {
      const px = x - run.nz * clamped + Math.cos((a * Math.PI) / 4) * 0.99;
      const pz = z + run.nx * clamped + Math.sin((a * Math.PI) / 4) * 0.99;
      worldToHex(px, pz, at);
      if (tileAt(level, at.col, at.row) === Tile.FLOOR) return false;
    }
  }
  return true;
}

/**
 * Northern wall run beyond a hub room's rectangle when floor cells bulge north of `room.y`
 * (e.g. curved/stepped rotundas whose outer enclosing wall sits north of `room.y - 1`).
 */
export function outerNorthRun(level: Level, room: Room): WallRun | null {
  const startCol = Math.max(0, room.x);
  const endCol = Math.min(level.w - 1, room.x + room.w - 1);
  if (endCol < startCol) return null;

  let topFloor = room.y;
  for (let row = room.y - 1; row >= 0; row--) {
    let hasFloor = false;
    for (let col = startCol; col <= endCol; col++) {
      if (tileAt(level, col, row) === Tile.FLOOR) {
        hasFloor = true;
        break;
      }
    }
    if (!hasFloor) break;
    topFloor = row;
  }
  if (topFloor >= room.y) return null;

  const line = topFloor - 1;
  if (line < 0) return null;

  let minCol = endCol + 1;
  let maxCol = startCol - 1;
  for (let row = topFloor; row <= Math.min(level.h - 1, topFloor + 1); row++) {
    for (let col = startCol; col <= endCol; col++) {
      if (tileAt(level, col, row) !== Tile.FLOOR) continue;
      if (col < minCol) minCol = col;
      if (col > maxCol) maxCol = col;
    }
  }
  if (maxCol < minCol) return null;

  let from = minCol;
  let cells = 0;
  let open = 0;
  for (let col = minCol; col <= maxCol; col++) {
    const tile = tileAt(level, col, line);
    if (tile === Tile.FLOOR) return null;
    open = tile === Tile.WALL ? open + 1 : 0;
    if (open > cells) {
      cells = open;
      from = col + 1 - open;
    }
  }
  const length = cells * HEX_W;
  if (length < LIGHT_WALL.minRun) return null;

  const along = hexToWorld(from, line).x;
  const run: WallRun = {
    side: 'north',
    length,
    x: along - HEX_W / 2 + length / 2,
    z: hexToWorld(0, line).z - HEX_R,
    nx: 0,
    nz: 1,
    wall: 2 * HEX_R,
  };
  return clearBehind(level, run) && panelClearOfFloor(level, run, true) ? run : null;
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
  if (hub) {
    // Hubs look the same in every game and never place a wall on south or east (away from the resting camera).
    const hubCandidates: Candidate[] = [];
    for (const room of level.rooms) {
      if (room.kind === 'corridor') continue;
      for (const run of qualifyingRuns(level, room)) {
        if (inSight(run.side)) hubCandidates.push({ room, run, tie: 0 });
      }
    }
    if (hubCandidates.length === 0) {
      for (const room of level.rooms) {
        if (room.kind === 'corridor') continue;
        const run = outerNorthRun(level, room);
        if (run) hubCandidates.push({ room, run, tie: 0 });
      }
    }
    const sizes = new Map<Room, number>();
    const sizeOf = (room: Room): number => {
      let n = sizes.get(room);
      if (n === undefined) {
        n = floorCells(level, room);
        sizes.set(room, n);
      }
      return n;
    };
    hubCandidates.sort(
      (a, b) =>
        Number(b.run.side === 'north') - Number(a.run.side === 'north') ||
        apart(a.run, level.start) - apart(b.run, level.start) ||
        sizeOf(b.room) - sizeOf(a.room) ||
        a.room.id - b.room.id,
    );
    const chosen = hubCandidates[0];
    return chosen ? [place(chosen, kind, true, true)] : [];
  }
  const random = viewRng(seedOf(level.seed, level.depth, 9));
  const candidates: Candidate[] = [];
  for (const room of level.rooms) {
    if (room.kind === 'corridor' || room.kind === 'start') continue;
    const runs = qualifyingRuns(level, room).map((run) => ({ room, run, tie: random() }));
    const best = runs.sort(better)[0];
    if (best) candidates.push(best);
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
