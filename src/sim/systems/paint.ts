import { HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../core';
import { Tile } from '../level';
import { Paint, type PaintId } from '../world/events';
import { Clock, PaintGrid, type PaintState, Position } from '../world/traits';
import { emit, must, type SimInternal } from './internal';

const tmpHex = { col: 0, row: 0 };
const tmpWorld = { x: 0, z: 0 };

export function paintGrid(sim: SimInternal) {
  return must(sim.world.get(PaintGrid), 'PaintGrid');
}

/** Paint id under a world point (NONE outside). */
export const paintAt = (sim: SimInternal, x: number, z: number): number => paintIn(paintGrid(sim), x, z);

/** `paintAt` for a caller that asks for many points and already holds the grid. */
export function paintIn(g: PaintState, x: number, z: number): number {
  const { col, row } = worldToHex(x, z, tmpHex);
  if (col < 0 || row < 0 || col >= g.w || row >= g.h) return Paint.NONE;
  return g.cells[row * g.w + col] ?? Paint.NONE;
}

function writeCellTo(
  sim: SimInternal,
  g: PaintState,
  tick: number,
  cx: number,
  cz: number,
  paint: PaintId,
): boolean {
  if (cx < 0 || cz < 0 || cx >= g.w || cz >= g.h) return false;
  const i = cz * g.w + cx;
  if (sim.level.tiles[i] !== Tile.FLOOR) return false;
  if (g.cells[i] === Paint.VOID) return false;
  g.cells[i] = paint;
  if (g.born) g.born[i] = tick;
  return true;
}

function writeCell(sim: SimInternal, cx: number, cz: number, paint: PaintId): boolean {
  const g = paintGrid(sim);
  const tick = g.born ? must(sim.world.get(Clock)).tick : 0;
  return writeCellTo(sim, g, tick, cx, cz, paint);
}

/** Writes a round blob of paint (hexes whose centre lies inside the radius) and emits a splat. */
export function splatBlob(
  sim: SimInternal,
  x: number,
  z: number,
  radius: number,
  paint: PaintId,
  angle = 0,
  streak = 0,
): number {
  const g = paintGrid(sim);
  const tick = g.born ? must(sim.world.get(Clock)).tick : 0;
  let n = 0;
  const r = Math.max(radius, 0.55);
  const c0 = worldToHex(x, z, tmpHex);
  const rc = Math.ceil(r / HEX_W) + 1;
  const rr = Math.ceil(r / HEX_ROW) + 1;
  for (let row = c0.row - rr; row <= c0.row + rr; row++) {
    for (let col = c0.col - rc; col <= c0.col + rc; col++) {
      const pt = hexToWorld(col, row, tmpWorld);
      const dx = pt.x - x;
      const dz = pt.z - z;
      if (dx * dx + dz * dz > r * r) continue;
      if (writeCellTo(sim, g, tick, col, row, paint)) n++;
    }
  }
  if (n === 0 && writeCellTo(sim, g, tick, c0.col, c0.row, paint)) n = 1;
  emit(sim, {
    type: 'splat',
    x,
    z,
    radius,
    paint,
    angle,
    streak,
    ...(streak > 0 ? { kill: true as const } : {}),
  });
  return n;
}

/**
 * Writes a streak along an arc around (x, z) at `radius`, from angle `a0` across `width` radians.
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
  const g = paintGrid(sim);
  const tick = g.born ? must(sim.world.get(Clock)).tick : 0;
  const len = Math.abs(width) * radius;
  const samples = Math.max(2, Math.ceil(len / 0.5));
  let n = 0;
  for (let i = 0; i <= samples; i++) {
    const a = a0 + (width * i) / samples;
    const { col, row } = worldToHex(x + Math.sin(a) * radius, z + Math.cos(a) * radius, tmpHex);
    if (writeCellTo(sim, g, tick, col, row, paint)) n++;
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

/** Writes exactly one hex cell (corpse foam, cut-to-black void). Returns whether it was written. */
export function paintCell(sim: SimInternal, x: number, z: number, paint: PaintId): boolean {
  const { col, row } = worldToHex(x, z, tmpHex);
  return writeCell(sim, col, row, paint);
}

/** Only the visual direction and length differ from a round blob. Keep the one combat draw. */
export function splatKill(sim: SimInternal, pos: { x: number; z: number }, radius: number, paint: PaintId) {
  const player = sim.player?.get(Position);
  const angle = player ? Math.atan2(pos.z - player.z, pos.x - player.x) : 0;
  return splatBlob(
    sim,
    pos.x,
    pos.z,
    radius,
    paint,
    angle + sim.rng.combat.range(-0.4, 0.4),
    Math.min(3.5, 1.3 * radius),
  );
}

export function createPaintGrid(w: number, h: number, lifetime: number): PaintState {
  const grid: PaintState = { w, h, cells: new Uint8Array(w * h) };
  if (lifetime) grid.born = new Uint32Array(w * h);
  return grid;
}

export function resetPaint(sim: SimInternal) {
  sim.paintDecaySteps = sim.nextPaintDecaySteps ?? 0;
  sim.world.set(PaintGrid, createPaintGrid(sim.level.w, sim.level.h, sim.paintDecaySteps));
}

/** Interleave the 60 slices. Overflow stays painted until its slice comes round again. */
export function expirePaint(sim: SimInternal, tick: number) {
  const { w, cells, born } = paintGrid(sim);
  const lifetime = sim.paintDecaySteps;
  if (!born || !lifetime) return 0;
  let cleared = 0,
    checked = 0;
  for (let i = tick % 60; i < cells.length; i += 60) {
    checked++;
    const paint = cells[i] as PaintId;
    if (!paint || paint === Paint.VOID || tick - (born[i] ?? 0) < lifetime) continue;
    cells[i] = Paint.NONE;
    emit(sim, { type: 'paintExpire', col: i % w, row: Math.floor(i / w), paint });
    if (++cleared === 128) break;
  }
  return checked;
}

export function killPaint(sim: SimInternal, crit: boolean): PaintId {
  const fx = sim.p.effects;
  if (fx.has('industrial_cyan')) return Paint.CYAN;
  if (fx.has('monochrome_bleach')) return Paint.WHITE;
  if (crit && fx.has('sodium_overdrive')) return Paint.AMBER;
  return Paint.CRIMSON;
}
