import type { Entity } from 'koota';
import { round4 } from '../../math/rounding';
import type { Sim } from '../../world/sim';
import { Enemy } from '../../world/traits';
import type { ApplyEnemyAilmentOptions } from '../ailmentOptions';
import { isBossInvulnerable } from '../bossChoreography';
import { isEnemyImmune } from '../combatHooks';
import { must, type SimInternal } from '../internal';
import { ENEMY_AILMENT_DEFS, SHATTER_IMPACT_THRESHOLD } from './definitions.data';
import { executeComboDetonation, findMatchingCombo } from './detonate';
import { emitEnemyAilment, getEnemyAilmentState, isLivingEnemy } from './state';
import type { ApplyEnemyAilmentResult, ComboDetonationResult, EnemyAilmentId } from './types';

/**
 * Applies raw elemental buildup to an enemy entity.
 * Activates the ailment at threshold (100) and triggers any matching elemental combo detonation
 * when an interacting ailment is already active and off cooldown.
 */
export function applyEnemyAilmentBuildup(
  sim: Sim,
  enemy: Entity,
  ailment: EnemyAilmentId,
  rawAmount: number,
  source?: string,
  opts?: ApplyEnemyAilmentOptions,
): ApplyEnemyAilmentResult {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || !isLivingEnemy(sim, enemy)) {
    return { applied: false, activated: false, buildup: 0, stacks: 0, combo: null };
  }

  const s = sim as SimInternal;
  const E = must(enemy.get(Enemy));
  const def = ENEMY_AILMENT_DEFS[ailment];
  const rec = getEnemyAilmentState(sim, enemy);
  const slot = rec.slots[ailment];

  if (
    slot.immunitySteps > 0 ||
    (E.kind === 'understudy' && isBossInvulnerable(s.world, enemy)) ||
    isEnemyImmune(s, enemy)
  ) {
    return {
      applied: false,
      activated: false,
      buildup: round4(slot.buildup),
      stacks: slot.stacks,
      combo: null,
    };
  }

  slot.buildup += rawAmount;
  slot.sinceBuildupSteps = 0;

  emitEnemyAilment(sim, {
    type: 'enemyAilmentBuildup',
    entity: enemy as number,
    ailment,
    buildup: round4(slot.buildup),
    threshold: def.threshold,
    ...(source !== undefined ? { source } : {}),
  });

  if (slot.buildup < def.threshold) {
    return {
      applied: true,
      activated: false,
      buildup: round4(slot.buildup),
      stacks: slot.stacks,
      combo: null,
    };
  }

  const wasActive = slot.active;
  slot.active = true;
  slot.stacks = Math.min(def.maxStacks, slot.stacks + 1);
  slot.remainingSteps = def.durationSteps;
  if (!wasActive) slot.tickTimer = def.tickIntervalSteps;
  slot.buildup = 0;

  emitEnemyAilment(sim, {
    type: 'enemyAilmentApply',
    entity: enemy as number,
    ailment,
    stacks: slot.stacks,
    durationSteps: slot.remainingSteps,
  });

  const allowCombo = opts?.allowCombo !== false;
  const comboDef = allowCombo ? findMatchingCombo(rec, ailment) : null;
  const combo = comboDef ? executeComboDetonation(s, enemy, rec, comboDef, ailment, opts?.hitDamage) : null;

  return {
    applied: true,
    activated: true,
    buildup: 0,
    stacks: combo ? 0 : slot.stacks,
    combo,
  };
}

/**
 * Evaluates a heavy physical/impact hit against an enemy. If the enemy has active `cryo`
 * and `shatter` is off cooldown, triggers a Shatter burst scaled to enemy health.
 */
export function applyEnemyImpact(
  sim: Sim,
  enemy: Entity,
  impactPower: number,
  minImpactThreshold = SHATTER_IMPACT_THRESHOLD,
  opts?: ApplyEnemyAilmentOptions,
): ComboDetonationResult | null {
  if (opts?.allowCombo === false) return null;
  if (!Number.isFinite(impactPower) || impactPower < minImpactThreshold || !isLivingEnemy(sim, enemy)) {
    return null;
  }
  const s = sim as SimInternal;
  const E = must(enemy.get(Enemy));
  if ((E.kind === 'understudy' && isBossInvulnerable(s.world, enemy)) || isEnemyImmune(s, enemy)) {
    return null;
  }
  const rec = getEnemyAilmentState(sim, enemy);
  const comboDef = findMatchingCombo(rec, 'impact');
  if (!comboDef) return null;
  return executeComboDetonation(s, enemy, rec, comboDef, 'impact', opts?.hitDamage);
}
