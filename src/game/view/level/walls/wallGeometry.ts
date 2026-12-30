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
import { HEX_APOTHEM, HEX_DIRS, HEX_R, hexToWorld } from '../../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../../sim/level';
import { deckFaces, deckX, deckZ, wallPanel } from '../terrainPlates';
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

export interface SplitWallChunkGeometry {
  readonly cx: number;
  readonly cz: number;
  /** Vertical wall sides bordering walkable floor (full PBR attributes). Null for pure-void chunks. */
  readonly sideGeometry: THREE.BufferGeometry | null;
  /** Position-only ceiling cap over all unwalkable cells in the chunk. */
  readonly capGeometry: THREE.BufferGeometry | null;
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
      const t = tile(col, row);
      if (t === Tile.FLOOR) continue;
      const h = hAt(col, row);
      hexToWorld(col, row, c);

      // Solid watertight ceiling cap over every unwalkable cell (Tile.WALL and Tile.VOID)
      // using a 4-triangle fan (CCW upward normal (0, 1, 0)) so nothing bleeds through.
      const baseV = pos.length / 3;
      for (let d = 0; d < 6; d++) {
        pos.push(c.x + (deckX[d] as number), h, c.z + (deckZ[d] as number));
        nrm.push(0, 1, 0);
        uv.push(0.5, 0.5);
        exp.push(1, 0.5, 0, 0);
      }
      for (const face of deckFaces) idx.push(baseV + face);

