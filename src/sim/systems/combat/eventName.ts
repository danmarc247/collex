import type { Entity } from 'koota';
import { sectorIdentity } from '../combatHooks';
import type { SimInternal } from '../internal';
import { getEnemyLiveState } from './enemyState';

/**
 * The `archetype` field of an enemy's events, ready to spread: its name in the roster of Sector II or of the
 * late sectors. Empty for a plain body and for bosses, which go through `bossEventIds`. The sounds go by it.
 */
export function eventName(sim: SimInternal, e: Entity): { archetype?: string } {
  const archetype =
    getEnemyLiveState(sim.world, e)?.archetypeId ??
    sim.sector2EntityMeta?.[e as number]?.archetypeId ??
    sectorIdentity(sim, e)?.archetype;
  return archetype && archetype !== 'understudy' ? { archetype } : {};
}
