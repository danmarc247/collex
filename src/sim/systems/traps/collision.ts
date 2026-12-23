import { clamp } from '../internal';
import { normalizeDir, rayAabbIntersect, rayCircleIntersect } from './geometry';
import type { TrapSimState } from './types';

/** True when a circle at (x, z) with radius `r` overlaps any wall box or intact solid destructible cover. */
export function circleCollidesWithCoverOrWall(state: TrapSimState, x: number, z: number, r: number): boolean {
  for (const w of state.walls) {
    const cx = clamp(x, w.minX, w.maxX);
    const cz = clamp(z, w.minZ, w.maxZ);
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < r * r - 1e-9) return true;
  }
  for (const cover of state.covers) {
    if (!cover.solid || cover.integrity === 'destroyed') continue;
    const dx = x - cover.x;
    const dz = z - cover.z;
    const sumR = r + cover.radius;
    if (dx * dx + dz * dz < sumR * sumR - 1e-9) return true;
  }
  return false;
}

/**
 * Moves a unit by `(dx, dz)` while respecting wall and solid cover collisions.
 * Leaves `prevX/prevZ` intact until the next fixed step so tripwires detect fast crossings.
 */
export function moveTrapUnit(state: TrapSimState, unitId: string, dx: number, dz: number): boolean {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit?.alive) return false;
  const nx = unit.x + dx * unit.speedMult;
  const nz = unit.z + dz * unit.speedMult;
  if (!circleCollidesWithCoverOrWall(state, nx, nz, unit.radius)) {
    unit.x = nx;
    unit.z = nz;
    return true;
  }
  // Axis-separated slide fallback
  let moved = false;
  if (!circleCollidesWithCoverOrWall(state, nx, unit.z, unit.radius)) {
    unit.x = nx;
    moved = true;
  }
  if (!circleCollidesWithCoverOrWall(state, unit.x, nz, unit.radius)) {
    unit.z = nz;
    moved = true;
  }
  return moved;
}

/** Computes unobstructed ray distance in `[0, maxRange]` against walls and LoS-blocking cover. */
export function computeRayDistance(
  state: TrapSimState,
  ox: number,
  oz: number,
  dirX: number,
  dirZ: number,
  maxRange: number,
): number {
  const dir = normalizeDir(dirX, dirZ);
  let best = maxRange;

  for (const w of state.walls) {
    const t = rayAabbIntersect(ox, oz, dir.x, dir.z, w.minX, w.minZ, w.maxX, w.maxZ);
    if (t !== null && t < best) best = t;
  }

  for (const cover of state.covers) {
    if (!cover.blocksLos || cover.integrity === 'destroyed') continue;
    const t = rayCircleIntersect(ox, oz, dir.x, dir.z, cover.x, cover.z, cover.radius);
    if (t !== null && t < best) best = t;
  }

  return best;
}

/** True when the segment `(ax, az) -> (bx, bz)` is unobstructed by walls and intact LoS-blocking cover. */
export function hasLineOfSight(state: TrapSimState, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1e-8) return true;
  const clearDist = computeRayDistance(state, ax, az, dx / dist, dz / dist, dist);
  return clearDist >= dist - 1e-4;
}

/** True when a world coordinate is obscured by an active pressure vent steam plume. */
export function isPointObscuredBySteam(state: TrapSimState, x: number, z: number): boolean {
  for (const vent of state.pressureVents) {
    if (!vent.active || !vent.enabled) continue;
    const effectiveRange = computeRayDistance(state, vent.x, vent.z, vent.dirX, vent.dirZ, vent.range);
    const vx = x - vent.x;
    const vz = z - vent.z;
    const along = vx * vent.dirX + vz * vent.dirZ;
    if (along < 0 || along > effectiveRange) continue;
    const perp = Math.abs(vx * -vent.dirZ + vz * vent.dirX);
    if (perp <= Math.max(vent.halfWidth, vent.obscureRadius * 0.5)) {
      return true;
    }
  }
  return false;
}
