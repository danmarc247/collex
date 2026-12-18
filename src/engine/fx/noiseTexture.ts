/**
 * Shared tileable noise texture: cheaper than per-pixel gradient noise and identical on both
 * backends. Generated once in JavaScript from a fixed seed (deterministic), kept for the whole
 * session (like the loader's surface cache; never disposed).
 *
 * Channels (all tile with period 1 in uv):
 *  - R: fbm value noise, 4 octaves (features of ~1/8 of the tile).
 *  - G: fbm value noise, lower frequency, different seed.
 *  - B: crack network: thin bright lines along cell borders of a jittered Voronoi diagram.
 *  - A: fine grain (single octave of small value noise).
 */
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from './tsl';

export const NOISE_SIZE = 256;

let shared: THREE.DataTexture | null = null;

function hashInt(x: number, y: number, s: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Tileable value noise with `period` lattice cells across the texture. */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const fx = (x / NOISE_SIZE) * period;
  const fy = (y / NOISE_SIZE) * period;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const w = (i: number) => ((i % period) + period) % period;
  const a = hashInt(w(ix), w(iy), seed);
  const b = hashInt(w(ix + 1), w(iy), seed);
  const c = hashInt(w(ix), w(iy + 1), seed);
  const d = hashInt(w(ix + 1), w(iy + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number, base: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = base;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x, y, period, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

/** Distance between the nearest and second nearest jittered cell point (tileable). */
function cracks(x: number, y: number, cells: number): number {
  const cs = NOISE_SIZE / cells;
  const cx = Math.floor(x / cs);
  const cy = Math.floor(y / cs);
  let d1 = 1e9;
  let d2 = 1e9;
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const gx = cx + i;
      const gy = cy + j;
      const wx = ((gx % cells) + cells) % cells;
      const wy = ((gy % cells) + cells) % cells;
      const px = (gx + 0.15 + 0.7 * hashInt(wx, wy, 991)) * cs;
      const py = (gy + 0.15 + 0.7 * hashInt(wx, wy, 557)) * cs;
      const d = Math.hypot(px - x, py - y);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  return d2 - d1;
}

/** The shared noise texture (created on first use). */
export function noiseTexture(): THREE.DataTexture {
  if (shared) return shared;
  const n = NOISE_SIZE;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const r = fbm(x, y, 8, 4, 11);
      const g = fbm(x, y, 4, 4, 77);
      // Cracks: thin lines, wobbled by fine noise so they do not look ruled.
      const wob = (valueNoise(x, y, 64, 5) - 0.5) * 5;
      const edge = cracks(x + wob, y - wob, 9);
      const line = Math.max(0, 1 - edge / 2.2);
      const a = valueNoise(x, y, 64, 123) * 0.6 + valueNoise(x, y, 128, 321) * 0.4;
      data[i] = Math.round(Math.min(1, Math.max(0, (r - 0.5) * 1.6 + 0.5)) * 255);
      data[i + 1] = Math.round(Math.min(1, Math.max(0, (g - 0.5) * 1.6 + 0.5)) * 255);
      data[i + 2] = Math.round(line * line * 255);
      data[i + 3] = Math.round(a * 255);
    }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'fx-noise';
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = false;
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}

/** TSL: noise RGBA at `uv` (one tile per unit). */
export function sampleNoise(uv: Vec2Node) {
  return texture(noiseTexture(), uv);
}
