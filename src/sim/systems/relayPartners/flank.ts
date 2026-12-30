/** Vesper Kroll: a group that comes at the hero from outside the direction the hero faces. */

import { Q_ENEMY_POS } from '../../world/queries';
import { Enemy, Position } from '../../world/traits';
import type { SimInternal } from '../internal';
import { PARTNER } from './tuning';

export interface Hero {
  readonly x: number;
  readonly z: number;
  readonly angle: number;
}

export interface FlankGroup {
  readonly pack: number;
  readonly count: number;
  /** The nearest of the group. */
  readonly x: number;
  readonly z: number;
  readonly distance: number;
  /** Angle between the hero's facing and the nearest, 0 to PI. */
  readonly off: number;
}

/** Every group with a member that hunts the hero. Helpers of a caller have their own horn. */
export function huntingGroups(sim: SimInternal, hero: Hero): FlankGroup[] {
  const groups = new Map<number, { count: number; x: number; z: number; distance: number }>();
  for (const e of sim.world.query(Q_ENEMY_POS)) {
    const E = e.get(Enemy);
    const at = e.get(Position);
    if (!E || !at || E.state !== 'chase' || !E.awake || E.kind === 'understudy') continue;
    if (sim.enemyExtra.get(e)?.called) continue;
    const distance = Math.hypot(at.x - hero.x, at.z - hero.z);
    const g = groups.get(E.pack);
    if (!g) groups.set(E.pack, { count: 1, x: at.x, z: at.z, distance });
    else {
      g.count++;
      if (distance < g.distance) Object.assign(g, { x: at.x, z: at.z, distance });
    }
  }
  return [...groups].map(([pack, g]) => ({ pack, ...g, off: offFacing(hero, g) }));
}

function offFacing(hero: Hero, at: { x: number; z: number }): number {
  const turn = Math.atan2(at.x - hero.x, at.z - hero.z) - hero.angle;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
}

/** The nearest group that deserves a call, without those that had one. */
export function findFlank(
  groups: readonly FlankGroup[],
  rank: number,
  told: ReadonlySet<number>,
): FlankGroup | null {
  const { near, far, farPerRank, members, offFacing: limit } = PARTNER.flank;
  let best: FlankGroup | null = null;
  for (const g of groups) {
    if (told.has(g.pack) || g.count < members || g.off < limit) continue;
    if (g.distance <= near || g.distance > far + farPerRank * rank) continue;
    if (!best || g.distance < best.distance) best = g;
  }
  return best;
}

/** The called group while it still comes from outside the view; null once the call is over. */
export function followFlank(groups: readonly FlankGroup[], pack: number): FlankGroup | null {
  const g = groups.find((group) => group.pack === pack);
  return g && g.distance > PARTNER.flank.near && g.off >= PARTNER.flank.inView ? g : null;
}
