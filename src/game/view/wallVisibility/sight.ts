/** Whether walls stand between the camera and a point near the floor. Reads the level, allocates nothing. */
import { worldToHex } from '../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../sim/level';
import { LOW, type LowWalls, lowHeight } from './lowWalls';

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

/** @param wallTop height of the walls, @param low which of them are lowered */
export function isBehindWall(
  level: Level,
  wallTop: number,
  eye: Eye,
  x: number,
  y: number,
  z: number,
  low?: LowWalls,
): boolean {
  const dx = eye.x - x;
  const dz = eye.z - z;
  const rise = eye.y - y;
  const flat = Math.hypot(dx, dz);
  if (rise <= 0 || flat < 1e-6) return false;
  // Past this distance the line to the camera runs above every wall.
  const end = Math.min(flat, ((wallTop - y) / rise) * flat);
  if (end <= 0) return false;
  const invFlat = 1 / flat;
  const stepX = dx * invFlat * STEP;
  const stepZ = dz * invFlat * STEP;
  let px = x;
  let pz = z;
  for (let t = 0; t < end; t += STEP) {
    if (isWall(level, px, pz) && (!low || y + t * rise * invFlat < lowHeight(low, px, pz, wallTop)))
      return true;
    px += stepX;
    pz += stepZ;
  }
  return false;
}

/**
 * Checks whether a vertical actor column at `(x, z)` is covered by a wall. All three rays (centre, and
 * +/-0.35 m at the shoulders) lie in one small box: when it holds no wall, as in an open room, none is walked.
 */
export function isColumnCovered(
  level: Level,
  wallTop: number,
  eye: Eye,
  x: number,
  z: number,
  low?: LowWalls,
): boolean {
  const rise = eye.y - 0.1;
  if (rise <= 0) return false;
  const dx = eye.x - x;
  const dz = eye.z - z;
  const scale = Math.min(1, Math.max(0, (wallTop - 0.1) / rise));
  const ex = x + dx * scale;
  const ez = z + dz * scale;
  const pad = 0.5;
  const minX = Math.min(x, ex) - pad;
  const maxX = Math.max(x, ex) + pad;
  const minZ = Math.min(z, ez) - pad;
  const maxZ = Math.max(z, ez) + pad;

  worldToHex(minX, minZ, cell);
  const c0 = cell.col - 1;
  const r0 = cell.row - 1;
  worldToHex(maxX, maxZ, cell);
  const c1 = cell.col + 1;
  const r1 = cell.row + 1;

  if (c0 >= 0 && r0 >= 0 && c1 < level.w && r1 < level.h) {
    const tiles = level.tiles;
    const w = level.w;
    let hasWall = false;
    for (let r = r0; r <= r1 && !hasWall; r++) {
      const rowOff = r * w;
      for (let c = c0; c <= c1; c++) {
        if (tiles[rowOff + c] !== Tile.FLOOR) {
          hasWall = true;
          break;
        }
      }
    }
    if (!hasWall) return false;
  }

  // Feet behind a low edge are no reason for an outline.
  const foot = low ? LOW.edge : 0.1;
  return (
    isBehindWall(level, wallTop, eye, x, foot, z, low) ||
    isBehindWall(level, wallTop, eye, x + 0.35, foot, z - 0.35, low) ||
    isBehindWall(level, wallTop, eye, x - 0.35, foot, z + 0.35, low)
  );
}
