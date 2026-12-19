/**
 * True hexagonal wall geometry: every wall hex cell is extruded as a 6-sided hexagonal prism.
 *
 * Side quads are emitted only on the 6 hex edges where the adjacent hex neighbour is floor
 * (or a lower, chipped wall). Heights vary deterministically per hex cell to break the skyline.
 * Attributes:
 *  - uv: sides (metres along the hex face, height y); top (radial 0 at centre, 1 at rim).
 *  - aExpose (vec4): top triangles carry x = 1 along outer edges that face open floor, 0 at centre.
 */
import * as THREE from 'three/webgpu';
import {
  HEX_CORNER_X,
  HEX_CORNER_Z,
  HEX_DIRS,
  HEX_EDGE_NX,
  HEX_EDGE_NZ,
  HEX_R,
  hexToWorld,
} from '../../../../sim/hex';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';
import { seedOf, viewRng } from '../rng';
import type { TilesetSpec } from '../tilesets';
import { WALLS } from '../tuning';

/** Height of the wall at hex cell (col, row): varied + stepped brutalist terracing (ref-14). */
export function wallHeight(level: Level, col: number, row: number, tileset?: TilesetSpec): number {
  const r = viewRng(seedOf(level.seed, col, row, 11))();
  const scale = tileset?.wallHeightScale ?? 1;
  let base = WALLS.height * scale;
  if (r < 0.06) base *= 0.58;
  else if (r < 0.16) base *= 0.85;
  // Stepped terrace lift for outer wall cells not directly bordering playable floor.
  const step = tileset?.terraceStep ?? 0.45;
  if (step > 0) {
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    let touchesFloor = false;
    for (let d = 0; d < 6; d++) {
      const [dc, dr] = dirs[d] as readonly [number, number];
      const nc = col + dc;
      const nr = row + dr;
      if (
        nc >= 0 &&
        nr >= 0 &&
        nc < level.w &&
        nr < level.h &&
        level.tiles[cellIndex(level, nc, nr)] === Tile.FLOOR
      ) {
        touchesFloor = true;
        break;
      }
    }
    if (!touchesFloor) base += step * (0.6 + r * 0.9);
  }
  return base;
}

/** Tile width/height of each spatial terrain chunk (32x32 hex cells, ~16 chunks on 128x128 sectors). */
export const CHUNK_TILES = 32;

export interface WallChunkGeometry {
  readonly cx: number;
  readonly cz: number;
  readonly geometry: THREE.BufferGeometry;
}

function computeWallHeights(level: Level, tileset?: TilesetSpec): Float32Array {
  const heights = new Float32Array(level.w * level.h);
  for (let row = 0; row < level.h; row++) {
    for (let col = 0; col < level.w; col++) {
      if ((level.tiles[cellIndex(level, col, row)] ?? 0) === Tile.WALL) {
        heights[cellIndex(level, col, row)] = wallHeight(level, col, row, tileset);
      }
    }
  }
  return heights;
}

function buildWallRegion(
  level: Level,
  heights: Float32Array,
  colStart: number,
  colEnd: number,
  rowStart: number,
  rowEnd: number,
): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const exp: number[] = [];
  const idx: number[] = [];

  const tile = (col: number, row: number) =>
    col < 0 || row < 0 || col >= level.w || row >= level.h
      ? Tile.VOID
      : (level.tiles[cellIndex(level, col, row)] ?? 0);

  const hAt = (col: number, row: number) =>
    col < 0 || row < 0 || col >= level.w || row >= level.h ? 0 : (heights[cellIndex(level, col, row)] ?? 0);

  const c = { x: 0, z: 0 };
  const sideLen = HEX_R;

  for (let row = rowStart; row < rowEnd; row++) {
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    for (let col = colStart; col < colEnd; col++) {
      if (tile(col, row) !== Tile.WALL) continue;
      const h = hAt(col, row);
      hexToWorld(col, row, c);

      for (let d = 0; d < 6; d++) {
        const [dc, dr] = dirs[d] as readonly [number, number];
        const nt = tile(col + dc, row + dr);
        let base = -1;
        if (nt === Tile.FLOOR) base = 0;
        else if (nt === Tile.WALL) {
          const nh = hAt(col + dc, row + dr);
          if (nh < h - 0.01) base = nh;
        }
        const open = base === 0 ? 1 : 0;

        const dNext = (d + 1) % 6;
        const ax = c.x + (HEX_CORNER_X[d] as number);
        const az = c.z + (HEX_CORNER_Z[d] as number);
        const bx = c.x + (HEX_CORNER_X[dNext] as number);
        const bz = c.z + (HEX_CORNER_Z[dNext] as number);

        // Top hex wedge (one triangle per edge so per-edge `open` exposure is razor-sharp).
        const tv = pos.length / 3;
        pos.push(c.x, h, c.z, bx, h, bz, ax, h, az);
        nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        uv.push(0.5, 0.5, 1, 1, 1, 0);
        exp.push(0, 0, 0, 0, open, 0, 0, 0, open, 0, 0, 0);
        idx.push(tv, tv + 1, tv + 2);

        // Side face along hex edge `d` facing outward normal (HEX_EDGE_NX[d], 0, HEX_EDGE_NZ[d]).
        if (base >= 0) {
          const sv = pos.length / 3;
          const nx = HEX_EDGE_NX[d] as number;
          const nz = HEX_EDGE_NZ[d] as number;
          // Outward-facing CCW quad: bottom-B -> bottom-A -> top-A -> top-B.
          const u0 = (col + row) * sideLen;
          const u1 = u0 + sideLen;
          pos.push(bx, base, bz, ax, base, az, ax, h, az, bx, h, bz);
          for (let k = 0; k < 4; k++) {
            nrm.push(nx, 0, nz);
            exp.push(0, 0, 0, 0);
          }
          uv.push(u0, base, u1, base, u1, h, u0, h);
          idx.push(sv, sv + 1, sv + 2, sv, sv + 2, sv + 3);
        }
      }
    }
  }

  if (pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aExpose', new THREE.Float32BufferAttribute(exp, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

export function buildWallGeometry(level: Level, tileset?: TilesetSpec): THREE.BufferGeometry | null {
  const heights = computeWallHeights(level, tileset);
  return buildWallRegion(level, heights, 0, level.w, 0, level.h);
}

/** Partitions level wall geometry into spatial `chunkTiles x chunkTiles` chunks for frustum culling. */
export function buildWallChunks(
  level: Level,
  tileset?: TilesetSpec,
  chunkTiles = CHUNK_TILES,
): WallChunkGeometry[] {
  const step = Math.max(1, Math.floor(chunkTiles));
  const heights = computeWallHeights(level, tileset);
  const chunks: WallChunkGeometry[] = [];
  const cols = Math.ceil(level.w / step);
  const rows = Math.ceil(level.h / step);
  for (let cz = 0; cz < rows; cz++) {
    const rowStart = cz * step;
    const rowEnd = Math.min(level.h, rowStart + step);
    for (let cx = 0; cx < cols; cx++) {
      const colStart = cx * step;
      const colEnd = Math.min(level.w, colStart + step);
      const geometry = buildWallRegion(level, heights, colStart, colEnd, rowStart, rowEnd);
      if (geometry) chunks.push({ cx, cz, geometry });
    }
  }
  return chunks;
}
