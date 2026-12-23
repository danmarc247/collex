import { hexDistance } from '../../hex';
import { C_HEX_ROW, C_HEX_W, C_PACK_HALO, C_PACK_SEED_GAP, SEED_PAD_X, SEED_PAD_Y } from './constants';

/** Inline odd-r hex step distance matching `hexDistance` in `src/sim/hex.ts`. */
export function fastHexDist(c1: number, r1: number, c2: number, r2: number): number {
  const q1 = c1 - ((r1 - (r1 & 1)) >> 1);
  const q2 = c2 - ((r2 - (r2 & 1)) >> 1);
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) * 0.5;
}

function buildHexDisk(radius: number): readonly [Int8Array, Int8Array] {
  const even: number[] = [];
  const odd: number[] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius - 1; dx <= radius + 1; dx++) {
      if (hexDistance(dx, dy, 0, 0) <= radius) even.push(dx, dy);
      if (hexDistance(dx, 1 + dy, 0, 1) <= radius) odd.push(dx, dy);
    }
  }
  return [new Int8Array(even), new Int8Array(odd)];
}

/** Precomputed odd-r disk offset tables `[dx, dy, ...]` for radii 0..4, indexed by `[radius][y & 1]`. */
export const HEX_DISKS: readonly (readonly [Int8Array, Int8Array])[] = [
  buildHexDisk(0),
  buildHexDisk(1),
  buildHexDisk(2),
  buildHexDisk(3),
  buildHexDisk(4),
];

/** Stamps `[x, y]` cells into `cellStamp` with `stampId`. */
export function stampCells(
  cellStamp: Int32Array,
  w: number,
  cells: readonly (readonly [number, number])[],
  stampId: number,
): void {
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k] as readonly [number, number];
    cellStamp[c[1] * w + c[0]] = stampId;
  }
}

/** Exact count of stamped cells within `radius` hex steps of `(x, y)`. */
export function stampedAroundCount(
  cellStamp: Int32Array,
  w: number,
  h: number,
  cells: readonly (readonly [number, number])[],
  x: number,
  y: number,
  radius: number,
  stampId: number,
): number {
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i] as readonly [number, number];
      if (fastHexDist(c[0], c[1], x, y) <= radius) k++;
    }
    return k;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number);
    const ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && cellStamp[ny * w + nx] === stampId) k++;
  }
  return k;
}

/** True when at least `minCount` stamped cells lie within `radius` hex steps of `(x, y)` (early exit). */
export function stampedAroundAtLeast(
  cellStamp: Int32Array,
  w: number,
  h: number,
  cells: readonly (readonly [number, number])[],
  x: number,
  y: number,
  radius: number,
  stampId: number,
  minCount: number,
): boolean {
  if (minCount <= 0) return true;
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i] as readonly [number, number];
      if (fastHexDist(c[0], c[1], x, y) <= radius && ++k >= minCount) return true;
    }
    return false;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number);
    const ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && cellStamp[ny * w + nx] === stampId) {
      if (++k >= minCount) return true;
    }
  }
  return false;
}

/** Marks `halo` around `(x, y)` within `PACK_HALO` hex steps using the precomputed disk table. */
export function stampHalo(halo: Int32Array, w: number, h: number, x: number, y: number, tag: number): void {
  const table = HEX_DISKS[C_PACK_HALO];
  if (table) {
    const offsets = table[y & 1] as Int8Array;
    for (let i = 0; i < offsets.length; i += 2) {
      const hx = x + (offsets[i] as number);
      const hy = y + (offsets[i + 1] as number);
      if (hx < 0 || hy < 0 || hx >= w || hy >= h) continue;
      const idx = hy * w + hx;
      if (halo[idx] === 0) halo[idx] = tag;
    }
    return;
  }
  for (let dy = -C_PACK_HALO; dy <= C_PACK_HALO; dy++) {
    for (let dx = -C_PACK_HALO - 1; dx <= C_PACK_HALO + 1; dx++) {
      const hx = x + dx;
      const hy = y + dy;
      if (hx < 0 || hy < 0 || hx >= w || hy >= h || fastHexDist(hx, hy, x, y) > C_PACK_HALO) continue;
      const idx = hy * w + hx;
      if (halo[idx] === 0) halo[idx] = tag;
    }
  }
}

/** Marks `seedBlocked` for all grid cells whose world center is `< PACK_SEED_GAP` from `(sx, sz)`. */
export function blockWorldSeed(
  seedBlocked: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sx: number,
  sz: number,
): void {
  const x0 = Math.max(0, cx - SEED_PAD_X);
  const y0 = Math.max(0, cy - SEED_PAD_Y);
  const x1 = Math.min(w - 1, cx + SEED_PAD_X);
  const y1 = Math.min(h - 1, cy + SEED_PAD_Y);
  for (let y = y0; y <= y1; y++) {
    const rowOff = y * w;
    const rowShift = (y & 1) * 0.5 + 0.5;
    const dz = sz - (y + 0.5) * C_HEX_ROW;
    if (Math.abs(dz) >= C_PACK_SEED_GAP) continue;
    for (let x = x0; x <= x1; x++) {
      const i = rowOff + x;
      if (seedBlocked[i]) continue;
      const dx = sx - (x + rowShift) * C_HEX_W;
      if (Math.hypot(dx, dz) < C_PACK_SEED_GAP) seedBlocked[i] = 1;
    }
  }
}
