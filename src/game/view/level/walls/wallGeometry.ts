/**
 * Wall geometry: wall cells extruded into one merged mesh with real architectural parts.
 *
 * - Faces toward the playfield are merged into runs (one quad per straight stretch of equal
 *   height). Each run gets a plinth (a low, protruding base) and a cap (an overhanging coping
 *   whose top carries the cold rim light), with end pieces at convex corners.
 * - Tops are merged per row into runs of equal height.
 * - Faces toward the void are the back of the film set: raw plywood with framing, dropping
 *   below the floor line; floor cells at the void get a steel skirt. The city is a set.
 * - Sides where a neighbouring wall is lower (chipped walls) stay per cell.
 * Attributes: uv (sides: metres along the wall, height y; tops: unused), aPart (see PART).
 */
import * as THREE from 'three/webgpu';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';
import { seedOf, viewRng } from '../rng';
import { WALLS } from '../tuning';

/** Part ids written to aPart and read by the wall material. */
export const PART = { FACE: 0, TOP: 1, CAP: 2, PLINTH: 3, BACK: 4, SKIRT: 5 } as const;

/** Height of the wall at cell (cx, cy): mostly full, some chipped. Deterministic. */
export function wallHeight(level: Level, cx: number, cy: number): number {
  const r = viewRng(seedOf(level.seed, cx, cy, 11))();
  if (r < 0.06) return WALLS.height * 0.55;
  if (r < 0.16) return WALLS.height * 0.85;
  return WALLS.height;
}

/** One straight stretch of wall face: along x (dir 0 north / 2 south) or z (1 east / 3 west). */
export interface FaceRun {
  /** 0 north (-z), 1 east (+x), 2 south (+z), 3 west (-x): the side the face looks toward. */
  dir: number;
  /** Plane coordinate (z for north/south, x for east/west). */
  plane: number;
  /** Start and end along the run (x for north/south, z for east/west). */
  a: number;
  b: number;
  height: number;
  /** True when the face looks onto the void (a set back), false for the playfield. */
  back: boolean;
}

interface Builder {
  pos: number[];
  nrm: number[];
  uv: number[];
  part: number[];
  idx: number[];
}

function quad(
  g: Builder,
  a: readonly number[],
  b: readonly number[],
  c: readonly number[],
  d: readonly number[],
  n: readonly number[],
  uvs: readonly number[],
  part: number,
): void {
  const v = g.pos.length / 3;
  g.pos.push(...a, ...b, ...c, ...d);
  for (let i = 0; i < 4; i++) {
    g.nrm.push(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0);
    g.part.push(part);
  }
  g.uv.push(...uvs);
  g.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
}

/** Quad from 4 corners in order around the edge; the winding is fixed to face `n`. */
function orientedQuad(
  g: Builder,
  v: number[][],
  n: readonly number[],
  uvs: readonly number[],
  part: number,
): void {
  type V3 = [number, number, number];
  const [a, b, c, d] = v as [V3, V3, V3, V3];
  const e1: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr: V3 = [
    e1[1] * e2[2] - e1[2] * e2[1],
    e1[2] * e2[0] - e1[0] * e2[2],
    e1[0] * e2[1] - e1[1] * e2[0],
  ];
  const dot = cr[0] * (n[0] ?? 0) + cr[1] * (n[1] ?? 0) + cr[2] * (n[2] ?? 0);
  if (dot >= 0) quad(g, a, b, c, d, n, uvs, part);
  else {
    const u = (i: number) => uvs[i] ?? 0;
    quad(g, a, d, c, b, n, [u(0), u(1), u(6), u(7), u(4), u(5), u(2), u(3)], part);
  }
}

/**
 * A vertical rectangle facing `dir`, spanning `a..b` along the run at plane `plane`, from y0 to
 * y1. uv = (metres along the wall, y).
 */
function wallRect(
  g: Builder,
  dir: number,
  plane: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  part: number,
): void {
  switch (dir) {
    case 0: // north, normal -z
      quad(
        g,
        [b, y0, plane],
        [a, y0, plane],
        [a, y1, plane],
        [b, y1, plane],
        [0, 0, -1],
        [b, y0, a, y0, a, y1, b, y1],
        part,
      );
      break;
    case 2: // south, normal +z
      quad(
        g,
        [a, y0, plane],
        [b, y0, plane],
        [b, y1, plane],
        [a, y1, plane],
        [0, 0, 1],
        [a, y0, b, y0, b, y1, a, y1],
        part,
      );
      break;
    case 1: // east, normal +x
      quad(
        g,
        [plane, y0, b],
        [plane, y0, a],
        [plane, y1, a],
        [plane, y1, b],
        [1, 0, 0],
        [b, y0, a, y0, a, y1, b, y1],
        part,
      );
      break;
    default: // west, normal -x
      quad(
        g,
        [plane, y0, a],
        [plane, y0, b],
        [plane, y1, b],
        [plane, y1, a],
        [-1, 0, 0],
        [a, y0, b, y0, b, y1, a, y1],
        part,
      );
      break;
  }
}

