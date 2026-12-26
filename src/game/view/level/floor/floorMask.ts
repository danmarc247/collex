/**
 * Hexagonal floor mask: world-space data texture rasterized at 2 px/m over the hex grid's
 * world bounds (`hexWorldBounds`).
 *
 * R = 1 on floor hexes (0 on walls/void), G = surface wetness 0..1, B = baked static puddle mask
 * 0..1 (deterministic tileable 2D value noise thresholded by surface wetness so live-play shaders
 * skip 3x runtime `mx_noise_float` evaluations per pixel). Sampled at uv = world.xz / (worldW, worldH).
 */
import { texture, uniform } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx';
import { HEX_ROW, HEX_W, hexWorldBounds } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';
import { FLOOR, WATER } from '../tuning';

const PPM = 2;
const INV_HEX_W = 1 / HEX_W;
const INV_HEX_ROW = 1 / HEX_ROW;
const HALF_HEX_W = 0.5 * HEX_W;
const HALF_HEX_ROW = 0.5 * HEX_ROW;

/** World-space repeat period (metres) of the shared tileable puddle/grime LUT. */
export const PUDDLE_LUT_PERIOD_M = 32;
const PUDDLE_LUT_SIZE = 256;

const { WET_BYTES, WET_BIAS } = (() => {
  let maxKey = 0;
  for (const key of Object.keys(FLOOR)) maxKey = Math.max(maxKey, Number(key));
  const bytes = new Uint8Array(maxKey + 1);
  const bias = new Float32Array(maxKey + 1);
  for (let s = 0; s <= maxKey; s++) {
    const look = FLOOR[s];
    if (!look) continue;
    const wet = Math.min(1, Math.max(0, (look.wet + 0.6) / 1.4));
    bytes[s] = Math.round(wet * 255);
    bias[s] = look.wet;
  }
  return { WET_BYTES: bytes, WET_BIAS: bias };
})();

function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

function buildSignedGrid(gx: number, gy: number, seed: number): Float32Array {
  const grid = new Float32Array(gx * gy);
  for (let y = 0; y < gy; y++) {
    const row = y * gx;
    for (let x = 0; x < gx; x++) grid[row + x] = hash2i(x, y, seed);
  }
  return grid;
}

function samplePeriodicSigned(grid: Float32Array, gx: number, gy: number, u: number, v: number): number {
  const fx = u * gx;
  const fy = v * gy;
  const x0 = Math.floor(fx) % gx;
  const y0 = Math.floor(fy) % gy;
  const tx = fx - Math.floor(fx);
  const ty = fy - Math.floor(fy);
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x1 = x0 + 1 < gx ? x0 + 1 : 0;
  const y1 = y0 + 1 < gy ? y0 + 1 : 0;
  const r0 = y0 * gx;
  const r1 = y1 * gx;
  const a = (grid[r0 + x0] ?? 0) + ((grid[r0 + x1] ?? 0) - (grid[r0 + x0] ?? 0)) * sx;
  const b = (grid[r1 + x0] ?? 0) + ((grid[r1 + x1] ?? 0) - (grid[r1 + x0] ?? 0)) * sx;
  return a + (b - a) * sy;
}

