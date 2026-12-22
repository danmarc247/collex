import { worldToHex } from '../hex';
import { type Level, type Room, roomInMetres, Tile } from '../level';
export function isWalkableFloorCell(level: Level, x: number, z: number): boolean {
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

export interface HazardLine {
  readonly x: number;
  readonly z: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly length: number;
}

/** A jet along the longer axis of a room, as far back and as long as the floor is open; null if it does not fit. */
export function jetInRoom(level: Level, cells: Room, range: number): HazardLine | null {
  const room = roomInMetres(cells);
  const dirX = room.w >= room.h ? 1 : 0;
  const dirZ = 1 - dirX;
  if (!isWalkableFloorCell(level, room.x, room.z)) return null;
  const back = openDistance(level, room.x, room.z, -dirX, -dirZ, Math.max(room.w, room.h) * 0.5 - 1);
  const x = room.x - dirX * back;
  const z = room.z - dirZ * back;
  const length = openDistance(level, x, z, dirX, dirZ, range);
  return length >= 2.5 ? { x, z, dirX, dirZ, length } : null;
}

/** A tripwire across the middle of a room; null if it does not fit. */
export function wireInRoom(level: Level, cells: Room): HazardLine | null {
  const { x, z, w, h } = roomInMetres(cells);
  const dirX = w >= h ? 0 : 1;
  const dirZ = 1 - dirX;
  if (!isWalkableFloorCell(level, x, z)) return null;
  const half = Math.min(openDistance(level, x, z, dirX, dirZ, 2), openDistance(level, x, z, -dirX, -dirZ, 2));
  return half >= 1 ? { x: x - dirX * half, z: z - dirZ * half, dirX, dirZ, length: half * 2 } : null;
}

/** Points on a hazard's line, at most 0.25 m apart, both ends included. */
export function pointsOn(line: HazardLine): { x: number; z: number }[] {
  const n = Math.ceil(line.length / 0.25);
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: line.x + (line.dirX * line.length * i) / n,
    z: line.z + (line.dirZ * line.length * i) / n,
  }));
}
