import { createQuery, type Entity } from 'koota';
import type { Sim } from '../../world/sim';
import { Position } from '../../world/traits';
import { must, type SimInternal } from '../internal';
import { VolatileSlagCloud } from './cloud';
import { applyElementalDamage, enemiesInRadiusSorted } from './damage';
import { ENEMY_AILMENT_DEFS } from './definitions.data';
import { deleteEnemyAilment, emitEnemyAilment, getWorldState, isLivingEnemy } from './state';
import { COMBO_DETONATION_IDS, ENEMY_AILMENT_IDS } from './types';

const Q_SLAG_CLOUD_POS = createQuery(VolatileSlagCloud, Position);

function stepVolatileSlagClouds(sim: SimInternal): void {
  const queried = sim.world.query(Q_SLAG_CLOUD_POS);
  if (queried.length === 0) return;
  const clouds = queried.length === 1 ? queried : [...queried].sort((a, b) => (a as number) - (b as number));

  for (const cloudEntity of clouds) {
    if (!sim.world.has(cloudEntity)) continue;
    const cloud = must(cloudEntity.get(VolatileSlagCloud));
    cloud.remainingSteps--;
    cloud.tickTimer--;

    if (cloud.tickTimer <= 0) {
      cloud.tickTimer = cloud.tickIntervalSteps;
      const targets = enemiesInRadiusSorted(sim, cloud.x, cloud.z, cloud.radius);
      const affectedEntities: number[] = [];
      for (const target of targets) {
        if (applyElementalDamage(sim, target, cloud.damagePerTick) > 0) {
          affectedEntities.push(target as number);
        }
      }
      emitEnemyAilment(sim, {
        type: 'slagCloudTick',
        cloudEntity: cloudEntity as number,
        x: cloud.x,
        z: cloud.z,
        radius: cloud.radius,
        damage: cloud.damagePerTick,
        affectedEntities,
      });
    }

    if (cloud.remainingSteps <= 0) {
      emitEnemyAilment(sim, {
        type: 'slagCloudExpire',
        cloudEntity: cloudEntity as number,
        x: cloud.x,
        z: cloud.z,
      });
      cloudEntity.destroy();
    } else {
      cloudEntity.set(VolatileSlagCloud, cloud);
    }
  }
}

/**
 * Advances all enemy ailment buildups, decay timers, DoT ticks, combo cooldowns,
 * corrosive melt vulnerability timers, and Volatile Slag clouds by one fixed step (1/60 s).
 */
export function enemyAilmentStep(sim: Sim): void {
  const s = sim as SimInternal;
  const ws = getWorldState(sim);

  if (ws.enemies.size === 0) {
    stepVolatileSlagClouds(s);
    return;
  }

  if (ws.keysDirty) {
    ws.sortedKeys.length = 0;
    for (const key of ws.enemies.keys()) ws.sortedKeys.push(key);
    if (ws.sortedKeys.length > 1) ws.sortedKeys.sort((a, b) => (a as number) - (b as number));
    ws.keysDirty = false;
  }
  const keys = ws.sortedKeys;
  const keyCount = keys.length;
  for (let ki = 0; ki < keyCount; ki++) {
    const enemy = keys[ki] as Entity;
    const rec = ws.enemies.get(enemy);
    if (!rec) continue;
    if (!isLivingEnemy(sim, enemy)) {
      deleteEnemyAilment(ws, enemy);
      continue;
    }

    for (const comboId of COMBO_DETONATION_IDS) {
      if (rec.comboCooldowns[comboId] > 0) {
        rec.comboCooldowns[comboId]--;
      }
    }

    if (rec.corrosiveMeltSteps > 0) {
      rec.corrosiveMeltSteps--;
      if (rec.corrosiveMeltSteps === 0) rec.corrosiveMeltBonus = 0;
    }

    for (const id of ENEMY_AILMENT_IDS) {
      const def = ENEMY_AILMENT_DEFS[id];
      const slot = rec.slots[id];

      if (slot.immunitySteps > 0) {
        slot.immunitySteps--;
      }

      if (slot.buildup > 0) {
        slot.sinceBuildupSteps++;
        if (slot.sinceBuildupSteps > def.decayDelaySteps) {
          slot.buildup = Math.max(0, slot.buildup - def.decayPerStep);
          if (slot.buildup === 0) slot.sinceBuildupSteps = 0;
        }
      } else {
        slot.sinceBuildupSteps = 0;
      }

      if (!slot.active) continue;

      slot.remainingSteps = Math.max(0, slot.remainingSteps - 1);
      slot.tickTimer--;

      if (slot.tickTimer <= 0) {
        slot.tickTimer = def.tickIntervalSteps;
        const damage = def.dotPerStack * slot.stacks;
        if (damage > 0) {
          const dealt = applyElementalDamage(s, enemy, damage, id);
          if (dealt > 0) {
            emitEnemyAilment(sim, {
              type: 'enemyAilmentTick',
              entity: enemy as number,
              ailment: id,
              stacks: slot.stacks,
              damage: dealt,
            });
          }
          if (!isLivingEnemy(sim, enemy)) {
            deleteEnemyAilment(ws, enemy);
            break;
          }
        }
      }

      if (slot.remainingSteps <= 0) {
        slot.active = false;
        slot.stacks = 0;
        slot.remainingSteps = 0;
        slot.tickTimer = 0;
        slot.immunitySteps = def.immunitySteps;
        emitEnemyAilment(sim, {
          type: 'enemyAilmentExpire',
          entity: enemy as number,
          ailment: id,
        });
      }
    }
  }

  stepVolatileSlagClouds(s);
}
