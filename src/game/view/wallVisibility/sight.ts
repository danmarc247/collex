/** Whether walls stand between the camera and a point near the floor. Reads the level, allocates nothing. */
import { worldToHex } from '../../../sim/core';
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

/** @param wallTop height of the walls */
export function isBehindWall(
  level: Level,
  wallTop: number,
  eye: Eye,
  x: number,
  y: number,
  z: number,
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
    if (isWall(level, px, pz)) return true;
    px += stepX;
    pz += stepZ;
  }
  return false;
}

/**
 * Checks whether a vertical actor column at `(x, z)` is covered by a wall (centre ray first,
 * then +/-0.35 m shoulder rays). Uses a quick hex-grid bounding-box scan when the centre ray is
 * clear to skip both side raymarches in open rooms with zero visual approximation.
 */
export function isColumnCovered(level: Level, wallTop: number, eye: Eye, x: number, z: number): boolean {
  if (isBehindWall(level, wallTop, eye, x, 0.1, z)) return true;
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

  return (
    isBehindWall(level, wallTop, eye, x + 0.35, 0.1, z - 0.35) ||
    isBehindWall(level, wallTop, eye, x - 0.35, 0.1, z + 0.35)
  );
}
