/**
 * One small picture with four kinds of wear, computed once. Floors and walls read it instead of computing noise
 * per pixel; the wear table says how much of it a Zone shows and in which colour.
 *
 *   R  run marks: thin streaks from the top edge down
 *   G  chips: broken cells, for the edges of slabs and panels
 *   B  scuffs: short strokes and scratches
 *   A  stains: soft blobs; cut at a height they get the hard rim of dried water
 *
 * It repeats without a seam. R repeats from side to side only.
 */
import * as THREE from 'three/webgpu';
import { type ViewRng, viewRng } from '../rng';

export const WEAR_ATLAS_SIZE = 512;
/** Metres one repeat covers on a floor or along a wall. */
export const WEAR_ATLAS_METRES = 5.2;

const N = WEAR_ATLAS_SIZE;
const wrap = (v: number) => ((v % N) + N) % N;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Adds smooth noise with `cells` cells per repeat to `out`. */
function addNoise(out: Float32Array, cells: number, strength: number, rnd: ViewRng): void {
  const grid = Float32Array.from({ length: cells * cells }, () => rnd());
  const step = cells / N;
  for (let y = 0; y < N; y++) {
    const gy = Math.floor(y * step);
    const ty = smooth(y * step - gy);
    const a = gy * cells;
    const b = ((gy + 1) % cells) * cells;
    for (let x = 0; x < N; x++) {
      const gx = Math.floor(x * step);
      const tx = smooth(x * step - gx);
      const nx = (gx + 1) % cells;
      const top = (grid[a + gx] ?? 0) * (1 - tx) + (grid[a + nx] ?? 0) * tx;
      const low = (grid[b + gx] ?? 0) * (1 - tx) + (grid[b + nx] ?? 0) * tx;
      out[y * N + x] = (out[y * N + x] ?? 0) + (top * (1 - ty) + low * ty) * strength;
    }
  }
}

/** Streaks that start at the top edge, wander a little and thin out. */
function runs(rnd: ViewRng): Float32Array {
  const out = new Float32Array(N * N);
  for (let k = 0; k < 120; k++) {
    let x = rnd() * N;
    const length = N * (0.15 + 0.85 * rnd() ** 1.6);
    const width = 0.8 + 3.4 * rnd() ** 2;
    const strength = 0.35 + 0.65 * rnd();
    for (let y = 0; y < length; y++) {
      x += (rnd() - 0.5) * 0.5;
      const left = 1 - y / length;
      const w = width * (0.45 + 0.55 * left);
      for (let i = Math.floor(x - w); i <= x + w; i++) {
        const at = y * N + wrap(i);
        const v = strength * Math.sqrt(left) * Math.min(1, w + 0.5 - Math.abs(i - x));
        out[at] = Math.max(out[at] ?? 0, v);
      }
    }
  }
  return out;
}

/** Cells with straight edges, each with a height of its own: concrete and paint break along them. */
function chips(rnd: ViewRng): Float32Array {
  const cells = 40;
  const points = Float32Array.from({ length: cells * cells * 3 }, () => rnd());
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const px = (x / N) * cells;
      const py = (y / N) * cells;
      let near = 9;
      let height = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(px) + i;
          const cy = Math.floor(py) + j;
          const at = (((cy + cells) % cells) * cells + ((cx + cells) % cells)) * 3;
          const dx = px - cx - (points[at] ?? 0);
          const dy = py - cy - (points[at + 1] ?? 0);
          const d = dx * dx + dy * dy;
          if (d < near) {
            near = d;
            height = points[at + 2] ?? 0;
          }
        }
      out[y * N + x] = height * 0.55;
    }
  addNoise(out, 9, 0.3, rnd);
  addNoise(out, 85, 0.15, rnd);
  return out;
}

/** Strokes of soles, crates and trolleys: most are short, a few cross half of the picture. */
function scuffs(rnd: ViewRng): Float32Array {
  const out = new Float32Array(N * N);
  for (let k = 0; k < 300; k++) {
    const long = k % 12 === 0;
    const length = long ? 90 + rnd() * 160 : 6 + rnd() * 34;
    const wide = long ? 0.6 : 0.6 + rnd() * 2.2;
    const strength = 0.3 + rnd() * 0.7;
    let angle = rnd() * Math.PI * 2;
    const bend = (rnd() - 0.5) * (long ? 0.004 : 0.05);
    let x = rnd() * N;
    let y = rnd() * N;
    for (let s = 0; s < length; s++) {
      angle += bend;
      x += Math.cos(angle);
      y += Math.sin(angle);
      const v = strength * Math.sin((s / length) * Math.PI) ** 0.5 * (0.55 + 0.45 * rnd());
      for (let j = Math.floor(y - wide); j <= y + wide; j++)
        for (let i = Math.floor(x - wide); i <= x + wide; i++) {
          const at = wrap(j) * N + wrap(i);
          out[at] = Math.max(
            out[at] ?? 0,
            v * Math.min(1, Math.max(0, wide + 0.5 - Math.hypot(i - x, j - y))),
          );
        }
    }
  }
  return out;
}

function stains(rnd: ViewRng): Float32Array {
  const out = new Float32Array(N * N);
  addNoise(out, 5, 0.5, rnd);
  addNoise(out, 13, 0.28, rnd);
  addNoise(out, 41, 0.15, rnd);
  addNoise(out, 128, 0.07, rnd);
  return out;
}

let atlas: THREE.DataTexture | null = null;

export function getWearAtlas(): THREE.DataTexture {
  if (atlas) return atlas;
  const channels = [runs(viewRng(11)), chips(viewRng(23)), scuffs(viewRng(37)), stains(viewRng(53))];
  const data = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) {
    const from = channels[c] as Float32Array;
    for (let i = 0; i < N * N; i++)
      data[i * 4 + c] = Math.round(Math.min(1, Math.max(0, from[i] ?? 0)) * 255);
  }
  atlas = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.name = 'wear-atlas-512';
  atlas.wrapS = THREE.RepeatWrapping;
  atlas.wrapT = THREE.RepeatWrapping;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 4;
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.needsUpdate = true;
  return atlas;
}
