/** Whether walls stand between the camera and a point near the floor. Reads the level, allocates nothing. */
import { worldToHex } from '../../../sim/hex';
import { cellIndex, type Level, Tile } from '../../../sim/level';

const cell = { col: 0, row: 0 };
const STEP = 0.15;

function isWall(level: Level, x: number, z: number): boolean {
  worldToHex(x, z, cell);
  if (cell.col < 0 || cell.row < 0 || cell.col >= level.w || cell.row >= level.h) return true;
  return level.tiles[cellIndex(level, cell.col, cell.row)] !== Tile.FLOOR;
}

export interface Eye {
  x: number;
  y: number;
  z: number;
}

/** @param wallTop height of the walls @param topAt height of the column at a place, if not all are equal */
export function isBehindWall(
  level: Level,
  wallTop: number,
  eye: Eye,
  x: number,
  y: number,
  z: number,
  topAt?: (x: number, z: number) => number,
): boolean {
  const dx = eye.x - x;
  const dz = eye.z - z;
  const rise = eye.y - y;
  const flat = Math.hypot(dx, dz);
  if (rise <= 0 || flat < 1e-6) return false;
  // Past this distance the line to the camera runs above every wall.
  const end = Math.min(flat, ((wallTop - y) / rise) * flat);
  for (let t = 0; t < end; t += STEP) {
    const px = x + (dx / flat) * t;
    const pz = z + (dz / flat) * t;
    if (isWall(level, px, pz) && (!topAt || y + (rise / flat) * t < topAt(px, pz))) return true;
  }
  return false;
}
