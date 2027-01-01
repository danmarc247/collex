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

export const WEAR_ATLAS_SIZE = 1024;
/** Metres one repeat covers on a floor or along a wall. */
export const WEAR_ATLAS_METRES = 5.2;

const N = WEAR_ATLAS_SIZE;
const MASK = N - 1;
const SCALE = N / 512;
const WANDER_SCALE = Math.sqrt(SCALE);
const smooth = (t: number) => t * t * (3 - 2 * t);

interface NoiseLayer {
  readonly grid: Float32Array;
  readonly cells: number;
  readonly strength: number;
  readonly gx: Int32Array;
  readonly nx: Int32Array;
  readonly tx: Float32Array;
}

function makeNoiseLayer(cells: number, strength: number, rnd: ViewRng): NoiseLayer {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const gx = new Int32Array(N);
  const nx = new Int32Array(N);
  const tx = new Float32Array(N);
  const step = cells / N;
  for (let x = 0; x < N; x++) {
    const fx = x * step;
    const i = fx | 0;
    gx[x] = i;
    nx[x] = i + 1 === cells ? 0 : i + 1;
    tx[x] = smooth(fx - i);
  }
  return { grid, cells, strength, gx, nx, tx };
}

function sampleNoiseRow(layer: NoiseLayer, y: number, outRow: Float32Array): void {
  const fy = (y * layer.cells) / N;
  const gy = fy | 0;
  const ty = smooth(fy - gy);
  const invTy = 1 - ty;
  const a = gy * layer.cells;
  const b = (gy + 1 === layer.cells ? 0 : gy + 1) * layer.cells;
  const { grid, strength, gx, nx, tx } = layer;
  for (let x = 0; x < N; x++) {
    const gxi = gx[x] as number;
    const nxi = nx[x] as number;
    const t = tx[x] as number;
    const it = 1 - t;
    const top = (grid[a + gxi] as number) * it + (grid[a + nxi] as number) * t;
    const low = (grid[b + gxi] as number) * it + (grid[b + nxi] as number) * t;
    outRow[x] = (outRow[x] as number) + (top * invTy + low * ty) * strength;
  }
}

/** Streaks that start at the top edge, wander a little and thin out. Writes directly to channel R. */
function writeRuns(data: Uint8Array, rnd: ViewRng): void {
  const out = new Float32Array(N * N);
  for (let k = 0; k < 120; k++) {
    let x = rnd() * N;
    const length = N * (0.15 + 0.85 * rnd() ** 1.6);
    const width = (0.8 + 3.4 * rnd() ** 2) * SCALE;
    const strength = 0.35 + 0.65 * rnd();
    const invLen = 1 / length;
    for (let y = 0; y < length; y++) {
      x += (rnd() - 0.5) * 0.5 * WANDER_SCALE;
      const left = 1 - y * invLen;
      const w = width * (0.45 + 0.55 * left);
      const peak = strength * Math.sqrt(left);
      const row = y * N;
      const wEdge = w + 0.5;
      const i0 = Math.floor(x - w);
      const i1 = Math.floor(x + w);
      for (let i = i0; i <= i1; i++) {
        const at = row + (i & MASK);
        const f = wEdge - Math.abs(i - x);
        const v = f < 1 ? peak * f : peak;
        if (v > (out[at] as number)) out[at] = v;
      }
    }
  }
  for (let i = 0; i < N * N; i++) data[i * 4] = Math.round(Math.min(1, Math.max(0, out[i] as number)) * 255);
}