      // Vertical wall sides on edges bordering walkable Tile.FLOOR.
      for (let d = 0; d < 6; d++) {
        const [dc, dr] = dirs[d] as readonly [number, number];
        if (tile(col + dc, row + dr) !== Tile.FLOOR) continue;

        const panel = wallPanel(col, row, d);
        const sv = pos.length / 3;
        const u0 = (col + row) * sideLen;
        for (const v of panel.vertices) {
          pos.push(c.x + v.x, h * v.v, c.z + v.z);
          nrm.push(v.xNormal, 0, v.zNormal);
          exp.push(v.v, v.u, 0, 0);
          uv.push(u0 + v.u * sideLen, h * v.v);
        }
        for (const k of panel.index) idx.push(sv + k);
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

/**
 * Wall cells that can stand between the camera and some floor: these may be lowered (`lowWalls.ts`), so each
 * needs corners of its own, which it shares with its neighbours. Five rings are 4.6 m, more than a wall hides at the flattest view.
 */
const RINGS = 5;
export function cellsNearFloor(level: Pick<Level, 'w' | 'h' | 'tiles'>): Uint8Array {
  const { w, h, tiles } = level;
  const near = new Uint8Array(w * h);
  let edge: number[] = [];
  for (let i = 0; i < near.length; i++)
    if (tiles[i] === Tile.FLOOR) {
      near[i] = 1;
      edge.push(i);
    }
  for (let ring = 0; ring < RINGS; ring++) {
    const next: number[] = [];
    for (const i of edge) {
      const row = Math.floor(i / w);
      const col = i - row * w;
      for (const [dc, dr] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= w || r >= h || near[r * w + c]) continue;
        near[r * w + c] = 1;
        next.push(r * w + c);
      }
    }
    edge = next;
  }
  return near;
}

function buildWallRegionSplit(
  level: Level,
  heights: Float32Array,
  near: Uint8Array,
  colStart: number,
  colEnd: number,
  rowStart: number,
  rowEnd: number,
): { sideGeometry: THREE.BufferGeometry | null; capGeometry: THREE.BufferGeometry | null } | null {
  const sidePos: number[] = [];
  const sideNrm: number[] = [];
  const sideUv: number[] = [];
  const sideExp: number[] = [];
  const sideIdx: number[] = [];
  const capPos: number[] = [];
  const capIdx: number[] = [];

  const tile = (col: number, row: number) =>
    col < 0 || row < 0 || col >= level.w || row >= level.h
      ? Tile.VOID
      : (level.tiles[cellIndex(level, col, row)] ?? 0);

  const hAt = (col: number, row: number) =>
    col < 0 || row < 0 || col >= level.w || row >= level.h ? 0 : (heights[cellIndex(level, col, row)] ?? 0);

  const c = { x: 0, z: 0 };
  const cStart = { x: 0, z: 0 };
  const cEnd = { x: 0, z: 0 };
  const sideLen = HEX_R;
  // Finale hall displaces wall-cap vertices radially around the chair; keep per-hex caps there.
  const allowMerge = level.zoneId !== 'wet_room_finale';

  const emitHexCap = (cx: number, cz: number, h: number) => {
    const baseV = capPos.length / 3;
    for (let d = 0; d < 6; d++) {
      capPos.push(cx + (deckX[d] as number), h, cz + (deckZ[d] as number));
    }
    for (const face of deckFaces) capIdx.push(baseV + face);
  };

  // Every interior unwalkable cell has all 6 hex neighbours unwalkable, so its bounding box
  // [c.x - HEX_APOTHEM, c.x + HEX_APOTHEM] x [c.z - HEX_R, c.z + HEX_R] stays strictly inside the
  // union of unwalkable cells. Adjacent interior cells in a row share exact vertical edges, so a
  // horizontal run merges cleanly into one 2-triangle CCW quad with zero gaps and zero floor bleed.
  const emitMergedCap = (col0: number, col1: number, row: number, h: number) => {
    hexToWorld(col0, row, cStart);
    hexToWorld(col1, row, cEnd);
    const x0 = cStart.x - HEX_APOTHEM;
    const x1 = cEnd.x + HEX_APOTHEM;
    const z0 = cStart.z - HEX_R;
    const z1 = cStart.z + HEX_R;
    const baseV = capPos.length / 3;
    capPos.push(x0, h, z0, x0, h, z1, x1, h, z1, x1, h, z0);
    capIdx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  };

  for (let row = rowStart; row < rowEnd; row++) {
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    let runStart = -1;
    let runH = 0;
    const flushRun = (runEnd: number) => {
      if (runStart < 0) return;
      if (runEnd > runStart) {
        emitMergedCap(runStart, runEnd, row, runH);
      } else {
        hexToWorld(runStart, row, c);
        emitHexCap(c.x, c.z, runH);
      }
      runStart = -1;
    };

    for (let col = colStart; col < colEnd; col++) {
      if (tile(col, row) === Tile.FLOOR) {
        flushRun(col - 1);
        continue;
      }
      const h = hAt(col, row);
      let floorMask = 0;
      for (let d = 0; d < 6; d++) {
        const [dc, dr] = dirs[d] as readonly [number, number];
        if (tile(col + dc, row + dr) === Tile.FLOOR) floorMask |= 1 << d;
      }

      if (floorMask === 0 && allowMerge) {
        const own = near[cellIndex(level, col, row)] === 1;
        if (runStart >= 0 && runH === h && !own) continue;
        flushRun(col - 1);
        if (own) {
          hexToWorld(col, row, c);
          emitHexCap(c.x, c.z, h);
          continue;
        }
        runStart = col;
        runH = h;
        continue;
      }

      flushRun(col - 1);
      hexToWorld(col, row, c);
      emitHexCap(c.x, c.z, h);

      // Vertical wall sides only on edges bordering walkable Tile.FLOOR.
      for (let d = 0; d < 6; d++) {
        if ((floorMask & (1 << d)) === 0) continue;

        const panel = wallPanel(col, row, d);
        const sv = sidePos.length / 3;
        const u0 = (col + row) * sideLen;
        for (const v of panel.vertices) {
          sidePos.push(c.x + v.x, h * v.v, c.z + v.z);
          sideNrm.push(v.xNormal, 0, v.zNormal);
          sideExp.push(v.v, v.u, 0, 0);
          sideUv.push(u0 + v.u * sideLen, h * v.v);
        }
        for (const k of panel.index) sideIdx.push(sv + k);
      }
    }
    flushRun(colEnd - 1);
  }

  if (sidePos.length === 0 && capPos.length === 0) return null;

  let sideGeometry: THREE.BufferGeometry | null = null;
  if (sidePos.length > 0) {
    sideGeometry = new THREE.BufferGeometry();
    sideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
    sideGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(sideNrm, 3));
    sideGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(sideUv, 2));
    sideGeometry.setAttribute('aExpose', new THREE.Float32BufferAttribute(sideExp, 4));
    sideGeometry.setIndex(sideIdx);
    sideGeometry.computeBoundingSphere();
    sideGeometry.computeBoundingBox();
  }

  let capGeometry: THREE.BufferGeometry | null = null;
  if (capPos.length > 0) {
    capGeometry = new THREE.BufferGeometry();
    capGeometry.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
    capGeometry.setIndex(capIdx);
    capGeometry.computeBoundingSphere();
    capGeometry.computeBoundingBox();
  }

  return { sideGeometry, capGeometry };
}

/**
 * Partitions level walls into separate vertical side chunks (full PBR attributes) and
 * position-only ceiling cap chunks (rendered with an unlit void material).
 */
export function buildSplitWallChunks(
  level: Level,
  tileset?: TilesetSpec,
  chunkTiles = CHUNK_TILES,
): SplitWallChunkGeometry[] {
  const step = Math.max(1, Math.floor(chunkTiles));
  const heights = computeWallHeights(level, tileset);
  const near = cellsNearFloor(level);
  const chunks: SplitWallChunkGeometry[] = [];
  const cols = Math.ceil(level.w / step);
  const rows = Math.ceil(level.h / step);
  for (let cz = 0; cz < rows; cz++) {
    const rowStart = cz * step;
    const rowEnd = Math.min(level.h, rowStart + step);
    for (let cx = 0; cx < cols; cx++) {
      const colStart = cx * step;
      const colEnd = Math.min(level.w, colStart + step);
      const split = buildWallRegionSplit(level, heights, near, colStart, colEnd, rowStart, rowEnd);
      if (split) chunks.push({ cx, cz, ...split });
    }
  }
  return chunks;
}
