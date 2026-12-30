/** Whether a mark on the floor would touch an attack warning that is drawn in this frame. */
import type { DecalBatch } from '../decals';

/** Reads the places of the warnings from the batch itself, so every source of warnings counts. */
export function underWarning(batch: DecalBatch, x: number, z: number, reach: number): boolean {
  const m = batch.mesh.instanceMatrix.array;
  for (let i = 0; i < batch.attackEnd; i++) {
    const o = i * 16;
    const dx = x - (m[o + 12] ?? 0);
    const dz = z - (m[o + 14] ?? 0);
    // The columns are the axes of the mark, as long as half its extents.
    const ax = m[o] ?? 0;
    const az = m[o + 2] ?? 0;
    const bx = m[o + 8] ?? 0;
    const bz = m[o + 10] ?? 0;
    const sx = Math.hypot(ax, az) || 1;
    const sz = Math.hypot(bx, bz) || 1;
    if (Math.abs(dx * ax + dz * az) / sx < sx + reach && Math.abs(dx * bx + dz * bz) / sz < sz + reach)
      return true;
  }
  return false;
}
