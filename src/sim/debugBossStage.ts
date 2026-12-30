/** Places the boss of a review jump. Used by review jumps only; the game itself never calls it. */
import { walkable } from './world/nav';
import { walkableLine } from './world/route';
import type { Sim } from './world/sim';
import { Enemy, Facing, Player, Position, PrevPosition } from './world/traits';

/** Metres of open floor before the boss, and from it to the frame of the exit. */
const CLEAR = { front: 3, exit: 4 } as const;

/**
 * Moves the boss to the first of `places` (metres from the player) that is clear of walls and of the exit, and
 * turns it to the player. `viewer`: direction to the camera, length 1. Leaves the boss alone if none is clear.
 */
export function stageBoss(
  sim: Sim,
  places: readonly { readonly x: number; readonly z: number }[],
  viewer: { readonly x: number; readonly z: number },
): void {
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  const boss = sim.world.query(Enemy, Position).find((e) => e.get(Enemy)?.kind === 'understudy');
  if (!hero || !boss) throw Error('Missing review boss');
  const { exit } = sim.level;
  for (const place of places) {
    const at = { x: hero.x + place.x, z: hero.z + place.z };
    const front = { x: at.x + viewer.x * CLEAR.front, z: at.z + viewer.z * CLEAR.front };
    if (!walkableLine(sim.nav, hero, at) || !walkable(sim.nav, front.x, front.z)) continue;
    if (Math.hypot(exit.x - at.x, exit.z - at.z) < CLEAR.exit) continue;
    const angle = Math.atan2(hero.x - at.x, hero.z - at.z);
    boss.set(Position, at);
    boss.set(PrevPosition, at);
    boss.set(Facing, { angle, prev: angle });
    return;
  }
}
