/**
 * Floor geometry: one flat mesh per surface kind.
 *
 * Cells of one kind are merged row by row into long quads (a run of 12 asphalt cells is one
 * quad, two triangles). UVs are not stored: floor materials derive them from world position, so
 * texture scale and paint lookup are seamless across runs and kinds.
 */
import * as THREE from 'three/webgpu';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';

/** Surface kinds present on floor cells, in ascending order. */
export function floorKinds(level: Level): number[] {
  const seen = new Set<number>();
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] === Tile.FLOOR) seen.add(level.surface[i] ?? 0);
  }
  return [...seen].sort((a, b) => a - b);
}

/** Merged quads of all floor cells of surface `kind`. Null when there are none. */
export function buildFloorGeometry(level: Level, kind: number): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const idx: number[] = [];
  const isKind = (cx: number, cy: number) => {
    const i = cellIndex(level, cx, cy);
    return level.tiles[i] === Tile.FLOOR && (level.surface[i] ?? 0) === kind;
  };
  for (let cy = 0; cy < level.h; cy++) {
    let cx = 0;
    while (cx < level.w) {
      if (!isKind(cx, cy)) {
        cx++;
        continue;
      }
      const start = cx;
      while (cx < level.w && isKind(cx, cy)) cx++;
      const v = pos.length / 3;
      // Counter-clockwise seen from above (+y): normal up.
      pos.push(start, 0, cy, start, 0, cy + 1, cx, 0, cy + 1, cx, 0, cy);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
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