function smoothstepCpu(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface PuddleLutCache {
  readonly texture: THREE.DataTexture;
  readonly noiseField: Float32Array;
}

let cachedPuddleLut: PuddleLutCache | null = null;

function ensurePuddleLut(): PuddleLutCache {
  if (cachedPuddleLut) return cachedPuddleLut;
  const size = PUDDLE_LUT_SIZE;
  const invSize = 1 / size;
  const data = new Uint8Array(size * size * 4);
  const noiseField = new Float32Array(size * size);

  // Frequencies match WATER.puddleFrequency (0.19 * 32 ≈ 6), bias drift (0.035 * 32 ≈ 2), grime (0.14 * 32 ≈ 4..5).
  const p1 = buildSignedGrid(6, 6, 41);
  const p2 = buildSignedGrid(14, 14, 97);
  const p3 = buildSignedGrid(37, 37, 179);
  const driftGrid = buildSignedGrid(2, 2, 263);
  const grime1 = buildSignedGrid(5, 5, 353);
  const grime2 = buildSignedGrid(11, 11, 449);

  let o = 0;
  for (let py = 0; py < size; py++) {
    const v = py * invSize;
    const row = py * size;
    for (let px = 0; px < size; px++, o += 4) {
      const u = px * invSize;
      // 3-octave tileable puddle noise scaled to match mx_noise_float variance in [-1, 1].
      const rawPuddle =
        samplePeriodicSigned(p1, 6, 6, u, v) * 0.62 +
        samplePeriodicSigned(p2, 14, 14, u, v) * 0.28 +
        samplePeriodicSigned(p3, 37, 37, u, v) * 0.1;
      const puddleN = Math.max(-1, Math.min(1, rawPuddle * 1.15));
      noiseField[row + px] = puddleN;

      const drift = samplePeriodicSigned(driftGrid, 2, 2, u, v);
      const grime =
        samplePeriodicSigned(grime1, 5, 5, u, v) * 0.7 + samplePeriodicSigned(grime2, 11, 11, u, v) * 0.3;

      data[o] = Math.round((puddleN * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((drift * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((grime * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'floor-puddle-lut-256';
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedPuddleLut = { texture: tex, noiseField };
  return cachedPuddleLut;
}

/**
 * Shared 256x256 tileable puddle & grime noise LUT (period = `PUDDLE_LUT_PERIOD_M` metres):
 * R = 3-octave puddle noise, G = low-frequency wetness drift, B = macro floor grime.
 */
export function getPuddleNoiseLut(): THREE.DataTexture {
  return ensurePuddleLut().texture;
}

/** Deterministic CPU puddle noise in [-1, 1] at world (wx, wz), matching `getPuddleNoiseLut().r`. */
export function samplePuddleNoiseCpu(wx: number, wz: number): number {
  const field = ensurePuddleLut().noiseField;
  const size = PUDDLE_LUT_SIZE;
  const mask = size - 1;
  const invP = 1 / PUDDLE_LUT_PERIOD_M;
  const fx = (wx * invP - Math.floor(wx * invP)) * size;
  const fy = (wz * invP - Math.floor(wz * invP)) * size;
  const x0 = fx | 0;
  const y0 = fy | 0;
  const tx = fx - x0;
  const ty = fy - y0;
  const x1 = (x0 + 1) & mask;
  const y1 = (y0 + 1) & mask;
  const r0 = y0 * size;
  const r1 = y1 * size;
  const a = (field[r0 + x0] ?? 0) + ((field[r0 + x1] ?? 0) - (field[r0 + x0] ?? 0)) * tx;
  const b = (field[r1 + x0] ?? 0) + ((field[r1 + x1] ?? 0) - (field[r1 + x0] ?? 0)) * tx;
  return a + (b - a) * ty;
}

const maskWorldSize = new WeakMap<
  THREE.DataTexture,
  { u: UniformNode<'vec2', THREE.Vector2>; w: number; h: number }
>();

export function createFloorMask(level: Level): THREE.DataTexture {
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const tw = Math.max(4, Math.ceil(worldW * PPM));
  const th = Math.max(4, Math.ceil(worldH * PPM));
  const data = new Uint8Array(tw * th * 4);
  const lw = level.w;
  const lh = level.h;
  const tiles = level.tiles;
  const surfaces = level.surface;
  const stepX = worldW / tw;
  const stepZ = worldH / th;
  const qfStep = stepX * INV_HEX_W;
  const qfStart = (0.5 * stepX - HALF_HEX_W) * INV_HEX_W;
  const puddleHi = 0.18 + WATER.puddleRim;

  for (let py = 0; py < th; py++) {
    const wz = (py + 0.5) * stepZ;
    const rf = (wz - HALF_HEX_ROW) * INV_HEX_ROW;
    const rr0 = Math.round(rf);
    const dr = Math.abs(rr0 - rf);
    const qfRowBase = qfStart - rf * 0.5;
    let o = py * tw * 4;
    for (let px = 0; px < tw; px++, o += 4) {
      const qf = qfRowBase + px * qfStep;
      const sf = -qf - rf;
      let rq = Math.round(qf);
      let rr = rr0;
      const rs = Math.round(sf);
      const dq = Math.abs(rq - qf);
      const ds = Math.abs(rs - sf);
      if (dq > dr && dq > ds) rq = -rr - rs;
      else if (dr > ds) rr = -rq - rs;
      const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
      const row = rr | 0;
      if (col >= 0 && row >= 0 && col < lw && row < lh) {
        const idx = row * lw + col;
        if (tiles[idx] === Tile.FLOOR) {
          const surfaceId = surfaces[idx] ?? 0;
          const wx = (px + 0.5) * stepX;
          const wetBias = WET_BIAS[surfaceId] ?? 0;
          const puddle = smoothstepCpu(0.18, puddleHi, samplePuddleNoiseCpu(wx, wz) + wetBias);
          data[o] = 255;
          data[o + 1] = WET_BYTES[surfaceId] ?? 0;
          data[o + 2] = Math.round(puddle * 255);
        }
      }
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, tw, th, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'level-floor-mask';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/** TSL: mask RGBA at world xz. Uses a uniform world size so ShaderKeeper reuses shaders across map sizes. */
export function sampleFloorMask(mask: THREE.DataTexture, level: { w: number; h: number }, world: Vec2Node) {
  let entry = maskWorldSize.get(mask);
  if (!entry || entry.w !== level.w || entry.h !== level.h) {
    const { worldW, worldH } = hexWorldBounds(level.w, level.h);
    if (entry) {
      entry.u.value.set(worldW, worldH);
      entry.w = level.w;
      entry.h = level.h;
    } else {
      entry = { u: uniform(new THREE.Vector2(worldW, worldH)), w: level.w, h: level.h };
      maskWorldSize.set(mask, entry);
    }
  }
  return texture(mask, world.div(entry.u));
}
