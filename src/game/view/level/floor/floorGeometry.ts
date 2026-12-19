/**
 * True hexagonal floor geometry: one flat mesh per surface kind.
 *
 * Every floor hex cell (col, row) of surface `kind` is built as a 6-triangle pointy-top
 * hexagon centred at `hexToWorld(col, row)`. Adjacent hexes share exact edge coordinates,
 * so different surfaces meet cleanly along 60/120-degree hexagonal seams.
 */
import * as THREE from 'three/webgpu';
import { HEX_CORNER_X, HEX_CORNER_Z, hexToWorld } from '../../../../sim/hex';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';

/** Surface kinds present on floor cells, in ascending order. */
export function floorKinds(level: Level): number[] {
  const seen = new Set<number>();
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] === Tile.FLOOR) seen.add(level.surface[i] ?? 0);
  }
  return [...seen].sort((a, b) => a - b);
}

/** True hexagonal mesh of all floor cells of surface `kind`. Null when there are none. */
export function buildFloorGeometry(level: Level, kind: number): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const idx: number[] = [];
  const c = { x: 0, z: 0 };

  for (let row = 0; row < level.h; row++) {
    for (let col = 0; col < level.w; col++) {
      const i = cellIndex(level, col, row);
      if (level.tiles[i] !== Tile.FLOOR || (level.surface[i] ?? 0) !== kind) continue;
      hexToWorld(col, row, c);
      const baseV = pos.length / 3;
      // Centre vertex.
      pos.push(c.x, 0, c.z);
      // 6 outer corners (clockwise from -30 deg in XZ).
      for (let k = 0; k < 6; k++) {
        pos.push(c.x + (HEX_CORNER_X[k] as number), 0, c.z + (HEX_CORNER_Z[k] as number));
      }
      // CCW seen from above (+y) -> normal +y.
      for (let k = 0; k < 6; k++) {
        idx.push(baseV, baseV + 1 + ((k + 1) % 6), baseV + 1 + k);
      }
    }
  }
  if (pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}