/** Cells with straight edges plus two noise octaves, written row-by-row to channel G. */
function writeChips(data: Uint8Array, rnd: ViewRng): void {
  const cells = 40;
  const total = cells * cells;
  const ptX = new Float32Array(total);
  const ptY = new Float32Array(total);
  const ptH = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    ptX[i] = rnd();
    ptY[i] = rnd();
    ptH[i] = rnd() * 0.55;
  }
  const n9 = makeNoiseLayer(9, 0.3, rnd);
  const n85 = makeNoiseLayer(85, 0.15, rnd);
  const step = cells / N;
  const cx0Table = new Int32Array(N);
  const cx1Table = new Int32Array(N);
  const cx2Table = new Int32Array(N);
  const fx0Table = new Float32Array(N);
  const fx1Table = new Float32Array(N);
  const fx2Table = new Float32Array(N);
  for (let x = 0; x < N; x++) {
    const px = x * step;
    const fpx = px | 0;
    cx0Table[x] = fpx === 0 ? cells - 1 : fpx - 1;
    cx1Table[x] = fpx;
    cx2Table[x] = fpx + 1 === cells ? 0 : fpx + 1;
    fx0Table[x] = px - (fpx - 1);
    fx1Table[x] = px - fpx;
    fx2Table[x] = px - (fpx + 1);
  }
  const rowBuf = new Float32Array(N);
  for (let y = 0; y < N; y++) {
    const py = y * step;
    const fpy = py | 0;
    const r0 = (fpy === 0 ? cells - 1 : fpy - 1) * cells;
    const r1 = fpy * cells;
    const r2 = (fpy + 1 === cells ? 0 : fpy + 1) * cells;
    const fy0 = py - (fpy - 1);
    const fy1 = py - fpy;
    const fy2 = py - (fpy + 1);
    for (let x = 0; x < N; x++) {
      const c0 = cx0Table[x] as number;
      const c1 = cx1Table[x] as number;
      const c2 = cx2Table[x] as number;
      const fx0 = fx0Table[x] as number;
      const fx1 = fx1Table[x] as number;
      const fx2 = fx2Table[x] as number;
      let near = 9;
      let height = 0;
      let idx = r0 + c0;
      let dx = fx0 - (ptX[idx] as number);
      let dy = fy0 - (ptY[idx] as number);
      let d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r0 + c1;
      dx = fx1 - (ptX[idx] as number);
      dy = fy0 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r0 + c2;
      dx = fx2 - (ptX[idx] as number);
      dy = fy0 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r1 + c0;
      dx = fx0 - (ptX[idx] as number);
      dy = fy1 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r1 + c1;
      dx = fx1 - (ptX[idx] as number);
      dy = fy1 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r1 + c2;
      dx = fx2 - (ptX[idx] as number);
      dy = fy1 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r2 + c0;
      dx = fx0 - (ptX[idx] as number);
      dy = fy2 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r2 + c1;
      dx = fx1 - (ptX[idx] as number);
      dy = fy2 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      idx = r2 + c2;
      dx = fx2 - (ptX[idx] as number);
      dy = fy2 - (ptY[idx] as number);
      d = dx * dx + dy * dy;
      if (d < near) {
        near = d;
        height = ptH[idx] as number;
      }
      rowBuf[x] = height;
    }
    sampleNoiseRow(n9, y, rowBuf);
    sampleNoiseRow(n85, y, rowBuf);
    const dst = y * N * 4 + 1;
    for (let x = 0; x < N; x++) {
      const v = rowBuf[x] as number;
      data[dst + x * 4] = Math.round(Math.min(1, Math.max(0, v)) * 255);
    }
  }
}

/** Strokes of soles, crates and trolleys: most are short, a few cross half of the picture. Writes channel B. */
function writeScuffs(data: Uint8Array, rnd: ViewRng): void {
  const out = new Float32Array(N * N);
  for (let k = 0; k < 300; k++) {
    const long = k % 12 === 0;
    const length = (long ? 90 + rnd() * 160 : 6 + rnd() * 34) * SCALE;
    const wide = (long ? 0.6 : 0.6 + rnd() * 2.2) * SCALE;
    const wEdge = wide + 0.5;
    const maxR2 = wEdge * wEdge;
    const strength = 0.3 + rnd() * 0.7;
    let angle = rnd() * Math.PI * 2;
    const bend = ((rnd() - 0.5) * (long ? 0.004 : 0.05)) / SCALE;
    let x = rnd() * N;
    let y = rnd() * N;
    const invLen = 1 / length;
    for (let s = 0; s < length; s++) {
      angle += bend;
      x += Math.cos(angle);
      y += Math.sin(angle);
      const v = strength * Math.sin(s * invLen * Math.PI) ** 0.5 * (0.55 + 0.45 * rnd());
      const j0 = Math.floor(y - wide);
      const j1 = Math.floor(y + wide);
      const i0 = Math.floor(x - wide);
      const i1 = Math.floor(x + wide);
      for (let j = j0; j <= j1; j++) {
        const dy = j - y;
        const dy2 = dy * dy;
        const row = (j & MASK) * N;
        for (let i = i0; i <= i1; i++) {
          const dx = i - x;
          const d2 = dx * dx + dy2;
          if (d2 >= maxR2) continue;
          const f = wEdge - Math.sqrt(d2);
          const nv = f < 1 ? v * f : v;
          const at = row + (i & MASK);
          if (nv > (out[at] as number)) out[at] = nv;
        }
      }
    }
  }
  for (let i = 0; i < N * N; i++)
    data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, out[i] as number)) * 255);
}

/** Four noise octaves fused row-by-row directly into channel A (no 4 MB intermediate arrays). */
function writeStains(data: Uint8Array, rnd: ViewRng): void {
  const layers = [
    makeNoiseLayer(5, 0.5, rnd),
    makeNoiseLayer(13, 0.28, rnd),
    makeNoiseLayer(41, 0.15, rnd),
    makeNoiseLayer(128, 0.07, rnd),
  ];
  const rowBuf = new Float32Array(N);
  for (let y = 0; y < N; y++) {
    rowBuf.fill(0);
    for (const layer of layers) sampleNoiseRow(layer, y, rowBuf);
    const dst = y * N * 4 + 3;
    for (let x = 0; x < N; x++) {
      const v = rowBuf[x] as number;
      data[dst + x * 4] = Math.round(Math.min(1, Math.max(0, v)) * 255);
    }
  }
}

let atlas: THREE.DataTexture | null = null;

export function getWearAtlas(): THREE.DataTexture {
  if (atlas) return atlas;
  const data = new Uint8Array(N * N * 4);
  writeRuns(data, viewRng(11));
  writeChips(data, viewRng(23));
  writeScuffs(data, viewRng(37));
  writeStains(data, viewRng(53));
  atlas = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.name = 'wear-atlas-1024';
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