/** Horizontal strip in front of a face: from the plane out to `out` metres, at height y. */
function ledge(
  g: Builder,
  dir: number,
  plane: number,
  a: number,
  b: number,
  out: number,
  y: number,
  up: boolean,
  part: number,
): void {
  const s = dir === 0 || dir === 3 ? -1 : 1;
  const p1 = plane + s * out;
  const along = dir === 0 || dir === 2;
  const P = (t: number, q: number): number[] => (along ? [t, y, q] : [q, y, t]);
  orientedQuad(
    g,
    [P(a, plane), P(a, p1), P(b, p1), P(b, plane)],
    up ? [0, 1, 0] : [0, -1, 0],
    [a, 0, a, out, b, out, b, 0],
    part,
  );
}

/** End piece of a protrusion (plinth or cap) at run coordinate t, closing the side. */
function endPiece(
  g: Builder,
  dir: number,
  plane: number,
  t: number,
  out: number,
  y0: number,
  y1: number,
  atStart: boolean,
  part: number,
): void {
  const s = dir === 0 || dir === 3 ? -1 : 1;
  const p1 = plane + s * out;
  const along = dir === 0 || dir === 2;
  const sign = atStart ? -1 : 1;
  const n = along ? [sign, 0, 0] : [0, 0, sign];
  const P = (q: number, y: number): number[] => (along ? [t, y, q] : [q, y, t]);
  orientedQuad(
    g,
    [P(plane, y0), P(p1, y0), P(p1, y1), P(plane, y1)],
    n,
    [0, y0, out, y0, out, y1, 0, y1],
    part,
  );
}

export interface WallBuild {
  geometry: THREE.BufferGeometry | null;
  /** Face runs (playfield and set backs), for wall detail placement. */
  runs: FaceRun[];
}

