/**
 * Grain of the paint: a small tiling texture. R is fine noise that the floor shader drags along the throw
 * into hairs, G is cloudy noise for thick and thin places. Values are spread evenly over 0..1, so a
 * threshold of 0.8 always takes a fifth of the paint.
 */
import * as THREE from 'three/webgpu';
import { viewRng } from '../rng';

const SIZE = 512;
const MASK = SIZE - 1;
const TEXELS = SIZE * SIZE;

/** Horizontal wrapping box blur; zero closures, sequential row reads/writes. */
function blurH(source: Float32Array, out: Float32Array, radius: number): void {
  const invSpan = 1 / (2 * radius + 1);
  for (let y = 0; y < SIZE; y++) {
    const row = y * SIZE;
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += source[row + (i & MASK)] as number;
    for (let x = 0; x < SIZE; x++) {
      out[row + x] = sum * invSpan;
      sum +=
        (source[row + ((x + radius + 1) & MASK)] as number) - (source[row + ((x - radius) & MASK)] as number);
    }
  }
}

/** Vertical wrapping box blur using a row-major running column sum (cache-friendly). */
function blurV(source: Float32Array, out: Float32Array, radius: number, colSum: Float32Array): void {
  const invSpan = 1 / (2 * radius + 1);
  colSum.fill(0);
  for (let r = -radius; r <= radius; r++) {
    const srcRow = (r & MASK) * SIZE;
    for (let x = 0; x < SIZE; x++) colSum[x] = (colSum[x] as number) + (source[srcRow + x] as number);
  }
  for (let y = 0; y < SIZE; y++) {
    const dstRow = y * SIZE;
    const addRow = ((y + radius + 1) & MASK) * SIZE;
    const subRow = ((y - radius) & MASK) * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const s = colSum[x] as number;
      out[dstRow + x] = s * invSpan;
      colSum[x] = s + (source[addRow + x] as number) - (source[subRow + x] as number);
    }
  }
}

/** Two separable wrapping box blurs (approximate Gaussian) writing final result into `a`. */
function blurInPlace(a: Float32Array, b: Float32Array, radius: number, colSum: Float32Array): Float32Array {
  blurH(a, b, radius);
  blurV(b, a, radius, colSum);
  blurH(a, b, radius);
  blurV(b, a, radius, colSum);
  return a;
}

/** Replaces each value in place by its rank, 0..1. */
function levelInPlace(values: Float32Array, bins: Float32Array): void {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < TEXELS; i++) {
    const v = values[i] as number;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const scale = 2048 / (hi - lo);
  bins.fill(0);
  for (let i = 0; i < TEXELS; i++) {
    const k = (((values[i] as number) - lo) * scale) | 0;
    const idx = k >= 2048 ? 2047 : k;
    bins[idx] = (bins[idx] as number) + 1;
  }
  const invLen = 1 / TEXELS;
  let sum = 0;
  for (let i = 0; i < 2048; i++) {
    sum += bins[i] as number;
    bins[i] = sum * invLen;
  }
  for (let i = 0; i < TEXELS; i++) {
    const k = (((values[i] as number) - lo) * scale) | 0;
    values[i] = bins[k >= 2048 ? 2047 : k] as number;
  }
}

export function bakeGrain(): Uint8Array<ArrayBuffer> {
  const rng = viewRng(4099);
  const work = new Float32Array(TEXELS);
  const tmp = new Float32Array(TEXELS);
  const colSum = new Float32Array(SIZE);
  const bins = new Float32Array(2048);
  const fine = new Float32Array(TEXELS);
  const cloudy = new Float32Array(TEXELS);

  for (let i = 0; i < TEXELS; i++) fine[i] = rng();
  blurInPlace(fine, tmp, 2, colSum);
  levelInPlace(fine, bins);

  const radii = [44, 20, 10, 4];
  const weights = [0.42, 0.28, 0.18, 0.12];
  for (let o = 0; o < radii.length; o++) {
    for (let i = 0; i < TEXELS; i++) work[i] = rng();
    blurInPlace(work, tmp, radii[o] as number, colSum);
    levelInPlace(work, bins);
    const w = weights[o] as number;
    for (let i = 0; i < TEXELS; i++) cloudy[i] = (cloudy[i] as number) + (work[i] as number) * w;
  }
  levelInPlace(cloudy, bins);

  const data = new Uint8Array(TEXELS * 4).fill(255);
  for (let i = 0; i < TEXELS; i++) {
    data[i * 4] = Math.round((fine[i] as number) * 255);
    data[i * 4 + 1] = Math.round((cloudy[i] as number) * 255);
  }
  return data;
}

let shared: THREE.DataTexture | undefined;

/** One texture for the whole session. */
export function paintGrain(): THREE.DataTexture {
  if (shared) return shared;
  shared = new THREE.DataTexture(bakeGrain(), SIZE, SIZE);
  shared.name = 'paint-grain';
  shared.wrapS = THREE.RepeatWrapping;
  shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.needsUpdate = true;
  return shared;
}
