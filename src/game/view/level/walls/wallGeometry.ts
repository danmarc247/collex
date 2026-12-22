/**
 * True hexagonal wall geometry: every wall hex cell is extruded as a 6-sided hexagonal prism.
 *
 * Side quads are emitted only on the 6 hex edges where the adjacent hex neighbour is walkable floor.
 * All unwalkable cells (`Tile.WALL` and `Tile.VOID`) share a uniform ceiling height so the
 * unlit `#000000` ceiling cap is watertight with zero model bleeding.
 * Attributes:
 *  - uv: sides (metres along the hex face, height y); top (0.5, 0.5).
 *  - aExpose (vec4): sides carry x = normalized height (0 floor -> 1 ceiling lip), y = face param (0..1);
 *    top caps carry (1, 0.5, 0, 0).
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
import { cellIndex, type Level, Tile } from '../../../../sim/level';
import { nearFloor } from '../../wallVisibility/nearFloor';
import type { TilesetSpec } from '../tilesets';
import { WALLS } from '../tuning';

/** Uniform ceiling height for all unwalkable cells (`Tile.WALL` and `Tile.VOID`) to prevent model bleeding. */
export function wallHeight(_level: Level, _col: number, _row: number, tileset?: TilesetSpec): number {
  const scale = tileset?.wallHeightScale ?? 1;
  return Math.max(3.2, WALLS.height * scale);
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
  const ceilH = wallHeight(level, 0, 0, tileset);
  for (let row = 0; row < level.h; row++) {
    for (let col = 0; col < level.w; col++) {
      if ((level.tiles[cellIndex(level, col, row)] ?? 0) !== Tile.FLOOR) {
        heights[cellIndex(level, col, row)] = ceilH;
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
  cells: Uint8Array | null = null,
): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const exp: number[] = [];
  const idx: number[] = [];
  const cell: number[] = [];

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
      const t = tile(col, row);
      if (t === Tile.FLOOR) continue;
      const h = hAt(col, row);
      hexToWorld(col, row, c);

      // Solid watertight ceiling cap over every unwalkable cell (Tile.WALL and Tile.VOID)
      // using a 4-triangle fan (CCW upward normal (0, 1, 0)) so nothing bleeds through.
      const baseV = pos.length / 3;
      for (let d = 0; d < 6; d++) {
        pos.push(c.x + (HEX_CORNER_X[d] as number), h, c.z + (HEX_CORNER_Z[d] as number));
        nrm.push(0, 1, 0);
        uv.push(0.5, 0.5);
        exp.push(1, 0.5, 0, 0);
      }
      idx.push(
        baseV,
        baseV + 2,
        baseV + 1,
        baseV,
        baseV + 3,
        baseV + 2,
        baseV,
        baseV + 4,
        baseV + 3,
        baseV,
        baseV + 5,
        baseV + 4,
      );

      // Vertical wall sides on edges bordering walkable Tile.FLOOR.
      for (let d = 0; d < 6; d++) {
        const [dc, dr] = dirs[d] as readonly [number, number];
        const inner = tile(col + dc, row + dr) !== Tile.FLOOR;
        if (inner && !cells?.[cellIndex(level, col, row)]) continue;

        const dNext = (d + 1) % 6;
        const ax = c.x + (HEX_CORNER_X[d] as number);
        const az = c.z + (HEX_CORNER_Z[d] as number);
        const bx = c.x + (HEX_CORNER_X[dNext] as number);
        const bz = c.z + (HEX_CORNER_Z[dNext] as number);

        const sv = pos.length / 3;
        const nx = HEX_EDGE_NX[d] as number;
        const nz = HEX_EDGE_NZ[d] as number;
        // Outward-facing CCW quad: bottom-B -> bottom-A -> top-A -> top-B.
        const u0 = (col + row) * sideLen;
        const u1 = u0 + sideLen;
        pos.push(bx, 0, bz, ax, 0, az, ax, h, az, bx, h, bz);
        for (let k = 0; k < 4; k++) {
          nrm.push(nx, 0, nz);
        }
        // aExpose: x = normalized wall height (0 floor -> 1 ceiling lip), y = horizontal face param (0..1).
        if (inner) for (let k = 0; k < 4; k++) exp.push(2, 0.5, 0, 0);
        else exp.push(0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0);
        uv.push(u0, 0, u1, 0, u1, h, u0, h);
        idx.push(sv, sv + 1, sv + 2, sv, sv + 2, sv + 3);
      }
      if (cells) while (cell.length < (pos.length / 3) * 2) cell.push(c.x, c.z);
    }
  }

  if (pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aExpose', new THREE.Float32BufferAttribute(exp, 4));
  if (cells) geo.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 2));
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
  /** Adds `aCell` (column centre) and the faces between wall cells, for columns that can sink. */
  cells = false,
): WallChunkGeometry[] {
  const step = Math.max(1, Math.floor(chunkTiles));
  const heights = computeWallHeights(level, tileset);
  const near = cells ? nearFloor(level) : null;
  const chunks: WallChunkGeometry[] = [];
  const cols = Math.ceil(level.w / step);
  const rows = Math.ceil(level.h / step);
  for (let cz = 0; cz < rows; cz++) {
    const rowStart = cz * step;
    const rowEnd = Math.min(level.h, rowStart + step);
    for (let cx = 0; cx < cols; cx++) {
      const colStart = cx * step;
      const colEnd = Math.min(level.w, colStart + step);
      const geometry = buildWallRegion(level, heights, colStart, colEnd, rowStart, rowEnd, near);
      if (geometry) chunks.push({ cx, cz, geometry });
    }
  }
  return chunks;
}
