/**
 * Where a floor is used and where it is left alone, baked once per level from its plan.
 *
 *   R  worn paths: from the start to the gate, the stations and the middle of every room
 *   G  1 at the foot of a wall, 0 from `REACH` cells away: dirt lies where nobody walks
 *
 * Two pixels per metre are enough: the material breaks the soft edge up with the grain of the scan.
 */
import * as THREE from 'three/webgpu';
import { HEX_DIRS, hexWorldBounds, worldToHex } from '../../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../../sim/level';
import { routeWear, routeWearPlan } from './routeWear';

const PIXELS_PER_METRE = 2;
/** Cells from a wall to the end of its dirt. */
const REACH = 3;
/** Extra steps a walker accepts to keep away from a wall, by distance to it in cells. */
const DETOUR = [6, 6, 2, 0] as const;

export interface WearMask {
  readonly texture: THREE.DataTexture;
  /** Size of the picture in the world, in metres. */
  readonly worldW: number;
  readonly worldH: number;
}

function neighbours(level: Level, i: number, visit: (n: number) => void): void {
  const row = Math.floor(i / level.w);
  const col = i - row * level.w;
  for (const [dc, dr] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
    const c = col + dc;
    const r = row + dr;
    if (c < 0 || r < 0 || c >= level.w || r >= level.h) continue;
    const n = cellIndex(level, c, r);
    if (level.tiles[n] === Tile.FLOOR) visit(n);
  }
}

/** Steps to the nearest wall per floor cell, 1 beside it, `REACH` + 1 and more in the open. */
function wallDistance(level: Level): Uint8Array {
  const far = new Uint8Array(level.w * level.h);
  let edge: number[] = [];
  for (let i = 0; i < far.length; i++) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    let open = 0;
    neighbours(level, i, () => open++);
    if (open === 6) continue;
    far[i] = 1;
    edge.push(i);
  }
  for (let d = 2; edge.length > 0; d++) {
    const next: number[] = [];
    for (const i of edge)
      neighbours(level, i, (n) => {
        if (far[n]) return;
        far[n] = Math.min(255, d);
        next.push(n);
      });
    edge = next;
  }
  return far;
}

/** How often each cell is walked on when everyone comes from the start, 0 to 1. */
function traffic(level: Level, wall: Uint8Array): Float32Array {
  const size = level.w * level.h;
  const used = new Float32Array(size);
  const at = (p: { x: number; z: number }) => {
    const { col, row } = worldToHex(p.x, p.z);
    return col < 0 || row < 0 || col >= level.w || row >= level.h ? -1 : cellIndex(level, col, row);
  };
  const start = level.start ? at(level.start) : -1;
  if (start < 0 || level.tiles[start] !== Tile.FLOOR) return used;

  // Shortest ways with small whole costs: one list of cells per cost.
  const cost = new Int32Array(size).fill(-1);
  const from = new Int32Array(size).fill(-1);
  const waiting: number[][] = [[start]];
  const best = new Int32Array(size).fill(0x7fffffff);
  best[start] = 0;
  for (let c = 0; c < waiting.length; c++)
    for (const i of waiting[c] ?? []) {
      if ((cost[i] ?? 0) >= 0) continue;
      cost[i] = c;
      neighbours(level, i, (n) => {
        const to = c + 1 + (DETOUR[Math.min(wall[n] ?? 0, DETOUR.length - 1)] ?? 0);
        if ((cost[n] ?? 0) >= 0 || to >= (best[n] ?? 0)) return;
        best[n] = to;
        from[n] = i;
        const list = waiting[to];
        if (list) list.push(n);
        else waiting[to] = [n];
      });
    }
  const walk = (goal: number, amount: number) => {
    if (goal < 0 || (cost[goal] ?? -1) < 0) return;
    for (let i = goal; i >= 0; i = from[i] ?? -1) used[i] = Math.min(1, (used[i] ?? 0) + amount);
  };
  if (level.exit) walk(at(level.exit), 0.8);
  for (const s of level.stations) walk(at(s), 0.45);
  for (const r of level.rooms) walk(cellIndex(level, r.x + (r.w >> 1), r.y + (r.h >> 1)), 0.45);
  return used;
}

function blur(src: Float32Array, w: number, h: number, reach: number): Float32Array {
  const pass = (from: Float32Array, step: number, count: number, line: number, lines: number) => {
    const out = new Float32Array(from.length);
    for (let l = 0; l < lines; l++)
      for (let k = 0; k < count; k++) {
        let sum = 0;
        for (let d = -reach; d <= reach; d++)
          sum += from[l * line + Math.min(count - 1, Math.max(0, k + d)) * step] ?? 0;
        out[l * line + k * step] = sum / (2 * reach + 1);
      }
    return out;
  };
  return pass(pass(src, 1, w, w, h), w, h, 1, w);
}

export function createWearMask(level: Level): WearMask {
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const w = Math.max(4, Math.ceil(worldW * PIXELS_PER_METRE));
  const h = Math.max(4, Math.ceil(worldH * PIXELS_PER_METRE));
  const street = routeWearPlan(level);
  const wall = wallDistance(street ?? level);
  const used = traffic(street ?? level, wall);
  let path = new Float32Array(w * h);
  let foot = new Float32Array(w * h);
  const cell = { col: 0, row: 0 };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      worldToHex(((x + 0.5) / w) * worldW, ((y + 0.5) / h) * worldH, cell);
      const { col, row } = cell;
      const inside = col >= 0 && row >= 0 && col < level.w && row < level.h;
      const i = inside ? cellIndex(level, col, row) : -1;
      path[y * w + x] = used[i] ?? 0;
      foot[y * w + x] = wall[i] ? Math.max(0, 1 - ((wall[i] ?? 0) - 1) / REACH) : 1;
    }
  path = blur(blur(path, w, h, 1), w, h, 1) as Float32Array<ArrayBuffer>;
  foot = blur(foot, w, h, 1) as Float32Array<ArrayBuffer>;
  if (street) routeWear(street, path, foot, w);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = Math.round(Math.min(1, (path[i] ?? 0) * 1.5) * 255);
    data[i * 4 + 1] = Math.round((foot[i] ?? 0) * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = 'level-wear-mask';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, worldW, worldH };
}
