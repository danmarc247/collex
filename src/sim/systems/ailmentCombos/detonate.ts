import type { Entity } from 'koota';
import { round2 } from '../../math/rounding';
import { Health, Position } from '../../world/traits';
import { limitHealthCombo } from '../bossAilmentLimits';
import { must, type SimInternal } from '../internal';
import { noteDetonation } from '../relics/tradeoffs/detonationNote';
import { VolatileSlagCloud } from './cloud';
import { applyElementalDamage, enemiesInRadiusSorted } from './damage';
import { COMBO_DETONATION_DEFS } from './definitions.data';
import { clearSlot, emitEnemyAilment, getEnemyAilmentState } from './state';
import {
  COMBO_DETONATION_IDS,
  type ComboDetonationDef,
  type ComboDetonationResult,
  type ComboTriggerKind,
  type EnemyAilmentId,
  type EnemyAilmentRecord,
} from './types';

function spawnVolatileSlagCloud(
  sim: SimInternal,
  sourceEnemy: Entity,
  x: number,
  z: number,
  def: ComboDetonationDef,
): Entity {
  const cloud = sim.world.spawn(
    VolatileSlagCloud({
      x,
      z,
      radius: def.aoeRadius,
      remainingSteps: def.cloudDurationSteps,
      tickTimer: def.cloudTickIntervalSteps,
      tickIntervalSteps: def.cloudTickIntervalSteps,
      damagePerTick: def.cloudDamagePerTick,
      sourceEntity: sourceEnemy as number,
    }),
    Position({ x, z }),
  );

  emitEnemyAilment(sim, {
    type: 'slagCloudSpawn',
    cloudEntity: cloud as number,
    sourceEntity: sourceEnemy as number,
    x,
    z,
    radius: def.aoeRadius,
    durationSteps: def.cloudDurationSteps,
    damagePerTick: def.cloudDamagePerTick,
  });
  return cloud;
}

export function findMatchingCombo(
  rec: EnemyAilmentRecord,
  trigger: ComboTriggerKind,
): ComboDetonationDef | null {
  for (const comboId of COMBO_DETONATION_IDS) {
    const def = COMBO_DETONATION_DEFS[comboId];
    if (rec.comboCooldowns[comboId] > 0) continue;

    const [a, b] = def.pair;
    if (trigger === 'impact') {
      if (b === 'impact' && rec.slots[a].active) return def;
      continue;
    }

    if (a === trigger && b !== 'impact' && rec.slots[b].active) return def;
    if (b === trigger && rec.slots[a].active) return def;
  }
  return null;
}

export function executeComboDetonation(
  sim: SimInternal,
  enemy: Entity,
  rec: EnemyAilmentRecord,
  def: ComboDetonationDef,
  trigger: ComboTriggerKind,
  hitDamage?: number,
): ComboDetonationResult {
  const pos = must(enemy.get(Position));
  const hostHp = must(enemy.get(Health)).hp;
  const hostId = enemy as number;
  const cx = pos.x;
  const cz = pos.z;

  const consumed: EnemyAilmentId[] = [];
  const [first, second] = def.pair;
  if (rec.slots[first].active) {
    clearSlot(rec.slots[first]);
    consumed.push(first);
  }
  if (second !== 'impact' && rec.slots[second].active) {
    clearSlot(rec.slots[second]);
    consumed.push(second);
  }

  rec.comboCooldowns[def.id] = def.cooldownSteps;

  const fullDamage = round2(def.baseDamage + hostHp * def.healthScalePct);
  const primaryDamage = round2(limitHealthCombo(enemy, fullDamage, def, 1, hitDamage));
  const targets = enemiesInRadiusSorted(sim, cx, cz, def.aoeRadius);
  const affectedEntities: number[] = [];

  if (def.id === 'corrosive_melt') {
    for (const target of targets) {
      const targetRec = getEnemyAilmentState(sim, target);
      targetRec.corrosiveMeltSteps = def.vulnerabilityDurationSteps;
      targetRec.corrosiveMeltBonus = def.vulnerabilityBonus;
    }
  }

  let cloudEntityId: number | undefined;
  if (def.id === 'volatile_slag') {
    const cloud = spawnVolatileSlagCloud(sim, enemy, cx, cz, def);
    cloudEntityId = cloud as number;
  }

  if (primaryDamage > 0 && applyElementalDamage(sim, enemy, primaryDamage) > 0) {
    affectedEntities.push(hostId);
  }

  if (def.secondaryShare > 0) {
    const splashDamage = round2(fullDamage * def.secondaryShare);
    if (splashDamage > 0) {
      for (const target of targets) {
        if (target === enemy) continue;
        if (
          applyElementalDamage(
            sim,
            target,
            limitHealthCombo(target, splashDamage, def, def.secondaryShare, hitDamage),
          ) > 0
        ) {
          affectedEntities.push(target as number);
        }
      }
    }
  }

  affectedEntities.sort((a, b) => a - b);

  const result: ComboDetonationResult = {
    combo: def.id,
    label: def.label,
    entity: hostId,
    trigger,
    consumed,
    x: cx,
    z: cz,
    radius: def.aoeRadius,
    damage: primaryDamage,
    affectedEntities,
    cooldownSteps: def.cooldownSteps,
    ...(cloudEntityId !== undefined ? { cloudEntity: cloudEntityId } : {}),
  };

  emitEnemyAilment(sim, { type: 'ailmentCombo', ...result });
  noteDetonation(sim, enemy, result, fullDamage, hitDamage);
  return result;
}
