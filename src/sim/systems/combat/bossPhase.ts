import type { Entity } from 'koota';
import { Enemy, Health } from '../../world/traits';
import { onBossDamaged } from '../bossChoreography';
import type { SimInternal } from '../internal';
import { emitAudioEvent } from './audio';
import { bossEventIds } from './death';
import { getEnemyLiveState } from './enemyState';

/** After any damage to an enemy: a boss whose health crossed a threshold changes its phase. */
export function checkBossPhase(sim: SimInternal, e: Entity): void {
  if (e.get(Enemy)?.kind !== 'understudy') return;
  const health = e.get(Health);
  if (!health) return;
  const shift = onBossDamaged(sim, e, health.hp, health.max);
  if (!shift) return;
  const archetype =
    sim.sector2EntityMeta?.[e as number]?.archetypeId ?? getEnemyLiveState(sim.world, e)?.archetypeId;
  emitAudioEvent(sim, {
    type: 'phase',
    ...bossEventIds(sim, e, archetype),
    phase: shift.toPhase,
    invulnTicks: shift.invulnTicks,
    x: shift.originX,
    z: shift.originZ,
  });
}
