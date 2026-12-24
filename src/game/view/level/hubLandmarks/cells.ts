/** Hub cells to world metres. */

import { hexToWorld } from '../../../../sim/core';

/** Converts hub cell coordinates `(cx + 0.5, cy + 0.5)` into hex-world `(x, z)` metres (2-decimal parity with `LevelBuilder.toLevel`). */
export function cellToWorld(cellX: number, cellZ: number): { x: number; z: number } {
  const col = Math.floor(cellX);
  const row = Math.floor(cellZ);
  const w = hexToWorld(col, row);
  return {
    x: Math.round(w.x * 100) / 100,
    z: Math.round(w.z * 100) / 100,
  };
}
