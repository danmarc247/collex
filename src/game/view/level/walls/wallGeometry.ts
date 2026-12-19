/**
 * Wall geometry: wall cells extruded into one merged mesh.
 *
 * Every wall cell gets a top quad; side quads only where the neighbour is floor (or a lower,
 * broken wall). Heights vary a little per cell (some walls are chipped down), which breaks the
 * silhouette without hiding the player. Attributes:
 *  - uv: sides (metres along the wall, height y); top (cell-local 0..1).
 *  - aExpose (vec4): top quads only, 1 per open side (north -z, east +x, south +z, west -x), so
 *    the shader can draw a highlight along edges that face the playfield.
 */
import * as THREE from 'three/webgpu';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';
import { seedOf, viewRng } from '../rng';
import { WALLS } from '../tuning';

/** Height of the wall at cell (cx, cy): mostly full, some chipped. Deterministic. */
export function wallHeight(level: Level, cx: number, cy: number): number {
  const r = viewRng(seedOf(level.seed, cx, cy, 11))();
  if (r < 0.06) return WALLS.height * 0.55;
  if (r < 0.16) return WALLS.height * 0.85;
  return WALLS.height;
}

export function buildWallGeometry(level: Level): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const exp: number[] = [];
  const idx: number[] = [];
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

  const quad = (
    a: readonly number[],
    b: readonly number[],
    c: readonly number[],
    d: readonly number[],
    n: readonly number[],
    uvs: readonly number[],
    e: readonly number[],
  ) => {
    const v = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      nrm.push(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0);
      exp.push(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0, e[3] ?? 0);
    }
    uv.push(...uvs);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };

  for (let cy = 0; cy < level.h; cy++) {
    for (let cx = 0; cx < level.w; cx++) {
      if (tile(cx, cy) !== Tile.WALL) continue;
      const h = hAt(cx, cy);
      const x0 = cx;
      const x1 = cx + 1;
      const z0 = cy;
      const z1 = cy + 1;
      // Neighbour floor => full side; neighbour lower wall => partial side.
      const sideBase = (nx: number, ny: number) => {
        const t = tile(nx, ny);
        if (t === Tile.FLOOR) return 0;
        if (t === Tile.WALL) {
          const nh = hAt(nx, ny);
          return nh < h - 0.01 ? nh : -1;
        }
        return -1;
      };
      const bn = sideBase(cx, cy - 1);
      const be = sideBase(cx + 1, cy);
      const bs = sideBase(cx, cy + 1);
      const bw = sideBase(cx - 1, cy);
      const open = [bn === 0 ? 1 : 0, be === 0 ? 1 : 0, bs === 0 ? 1 : 0, bw === 0 ? 1 : 0];
      const none = [0, 0, 0, 0];

      // Non-orthogonal Syd Mead / hex-inspired chamfering: bevel exposed outer wall corners at 45 deg.
      const c = 0.36;
      const cutNW = bn === 0 && bw === 0;
      const cutNE = bn === 0 && be === 0;
      const cutSE = bs === 0 && be === 0;
      const cutSW = bs === 0 && bw === 0;

      // Build clipped top polygon (fan from cell centre) so chamfered corners have clean crisp tops.
      const poly: [number, number][] = [];
      if (cutNW) {
        poly.push([x0, z0 + c], [x0 + c, z0]);
      } else {
        poly.push([x0, z0]);
      }
      if (cutNE) {
        poly.push([x1 - c, z0], [x1, z0 + c]);
      } else {
        poly.push([x1, z0]);
      }
      if (cutSE) {
        poly.push([x1, z1 - c], [x1 - c, z1]);
      } else {
        poly.push([x1, z1]);
      }
      if (cutSW) {
        poly.push([x0 + c, z1], [x0, z1 - c]);
      } else {
        poly.push([x0, z1]);
      }

      // Top fan (CCW looking from +y -> normal +y).
      const centerV = pos.length / 3;
      pos.push(cx + 0.5, h, cy + 0.5);
      nrm.push(0, 1, 0);
      uv.push(0.5, 0.5);
      exp.push(open[0] ?? 0, open[1] ?? 0, open[2] ?? 0, open[3] ?? 0);
      for (const [px, pz] of poly) {
        pos.push(px, h, pz);
        nrm.push(0, 1, 0);
        uv.push(px - x0, pz - z0);
        exp.push(open[0] ?? 0, open[1] ?? 0, open[2] ?? 0, open[3] ?? 0);
      }
      for (let i = 0; i < poly.length; i++) {
        const a = centerV + 1 + i;
        const b = centerV + 1 + ((i + 1) % poly.length);
        idx.push(centerV, b, a);
      }

      // North face (-z).
      if (bn >= 0) {
        const nx0 = cutNW ? x0 + c : x0;
        const nx1 = cutNE ? x1 - c : x1;
        quad(
          [nx1, bn, z0],
          [nx0, bn, z0],
          [nx0, h, z0],
          [nx1, h, z0],
          [0, 0, -1],
          [nx1, bn, nx0, bn, nx0, h, nx1, h],
          none,
        );
      }
      // South face (+z).
      if (bs >= 0) {
        const sx0 = cutSW ? x0 + c : x0;
        const sx1 = cutSE ? x1 - c : x1;
        quad(
          [sx0, bs, z1],
          [sx1, bs, z1],
          [sx1, h, z1],
          [sx0, h, z1],
          [0, 0, 1],
          [sx0, bs, sx1, bs, sx1, h, sx0, h],
          none,
        );
      }
      // East face (+x).
      if (be >= 0) {
        const ez0 = cutNE ? z0 + c : z0;
        const ez1 = cutSE ? z1 - c : z1;
        quad(
          [x1, be, ez1],
          [x1, be, ez0],
          [x1, h, ez0],
          [x1, h, ez1],
          [1, 0, 0],
          [ez1, be, ez0, be, ez0, h, ez1, h],
          none,
        );
      }
      // West face (-x).
      if (bw >= 0) {
        const wz0 = cutNW ? z0 + c : z0;
        const wz1 = cutSW ? z1 - c : z1;
        quad(
          [x0, bw, wz0],
          [x0, bw, wz1],
          [x0, h, wz1],
          [x0, h, wz0],
          [-1, 0, 0],
          [wz0, bw, wz1, bw, wz1, h, wz0, h],
          none,
        );
      }
      // Angled 45-degree chamfered corner faces!
      const s2 = Math.SQRT1_2;
      const clen = c * Math.SQRT2;
      if (cutNW)
        quad(
          [x0 + c, 0, z0],
          [x0, 0, z0 + c],
          [x0, h, z0 + c],
          [x0 + c, h, z0],
          [-s2, 0, -s2],
          [0, 0, clen, 0, clen, h, 0, h],
          none,
        );
      if (cutNE)
        quad(
          [x1, 0, z0 + c],
          [x1 - c, 0, z0],
          [x1 - c, h, z0],
          [x1, h, z0 + c],
          [s2, 0, -s2],
          [0, 0, clen, 0, clen, h, 0, h],
          none,
        );
      if (cutSE)
        quad(
          [x1 - c, 0, z1],
          [x1, 0, z1 - c],
          [x1, h, z1 - c],
          [x1 - c, h, z1],
          [s2, 0, s2],
          [0, 0, clen, 0, clen, h, 0, h],
          none,
        );
      if (cutSW)
        quad(
          [x0, 0, z1 - c],
          [x0 + c, 0, z1],
          [x0 + c, h, z1],
          [x0, h, z1 - c],
          [-s2, 0, s2],
          [0, 0, clen, 0, clen, h, 0, h],
          none,
        );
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
