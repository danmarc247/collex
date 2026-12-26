import { fastHexDist, HEX_DISKS } from './grid';

export interface PackedCells {
  readonly stamp: Int32Array;
  readonly w: number;
  readonly h: number;
  readonly x: Int16Array;
  readonly y: Int16Array;
}

export function stampedAroundPacked(
  g: PackedCells,
  count: number,
  x: number,
  y: number,
  radius: number,
  sid: number,
  minCount: number,
): boolean {
  if (minCount <= 0) return true;
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < count; i++) {
      if (fastHexDist(g.x[i] as number, g.y[i] as number, x, y) <= radius && ++k >= minCount) return true;
    }
    return false;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number),
      ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && g.stamp[ny * g.w + nx] === sid && ++k >= minCount)
      return true;
  }
  return false;
}

export function materializeNearCells(
  g: PackedCells,
  count: number,
  sx: number,
  sy: number,
  radius: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < count; k++) {
    const x = g.x[k] as number,
      y = g.y[k] as number;
    if (Math.abs(x - sx) <= radius && Math.abs(y - sy) <= radius) out.push([x, y]);
  }
  return out;
}
