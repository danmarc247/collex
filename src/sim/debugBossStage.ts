/** Places the boss of a review jump. Used by review jumps only; the game itself never calls it. */
import { hexToWorld } from './core';
import { rectCenter } from './level';
import { getEnemyLiveState, setEnemyLiveState } from './systems';
import { walkable } from './world/nav';
import { walkableLine } from './world/route';
import type { Sim } from './world/sim';
import { Enemy, Facing, Player, Position, PrevPosition } from './world/traits';

/** Metres of open floor before the boss, and from it to the frame of the exit. */
const CLEAR = { front: 3, exit: 4 } as const;

const findBoss = (sim: Sim) =>
  sim.world.query(Enemy, Position).find((e) => e.get(Enemy)?.kind === 'understudy');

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
  const boss = findBoss(sim);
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

/**
 * Puts player and boss `apart` metres from each other on a free line, the boss as nearly as possible in the
 * direction `up` (radians), in the largest hall that has room for it. `archetypeId`: the boss gets this body.
 */
export function stageBossApart(sim: Sim, up: number, apart: number, archetypeId?: 'cobalt_leviathan'): void {
  const hero = sim.world.queryFirst(Player, Position);
  const boss = findBoss(sim);
  if (!hero || !boss) throw Error('Missing review boss');
  const { exit, rooms } = sim.level;
  const { nav } = sim;
  const free = (at: { x: number; z: number }) =>
    [0, 1, 2, 3, 4, 5].every((i) => {
      const turn = (i * Math.PI) / 3;
      return walkable(nav, at.x + Math.sin(turn) * CLEAR.front, at.z + Math.cos(turn) * CLEAR.front);
    });
  // The middle of every room first, the largest room first, then the rest of their floor.
  const largest = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h);
  const centres = largest.map((room) => {
    const c = rectCenter(room);
    return hexToWorld(c.x, c.y);
  });
  for (const { x, y, w, h } of largest)
    for (let row = y + 2; row < y + h - 2; row += 2)
      for (let col = x + 2; col < x + w - 2; col += 2) centres.push(hexToWorld(col, row));
  for (let i = 0; i <= 14; i++)
    for (const turn of i === 0 ? [up] : [up + i * 0.22, up - i * 0.22])
      for (const at of centres) {
        if (!free(at) || Math.hypot(exit.x - at.x, exit.z - at.z) < CLEAR.exit) continue;
        const from = { x: at.x - Math.sin(turn) * apart, z: at.z - Math.cos(turn) * apart };
        if (!walkableLine(nav, from, at)) continue;
        const angle = Math.atan2(from.x - at.x, from.z - at.z);
        for (const [who, place] of [
          [hero, from],
          [boss, at],
        ] as const) {
          who.set(Position, place);
          who.set(PrevPosition, place);
        }
        boss.set(Facing, { angle, prev: angle });
        const mind = boss.get(Enemy);
        // The last boss of the game never sleeps: it is called and comes.
        if (mind && sim.level.tilesetId !== 'wet_room_finale')
          boss.set(Enemy, { ...mind, awake: false, state: 'idle', stateSteps: 0 });
        const live = getEnemyLiveState(sim.world, boss);
        if (archetypeId && live) setEnemyLiveState(sim.world, boss, { ...live, archetypeId });
        return;
      }
  throw Error('No room for the review boss');
}
