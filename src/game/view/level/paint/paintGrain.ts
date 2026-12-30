/**
 * Grain of the paint: a small tiling texture. R is fine noise that the floor shader drags along the throw
 * into hairs, G is cloudy noise for thick and thin places. Values are spread evenly over 0..1, so a
 * threshold of 0.8 always takes a fifth of the paint.
 */
import * as THREE from 'three/webgpu';
import { viewRng } from '../rng';

const SIZE = 256;

/** Box blur along one axis; wraps round, so the texture tiles. */
function blurAxis(source: Float32Array, step: 1 | typeof SIZE, radius: number): Float32Array {
  const out = new Float32Array(source.length);
  const span = 2 * radius + 1;
  for (let line = 0; line < SIZE; line++) {
    const at = (i: number) => (step === 1 ? line * SIZE + (i & (SIZE - 1)) : (i & (SIZE - 1)) * SIZE + line);
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += source[at(i)] as number;
    for (let i = 0; i < SIZE; i++) {
      out[at(i)] = sum / span;
      sum += (source[at(i + radius + 1)] as number) - (source[at(i - radius)] as number);
    }
  }
  return out;
}

const blur = (v: Float32Array, radius: number) =>
  [0, 1].reduce((last) => blurAxis(blurAxis(last, 1, radius), SIZE, radius), v);

/** Replaces each value by its rank, 0..1. */
function level(values: Float32Array): Float32Array {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const bins = new Float32Array(2048);
  const bin = (v: number) => Math.min(2047, Math.floor(((v - lo) / (hi - lo)) * 2048));
  for (const v of values) bins[bin(v)] = (bins[bin(v)] as number) + 1;
  let sum = 0;
  for (let i = 0; i < bins.length; i++) {
    sum += bins[i] as number;
    bins[i] = sum / values.length;
  }
  return values.map((v) => bins[bin(v)] as number);
}

export function bakeGrain(): Uint8Array<ArrayBuffer> {
  const rng = viewRng(4099);
  const noise = () => Float32Array.from({ length: SIZE * SIZE }, () => rng());
  const fine = level(blur(noise(), 1));
  const octaves = [22, 10, 5, 2].map((radius) => level(blur(noise(), radius)));
  const weight = [0.42, 0.28, 0.18, 0.12];
  const cloudy = level(
    fine.map((_, i) => octaves.reduce((sum, o, k) => sum + (o[i] as number) * (weight[k] as number), 0)),
  );
  const data = new Uint8Array(SIZE * SIZE * 4).fill(255);
  for (let i = 0; i < fine.length; i++) {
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
