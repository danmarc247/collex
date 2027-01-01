/**
 * Pre-baked 512x512 seamless, tileable RGBA surface-wear LUT shared by `tslTextures.ts`.
 * Baked once on CPU at startup and cached as a singleton `DataTexture`.
 */
import * as THREE from 'three/webgpu';

/** Resolution (width = height) of the pre-baked tileable surface-wear RGBA lookup texture. */
export const WEAR_LUT_SIZE = 512;

function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function smoothstepCpu(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildPeriodicGrid(gx: number, gy: number, seed: number): Float32Array {
  const grid = new Float32Array(gx * gy);
  for (let y = 0; y < gy; y++) {
    const row = y * gx;
    for (let x = 0; x < gx; x++) grid[row + x] = hash2i(x, y, seed);
  }
  return grid;
}

interface GridXTable {
  readonly x0: Int32Array;
  readonly x1: Int32Array;
  readonly sx: Float32Array;
}

function buildGridXTable(gx: number, size: number): GridXTable {
  const x0 = new Int32Array(size);
  const x1 = new Int32Array(size);
  const sx = new Float32Array(size);
  const mask = gx - 1;
  const scale = gx / size;
  for (let px = 0; px < size; px++) {
    const fx = px * scale;
    const i0 = fx | 0;
    const tx = fx - i0;
    x0[px] = i0 & mask;
    x1[px] = (i0 + 1) & mask;
    sx[px] = tx * tx * (3 - 2 * tx);
  }
  return { x0, x1, sx };
}

function gridRowParams(gy: number, v: number, gx: number): [number, number, number] {
  const fy = v * gy;
  const y0 = fy | 0;
  const ty = fy - y0;
  const y1 = (y0 + 1) & (gy - 1);
  return [y0 * gx, y1 * gx, ty * ty * (3 - 2 * ty)];
}

function sampleGridAt(
  grid: Float32Array,
  r0: number,
  r1: number,
  sy: number,
  x0: number,
  x1: number,
  sx: number,
): number {
  const g00 = grid[r0 + x0] as number;
  const g10 = grid[r1 + x0] as number;
  const a = g00 + ((grid[r0 + x1] as number) - g00) * sx;
  const b = g10 + ((grid[r1 + x1] as number) - g10) * sx;
  return a + (b - a) * sy;
}

function buildWorleyPoints(cells: number, seed: number): Float32Array {
  const pts = new Float32Array(cells * cells * 2);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const i = (cy * cells + cx) * 2;
      pts[i] = 0.14 + 0.72 * hash2i(cx, cy, seed);
      pts[i + 1] = 0.14 + 0.72 * hash2i(cx, cy, seed + 193);
    }
  }
  return pts;
}

function worleyEdge(
  pts: Float32Array,
  mask: number,
  row0: number,
  row1: number,
  row2: number,
  cy0: number,
  px: number,
  py: number,
): number {
  const cx0 = px | 0;
  const c0 = (cx0 - 1) & mask;
  const c1 = cx0 & mask;
  const c2 = (cx0 + 1) & mask;
  const fx0 = cx0 - 1 - px;
  const fx1 = cx0 - px;
  const fx2 = cx0 + 1 - px;
  const fy0 = cy0 - 1 - py;
  const fy1 = cy0 - py;
  const fy2 = cy0 + 1 - py;
  let d1 = 1e9;
  let d2 = 1e9;
  let i = (row0 + c0) * 2;
  let dx = fx0 + (pts[i] as number);
  let dy = fy0 + (pts[i + 1] as number);
  let distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row0 + c1) * 2;
  dx = fx1 + (pts[i] as number);
  dy = fy0 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row0 + c2) * 2;
  dx = fx2 + (pts[i] as number);
  dy = fy0 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row1 + c0) * 2;
  dx = fx0 + (pts[i] as number);
  dy = fy1 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row1 + c1) * 2;
  dx = fx1 + (pts[i] as number);
  dy = fy1 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row1 + c2) * 2;
  dx = fx2 + (pts[i] as number);
  dy = fy1 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row2 + c0) * 2;
  dx = fx0 + (pts[i] as number);
  dy = fy2 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row2 + c1) * 2;
  dx = fx1 + (pts[i] as number);
  dy = fy2 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  i = (row2 + c2) * 2;
  dx = fx2 + (pts[i] as number);
  dy = fy2 + (pts[i + 1] as number);
  distSq = dx * dx + dy * dy;
  if (distSq < d1) {
    d2 = d1;
    d1 = distSq;
  } else if (distSq < d2) {
    d2 = distSq;
  }
  return Math.sqrt(d2) - Math.sqrt(d1);
}

let cachedWearLut: THREE.DataTexture | null = null;

/**
 * Lazily bakes and caches the deterministic, tileable 512x512 RGBA surface-wear LUT:
 * R = Voronoi cracks, G = anisotropic brushed metal + rust, B = 4-octave fBM clouds, A = micro-grain.
 */
