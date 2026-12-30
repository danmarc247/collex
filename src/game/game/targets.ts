/** What lies under the cursor or in reach: pure searches in the world, used by mouse and gamepad control. */
import type { Station } from '../../sim/level';
import { observePlayer, observeTargets } from '../../sim/observations';
import { WEAPONS } from '../../sim/tuning';
import type { Sim } from '../../sim/world/sim';
import type { LockTarget } from '../attackLock';

export interface Point {
  x: number;
  z: number;
}

export interface DropTarget extends Point {
  entityId: number;
}

/** The nearest living enemy within `radius` metres of (x, z). */
export function enemyNear(sim: Sim, x: number, z: number, radius: number): LockTarget | null {
  let best: LockTarget | null = null;
  let bestD2 = radius * radius;
  for (const q of observeTargets(sim, 'enemy', x, z, radius)) {
    const d2 = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = q;
    }
  }
  return best;
}

/** The nearest station, vendor or exit within `radius` metres of (x, z). */
export function stationNear(
  stations: readonly Pick<Station, 'x' | 'z'>[],
  x: number,
  z: number,
  radius: number,
): Point | null {
  let best: Point | null = null;
  let bestD2 = radius * radius;
  for (const s of stations) {
    const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { x: s.x, z: s.z };
    }
  }
  return best;
}

/** The nearest piece of gear on the ground within `radius` metres of (x, z). Scrip and stims are not clicked. */
export function gearNear(sim: Sim, x: number, z: number, radius: number): DropTarget | null {
  let best: DropTarget | null = null;
  let bestD2 = radius * radius;
  for (const p of observeTargets(sim, 'gear', x, z, radius)) {
    const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { entityId: p.id, x: p.x, z: p.z };
    }
  }
  return best;
}

/** Effective reach of the equipped weapon class in metres. */
export function attackRange(sim: Sim): number {
  const p = observePlayer(sim);
  const w = WEAPONS[p?.weaponClass ?? 'baton'];
  return w.projectile ? 11.5 : w.range[0] + 0.55;
}
