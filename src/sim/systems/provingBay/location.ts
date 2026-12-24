/** Finds a free place in the hub for the targets. */

import { HEX_DIRS, hexToWorld, worldToHex } from '../../core';
import { type Level, Tile } from '../../level';
import { round2 } from '../../math/rounding';
import { PROVING_BAY_CONSTANTS } from '../../world/provingModes.data';

/**
 * Resolves a walkable hub courtyard world coordinate for the Ballistics Proving Bay
 * target array without colliding with walls, solid props, stations, or K-04's spawn.
 */
export function resolveProvingBayCenter(level: Level): { x: number; z: number } {
  const { w, h, tiles } = level;
  if (w <= 0 || h <= 0 || tiles.length < w * h) {
    return { x: round2(level.start.x + 3), z: round2(level.start.z) };
  }

  const blocked = new Uint8Array(w * h);
  const hexTmp = { col: 0, row: 0 };
  for (let i = 0; i < level.props.length; i++) {
    const p = level.props[i];
    if (!p?.solid) continue;
    worldToHex(p.x, p.z, hexTmp);
    if (hexTmp.col >= 0 && hexTmp.row >= 0 && hexTmp.col < w && hexTmp.row < h) {
      blocked[hexTmp.row * w + hexTmp.col] = 1;
    }
  }

  const worldTmp = { x: 0, z: 0 };
  const isClearCell = (col: number, row: number): boolean => {
    if (col < 0 || row < 0 || col >= w || row >= h) return false;
    const idx = row * w + col;
    if (tiles[idx] !== Tile.FLOOR || blocked[idx] === 1) return false;
    hexToWorld(col, row, worldTmp);
    const dxStart = worldTmp.x - level.start.x;
    const dzStart = worldTmp.z - level.start.z;
    if (dxStart * dxStart + dzStart * dzStart < 4.0) return false;
    for (let i = 0; i < level.stations.length; i++) {
      const st = level.stations[i];
      if (!st) continue;
      const dx = worldTmp.x - st.x;
      const dz = worldTmp.z - st.z;
      if (dx * dx + dz * dz < 2.25) return false;
    }
    return true;
  };

  const countOpenNeighbors = (col: number, row: number): number => {
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    let open = 0;
    for (let d = 0; d < 6; d++) {
      const [dc, dr] = dirs[d] as readonly [number, number];
      const nc = col + dc;
      const nr = row + dr;
      if (nc >= 0 && nr >= 0 && nc < w && nr < h) {
        const idx = nr * w + nc;
        if (tiles[idx] === Tile.FLOOR && blocked[idx] === 0) open++;
      }
    }
    return open;
  };

  const defCol = Math.floor(PROVING_BAY_CONSTANTS.defaultCenter.x);
  const defRow = Math.floor(PROVING_BAY_CONSTANTS.defaultCenter.z);
  const defWorld = hexToWorld(defCol, defRow);
  if (isClearCell(defCol, defRow) && countOpenNeighbors(defCol, defRow) >= 4) {
    return { x: round2(defWorld.x), z: round2(defWorld.z) };
  }

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestX = level.start.x + 3;
  let bestZ = level.start.z;
  let found = false;
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      if (!isClearCell(col, row)) continue;
      const open = countOpenNeighbors(col, row);
      hexToWorld(col, row, worldTmp);
      const distDef = Math.hypot(worldTmp.x - defWorld.x, worldTmp.z - defWorld.z);
      const distStart = Math.hypot(worldTmp.x - level.start.x, worldTmp.z - level.start.z);
      const startPenalty = distStart > 14 ? (distStart - 14) * 0.5 : 0;
      const score = open * 10 - distDef - startPenalty;
      if (!found || score > bestScore) {
        found = true;
        bestScore = score;
        bestX = worldTmp.x;
        bestZ = worldTmp.z;
      }
    }
  }
  return { x: round2(bestX), z: round2(bestZ) };
}