export function getWearLutTexture(): THREE.DataTexture {
  if (cachedWearLut) return cachedWearLut;
  const size = WEAR_LUT_SIZE;
  const invSize = 1 / size;
  const data = new Uint8Array(size * size * 4);
  const worley8 = buildWorleyPoints(8, 101);
  const worley16 = buildWorleyPoints(16, 211);
  const g4 = buildPeriodicGrid(4, 4, 307);
  const g8 = buildPeriodicGrid(8, 8, 409);
  const g16 = buildPeriodicGrid(16, 16, 521);
  const g32 = buildPeriodicGrid(32, 32, 631);
  const g64 = buildPeriodicGrid(64, 64, 743);
  const satinA = buildPeriodicGrid(4, 64, 853);
  const satinB = buildPeriodicGrid(8, 128, 967);
  const rustA = buildPeriodicGrid(8, 8, 1087);
  const rustB = buildPeriodicGrid(16, 16, 1201);
  const tx4 = buildGridXTable(4, size);
  const tx8 = buildGridXTable(8, size);
  const tx16 = buildGridXTable(16, size);
  const tx32 = buildGridXTable(32, size);
  const tx64 = buildGridXTable(64, size);

  let o = 0;
  for (let py = 0; py < size; py++) {
    const v = py * invSize;
    const w8y = v * 8;
    const w8cy = w8y | 0;
    const w8r0 = ((w8cy - 1) & 7) * 8;
    const w8r1 = (w8cy & 7) * 8;
    const w8r2 = ((w8cy + 1) & 7) * 8;
    const w16y = v * 16;
    const w16cy = w16y | 0;
    const w16r0 = ((w16cy - 1) & 15) * 16;
    const w16r1 = (w16cy & 15) * 16;
    const w16r2 = ((w16cy + 1) & 15) * 16;
    const [g4r0, g4r1, g4sy] = gridRowParams(4, v, 4);
    const [g8r0, g8r1, g8sy] = gridRowParams(8, v, 8);
    const [g16r0, g16r1, g16sy] = gridRowParams(16, v, 16);
    const [g32r0, g32r1, g32sy] = gridRowParams(32, v, 32);
    const [g64r0, g64r1, g64sy] = gridRowParams(64, v, 64);
    const [sAr0, sAr1, sAsy] = gridRowParams(64, v, 4);
    const [sBr0, sBr1, sBsy] = gridRowParams(128, v, 8);
    const [rAr0, rAr1, rAsy] = gridRowParams(8, v, 8);
    const [rBr0, rBr1, rBsy] = gridRowParams(16, v, 16);

    for (let px = 0; px < size; px++, o += 4) {
      const u = px * invSize;
      const vein1 = 1 - smoothstepCpu(0.02, 0.24, worleyEdge(worley8, 7, w8r0, w8r1, w8r2, w8cy, u * 8, w8y));
      const vein2 =
        1 - smoothstepCpu(0.02, 0.22, worleyEdge(worley16, 15, w16r0, w16r1, w16r2, w16cy, u * 16, w16y));
      const x40 = tx4.x0[px] as number;
      const x41 = tx4.x1[px] as number;
      const s4 = tx4.sx[px] as number;
      const x80 = tx8.x0[px] as number;
      const x81 = tx8.x1[px] as number;
      const s8 = tx8.sx[px] as number;
      const x160 = tx16.x0[px] as number;
      const x161 = tx16.x1[px] as number;
      const s16 = tx16.sx[px] as number;
      const x320 = tx32.x0[px] as number;
      const x321 = tx32.x1[px] as number;
      const s32 = tx32.sx[px] as number;
      const x640 = tx64.x0[px] as number;
      const x641 = tx64.x1[px] as number;
      const s64 = tx64.sx[px] as number;
      const brushed =
        sampleGridAt(satinA, sAr0, sAr1, sAsy, x40, x41, s4) * 0.58 +
        sampleGridAt(satinB, sBr0, sBr1, sBsy, x80, x81, s8) * 0.42;
      const rustPatch =
        sampleGridAt(rustA, rAr0, rAr1, rAsy, x80, x81, s8) * 0.65 +
        sampleGridAt(rustB, rBr0, rBr1, rBsy, x160, x161, s16) * 0.35;
      const v32 = sampleGridAt(g32, g32r0, g32r1, g32sy, x320, x321, s32);
      const fbm =
        sampleGridAt(g4, g4r0, g4r1, g4sy, x40, x41, s4) * 0.48 +
        sampleGridAt(g8, g8r0, g8r1, g8sy, x80, x81, s8) * 0.27 +
        sampleGridAt(g16, g16r0, g16r1, g16sy, x160, x161, s16) * 0.15 +
        v32 * 0.1;
      const grit = v32 * 0.58 + sampleGridAt(g64, g64r0, g64r1, g64sy, x640, x641, s64) * 0.42;
      data[o] = Math.round(clamp01(vein1 * 0.72 + vein2 * 0.38) * 255);
      data[o + 1] = Math.round(clamp01((brushed * 0.62 + rustPatch * 0.38 - 0.16) / 0.68) * 255);
      data[o + 2] = Math.round(clamp01((fbm - 0.18) / 0.64) * 255);
      data[o + 3] = Math.round(clamp01((grit - 0.14) / 0.72) * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'tsl-wear-lut-512';
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedWearLut = tex;
  return tex;
}
