/** A real light right on a wall burns a white spot into it. This gives the way into the room instead. */
import { HEX_DIRS, hexToWorld, worldToHex } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';

/** Metres between a lamp on a wall and the light it casts. */
const STANDOFF = 0.75;

/** Offset from a lamp to its light: away from the walls next to it, or nothing in the open. */
export function roomSide(
  level: Pick<Level, 'tiles' | 'w' | 'h'>,
  lamp: { readonly x: number; readonly z: number },
): { x: number; z: number } {
  if (!level.tiles) return { x: 0, z: 0 };
  const { col, row } = worldToHex(lamp.x, lamp.z);
  let [x, z] = [0, 0];
  for (const [dc, dr] of [[0, 0] as const, ...(HEX_DIRS[row & 1] ?? [])]) {
    const [c, r] = [col + dc, row + dr];
    if (c < 0 || r < 0 || c >= level.w || r >= level.h || level.tiles[r * level.w + c] !== Tile.FLOOR)
      continue;
    const cell = hexToWorld(c, r);
    x += cell.x - lamp.x;
    z += cell.z - lamp.z;
  }
  const far = Math.hypot(x, z);
  // Floor on all sides sums up to almost nothing: the lamp stands free.
  return far < 0.9 ? { x: 0, z: 0 } : { x: (x / far) * STANDOFF, z: (z / far) * STANDOFF };
}