export function buildWallGeometry(level: Level): WallBuild {
  const g: Builder = { pos: [], nrm: [], uv: [], part: [], idx: [] };
  const tile = (cx: number, cy: number) =>
    cx < 0 || cy < 0 || cx >= level.w || cy >= level.h
      ? Tile.VOID
      : (level.tiles[cellIndex(level, cx, cy)] ?? 0);
  const heights = new Float32Array(level.w * level.h);
  for (let cy = 0; cy < level.h; cy++)
    for (let cx = 0; cx < level.w; cx++)
      if (tile(cx, cy) === Tile.WALL) heights[cellIndex(level, cx, cy)] = wallHeight(level, cx, cy);
  const hAt = (cx: number, cy: number) =>
    cx < 0 || cy < 0 || cx >= level.w || cy >= level.h ? 0 : (heights[cellIndex(level, cx, cy)] ?? 0);
  const W = WALLS;
  const runs: FaceRun[] = [];

  // Tops: row runs of equal height.
  for (let cy = 0; cy < level.h; cy++) {
    let cx = 0;
    while (cx < level.w) {
      if (tile(cx, cy) !== Tile.WALL) {
        cx++;
        continue;
      }
      const h = hAt(cx, cy);
      const start = cx;
      while (cx < level.w && tile(cx, cy) === Tile.WALL && Math.abs(hAt(cx, cy) - h) < 0.01) cx++;
      quad(
        g,
        [start, h, cy],
        [start, h, cy + 1],
        [cx, h, cy + 1],
        [cx, h, cy],
        [0, 1, 0],
        [start, cy, start, cy + 1, cx, cy + 1, cx, cy],
        PART.TOP,
      );
    }
  }

  // Faces: for each direction, runs of wall cells whose neighbour on that side is floor (or void).
  const DIRS = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ] as const;
  for (let dir = 0; dir < 4; dir++) {
    const D = DIRS[dir] ?? DIRS[0];
    const along = dir === 0 || dir === 2;
    const lines = along ? level.h : level.w;
    const len = along ? level.w : level.h;
    for (let line = 0; line < lines; line++) {
      let t = 0;
      while (t < len) {
        const cx = along ? t : line;
        const cy = along ? line : t;
        const kind = tile(cx, cy) === Tile.WALL ? tile(cx + D.dx, cy + D.dy) : -1;
        if (kind !== Tile.FLOOR && kind !== Tile.VOID) {
          // Partial side against a lower wall.
          if (kind === Tile.WALL) {
            const h = hAt(cx, cy);
            const nh = hAt(cx + D.dx, cy + D.dy);
            if (nh < h - 0.01) {
              const plane = along ? (dir === 0 ? cy : cy + 1) : dir === 1 ? cx + 1 : cx;
              wallRect(g, dir, plane, t, t + 1, nh, h, PART.FACE);
            }
          }
          t++;
          continue;
        }
        const h = hAt(cx, cy);
        const start = t;
        const same = (k: number) => {
          const x = along ? k : line;
          const y = along ? line : k;
          return (
            tile(x, y) === Tile.WALL && tile(x + D.dx, y + D.dy) === kind && Math.abs(hAt(x, y) - h) < 0.01
          );
        };
        while (t < len && same(t)) t++;
        const plane = along ? (dir === 0 ? line : line + 1) : dir === 1 ? line + 1 : line;
        runs.push({ dir, plane, a: start, b: t, height: h, back: kind === Tile.VOID });
      }
    }
  }

  // Emit runs.
  const floorAt = (x: number, y: number) => tile(x, y) === Tile.FLOOR;
  for (const r of runs) {
    const along = r.dir === 0 || r.dir === 2;
    if (r.back) {
      wallRect(g, r.dir, r.plane, r.a, r.b, -W.backDrop, r.height, PART.BACK);
      continue;
    }
    // Convex ends (the next cell along the run, on the face side, is floor) get extended parts.
    const lineCell = along ? (r.dir === 0 ? r.plane : r.plane - 1) : r.dir === 1 ? r.plane - 1 : r.plane;
    const cellAt = (k: number) => (along ? [k, lineCell] : [lineCell, k]) as [number, number];
    const [sx, sy] = cellAt(r.a - 1);
    const [ex, ey] = cellAt(r.b);
    const convexStart = floorAt(sx, sy);
    const convexEnd = floorAt(ex, ey);
    const pa = r.a - (convexStart ? W.plinthDepth : 0);
    const pb = r.b + (convexEnd ? W.plinthDepth : 0);
    const ca = r.a - (convexStart ? W.capDepth : 0);
    const cb = r.b + (convexEnd ? W.capDepth : 0);
    const s = r.dir === 0 || r.dir === 3 ? -1 : 1;
    const capY = r.height - W.capHeight;
    // Face between plinth and cap.
    wallRect(g, r.dir, r.plane, r.a, r.b, W.plinthHeight, capY, PART.FACE);
    // Plinth: front and top.
    wallRect(g, r.dir, r.plane + s * W.plinthDepth, pa, pb, 0, W.plinthHeight, PART.PLINTH);
    ledge(g, r.dir, r.plane, pa, pb, W.plinthDepth, W.plinthHeight, true, PART.PLINTH);
    // Cap: underside, front, top (the top overlaps the wall top a little).
    ledge(g, r.dir, r.plane, ca, cb, W.capDepth, capY, false, PART.CAP);
    wallRect(g, r.dir, r.plane + s * W.capDepth, ca, cb, capY, r.height + W.capRise, PART.CAP);
    ledge(
      g,
      r.dir,
      r.plane - s * W.capInset,
      ca,
      cb,
      W.capDepth + W.capInset,
      r.height + W.capRise,
      true,
      PART.CAP,
    );
    if (convexStart) {
      endPiece(g, r.dir, r.plane, pa, W.plinthDepth, 0, W.plinthHeight, true, PART.PLINTH);
      endPiece(g, r.dir, r.plane, ca, W.capDepth, capY, r.height + W.capRise, true, PART.CAP);
    }
    if (convexEnd) {
      endPiece(g, r.dir, r.plane, pb, W.plinthDepth, 0, W.plinthHeight, false, PART.PLINTH);
      endPiece(g, r.dir, r.plane, cb, W.capDepth, capY, r.height + W.capRise, false, PART.CAP);
    }
  }

  // Floor skirts where the floor meets the void.
  for (let cy = 0; cy < level.h; cy++)
    for (let cx = 0; cx < level.w; cx++) {
      if (tile(cx, cy) !== Tile.FLOOR) continue;
      for (let dir = 0; dir < 4; dir++) {
        const D = DIRS[dir] ?? DIRS[0];
        if (tile(cx + D.dx, cy + D.dy) !== Tile.VOID) continue;
        const along = dir === 0 || dir === 2;
        const plane = along ? (dir === 0 ? cy : cy + 1) : dir === 1 ? cx + 1 : cx;
        const t = along ? cx : cy;
        wallRect(g, dir, plane, t, t + 1, -W.backDrop, 0, PART.SKIRT);
      }
    }

  if (g.pos.length === 0) return { geometry: null, runs };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(g.part, 1));
  geo.setIndex(g.idx);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return { geometry: geo, runs };
}
