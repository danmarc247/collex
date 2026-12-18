import { Paint, type PaintId } from '../events';
import { Tile } from '../level/schema';
import { PaintGrid } from '../traits';
import { emit, must, type SimInternal } from './internal';

export function paintGrid(sim: SimInternal) {
  return must(sim.world.get(PaintGrid), 'PaintGrid');
}

/** Paint id under a world point (NONE outside). */
export function paintAt(sim: SimInternal, x: number, z: number): number {
  const g = paintGrid(sim);
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= g.w || cz >= g.h) return Paint.NONE;
  return g.cells[cz * g.w + cx] ?? Paint.NONE;
}

function writeCell(sim: SimInternal, cx: number, cz: number, paint: PaintId): boolean {
  const g = paintGrid(sim);
  if (cx < 0 || cz < 0 || cx >= g.w || cz >= g.h) return false;
  const i = cz * g.w + cx;
  if (sim.level.tiles[i] !== Tile.FLOOR) return false;
  if (g.cells[i] === Paint.VOID) return false;
  g.cells[i] = paint;
  return true;
}

/** Writes a round blob of paint (cells whose centre lies inside the radius) and emits a splat. */
export function splatBlob(
  sim: SimInternal,
  x: number,
  z: number,
  radius: number,
  paint: PaintId,
  angle = 0,
): number {
  let n = 0;
  const r = Math.max(radius, 0.5);
  for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) {
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const dx = cx + 0.5 - x;
      const dz = cz + 0.5 - z;
      if (dx * dx + dz * dz > r * r) continue;
      if (writeCell(sim, cx, cz, paint)) n++;
    }
  }
  // A blob smaller than a cell still marks the cell it lands in.
  if (n === 0 && writeCell(sim, Math.floor(x), Math.floor(z), paint)) n = 1;
  emit(sim, { type: 'splat', x, z, radius, paint, angle, streak: 0 });
  return n;
}

/**
 * Writes a streak along an arc around (x, z) at `radius`, from angle `a0` across `width` radians (facing
 * convention: 0 is +z). Emits one splat with the arc's centre angle and length.
 */
export function splatArc(
  sim: SimInternal,
  x: number,
  z: number,
  radius: number,
  a0: number,
  width: number,
  paint: PaintId,
): number {
  const len = Math.abs(width) * radius;
  const samples = Math.max(2, Math.ceil(len / 0.5));
  let n = 0;
  for (let i = 0; i <= samples; i++) {
    const a = a0 + (width * i) / samples;
    if (writeCell(sim, Math.floor(x + Math.sin(a) * radius), Math.floor(z + Math.cos(a) * radius), paint))
      n++;
  }
  const mid = a0 + width / 2;
  emit(sim, {
    type: 'splat',
    x: x + Math.sin(mid) * radius,
    z: z + Math.cos(mid) * radius,
    radius: 0.5,
    paint,
    angle: mid,
    streak: len,
  });
  return n;
}

/** Writes exactly one cell (corpse foam, cut-to-black void). Returns whether it was written. */
export function paintCell(sim: SimInternal, x: number, z: number, paint: PaintId): boolean {
  return writeCell(sim, Math.floor(x), Math.floor(z), paint);
}
