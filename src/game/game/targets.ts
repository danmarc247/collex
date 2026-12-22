/** What lies under the cursor or in reach: pure searches in the world, used by mouse and gamepad control. */
import type { Station } from '../../sim/level';
import type { Sim } from '../../sim/sim';
import { Drop, Enemy, Player, Position } from '../../sim/traits';
import { WEAPONS } from '../../sim/tuning';
import type { LockTarget } from '../attackLock';

export interface Point {
  x: number;
  z: number;
}

export interface DropTarget extends Point {
  entityId: number;
}

type World = Sim['world'];

/** The nearest living enemy within `radius` metres of (x, z). */
export function enemyNear(world: World, x: number, z: number, radius: number): LockTarget | null {
  let best: LockTarget | null = null;
  let bestD2 = radius * radius;
  world.query(Enemy, Position).forEach((e) => {
    const q = e.get(Position);
    if (!q) return;
    const d2 = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { id: e as number, x: q.x, z: q.z };
    }
  });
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
export function gearNear(world: World, x: number, z: number, radius: number): DropTarget | null {
  let best: DropTarget | null = null;
  let bestD2 = radius * radius;
  world.query(Drop, Position).forEach((e) => {
    const d = e.get(Drop);
    const p = e.get(Position);
    if (!d || !p || d.what !== 'item') return;
    const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { entityId: e as number, x: p.x, z: p.z };
    }
  });
  return best;
}

/** Effective reach of the equipped weapon class in metres. */
export function attackRange(world: World): number {
  const p = world.queryFirst(Player)?.get(Player);
  const w = WEAPONS[p?.weaponClass ?? 'baton'];
  return w.projectile ? 11.5 : w.range[0] + 0.55;
}
