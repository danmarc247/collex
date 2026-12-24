/**
 * Whether a wall stands between a place and the play camera at its starting angle. A plain rule on cells
 * and heights, since the simulation knows no camera; a test keeps these numbers equal to the real ones.
 */
import { worldToHex } from '../core';
import { type Level, Tile } from './schema';

export const PLAY_VIEW = {
  /** Direction from the hero to the camera on the ground, in radians from +z towards +x. */
  azimuth: Math.PI / 4,
  /** Metres the line of sight rises per metre on the ground: the tangent of 50 degrees. */
  rise: 1.1918,
  /** Height of the walls in metres. */
  wall: 3.2,
} as const;

/** Half of the width that has to be clear, and the distance between two tested places, in metres. */
const HALF = 0.35;
const STEP = 0.1;

/** True when the camera sees everything at `at` from `height` metres upwards past the walls. */
export function clearOfWalls(
  level: Pick<Level, 'w' | 'tiles'>,
  at: { readonly x: number; readonly z: number },
  height: number,
): boolean {
  const dx = Math.sin(PLAY_VIEW.azimuth);
  const dz = Math.cos(PLAY_VIEW.azimuth);
  const reach = (PLAY_VIEW.wall - height) / PLAY_VIEW.rise;
  for (const side of [-HALF, 0, HALF]) {
    for (let d = 0; d <= reach; d += STEP) {
      const { col, row } = worldToHex(at.x + dx * d + dz * side, at.z + dz * d - dx * side);
      if (level.tiles[row * level.w + col] !== Tile.FLOOR) return false;
    }
  }
  return true;
}
