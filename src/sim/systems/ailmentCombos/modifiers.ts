import type { Entity } from 'koota';
import { round4 } from '../../math/rounding';
import type { Sim } from '../../world/sim';
import { limitDamageBonus, limitSlow } from '../bossAilmentLimits';
import { clamp } from '../internal';
import { ENEMY_AILMENT_DEFS } from './definitions.data';
import { getWorldState } from './state';
import { ENEMY_AILMENT_IDS } from './types';

function speedMult(sim: Sim, enemy: Entity, key: 'moveSpeedMult' | 'actionSpeedMult'): number {
  const rec = getWorldState(sim).enemies.get(enemy);
  if (!rec) return 1;
  let mult = 1;
  for (const id of ENEMY_AILMENT_IDS) if (rec.slots[id].active) mult *= ENEMY_AILMENT_DEFS[id][key];
  return limitSlow(enemy, clamp(mult, 0.1, 1));
}

/** Movement speed multiplier for an enemy from active ailments (e.g. cryo = 0.5). */
export const enemyMoveSpeedMult = (sim: Sim, enemy: Entity) => speedMult(sim, enemy, 'moveSpeedMult');

/** Action/attack speed multiplier for an enemy from active ailments (e.g. cryo = 0.5). */
export const enemyActionSpeedMult = (sim: Sim, enemy: Entity) => speedMult(sim, enemy, 'actionSpeedMult');

/** Incoming hit damage multiplier on an enemy from Shock stacks and Corrosive Melt vulnerability. */
export function enemyIncomingDamageMult(sim: Sim, enemy: Entity): number {
  const rec = getWorldState(sim).enemies.get(enemy);
  if (!rec) return 1;
  let bonus = rec.corrosiveMeltSteps > 0 ? rec.corrosiveMeltBonus : 0;
  for (const id of ENEMY_AILMENT_IDS) {
    const slot = rec.slots[id];
    if (!slot.active || slot.stacks <= 0) continue;
    const def = ENEMY_AILMENT_DEFS[id];
    if (def.incomingDamageMultPerStack <= 0) continue;
    const capBonus = Math.max(0, def.incomingDamageMultCap - 1);
    bonus += Math.min(capBonus, slot.stacks * def.incomingDamageMultPerStack);
  }
  return round4(1 + limitDamageBonus(enemy, bonus));
}
