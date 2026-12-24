import type { Entity } from 'koota';
import { AILMENT_BIT } from '../../../shared/ailments';
import { round4 } from '../../math/rounding';
import type { Sim } from '../../world/sim';
import { must } from '../internal';
import { VolatileSlagCloud } from './cloud';
import { ENEMY_AILMENT_DEFS } from './definitions.data';
import { enemyActionSpeedMult, enemyIncomingDamageMult, enemyMoveSpeedMult } from './modifiers';
import { createEnemyAilmentRecord, getWorldState } from './state';
import { ENEMY_AILMENT_IDS, type EnemyAilmentsSnapshot, type VolatileSlagCloudSnapshot } from './types';

/** The active ailments of an enemy as the sum of their flags. Creates no record. */
export function readEnemyAilmentBits(sim: Sim, enemy: Entity): number {
  const slots = getWorldState(sim).enemies.get(enemy)?.slots;
  let bits = 0;
  if (slots) for (const id of ENEMY_AILMENT_IDS) if (slots[id].active) bits |= AILMENT_BIT[id];
  return bits;
}

/** Returns snapshots of all active Volatile Slag clouds in the simulation world. */
export function getVolatileSlagClouds(sim: Sim): VolatileSlagCloudSnapshot[] {
  const out: VolatileSlagCloudSnapshot[] = [];
  for (const cloudEntity of sim.world.query(VolatileSlagCloud)) {
    const c = must(cloudEntity.get(VolatileSlagCloud));
    out.push({
      entity: cloudEntity as number,
      x: c.x,
      z: c.z,
      radius: c.radius,
      remainingSteps: c.remainingSteps,
      tickTimer: c.tickTimer,
      damagePerTick: c.damagePerTick,
      sourceEntity: c.sourceEntity,
    });
  }
  out.sort((a, b) => a.entity - b.entity);
  return out;
}

/** Plain-JSON snapshot of an enemy's ailment gauges, combo cooldowns, and active multipliers. */
export function summarizeEnemyAilments(sim: Sim, enemy: Entity): EnemyAilmentsSnapshot {
  const rec = getWorldState(sim).enemies.get(enemy) ?? createEnemyAilmentRecord();
  return {
    ailments: {
      burn: {
        active: rec.slots.burn.active,
        buildup: round4(rec.slots.burn.buildup),
        threshold: ENEMY_AILMENT_DEFS.burn.threshold,
        stacks: rec.slots.burn.stacks,
        remainingSteps: rec.slots.burn.remainingSteps,
        immunitySteps: rec.slots.burn.immunitySteps,
      },
      poison: {
        active: rec.slots.poison.active,
        buildup: round4(rec.slots.poison.buildup),
        threshold: ENEMY_AILMENT_DEFS.poison.threshold,
        stacks: rec.slots.poison.stacks,
        remainingSteps: rec.slots.poison.remainingSteps,
        immunitySteps: rec.slots.poison.immunitySteps,
      },
      shock: {
        active: rec.slots.shock.active,
        buildup: round4(rec.slots.shock.buildup),
        threshold: ENEMY_AILMENT_DEFS.shock.threshold,
        stacks: rec.slots.shock.stacks,
        remainingSteps: rec.slots.shock.remainingSteps,
        immunitySteps: rec.slots.shock.immunitySteps,
      },
      cryo: {
        active: rec.slots.cryo.active,
        buildup: round4(rec.slots.cryo.buildup),
        threshold: ENEMY_AILMENT_DEFS.cryo.threshold,
        stacks: rec.slots.cryo.stacks,
        remainingSteps: rec.slots.cryo.remainingSteps,
        immunitySteps: rec.slots.cryo.immunitySteps,
      },
    },
    comboCooldowns: { ...rec.comboCooldowns },
    moveSpeedMult: enemyMoveSpeedMult(sim, enemy),
    actionSpeedMult: enemyActionSpeedMult(sim, enemy),
    incomingDamageMult: enemyIncomingDamageMult(sim, enemy),
    corrosiveMeltSteps: rec.corrosiveMeltSteps,
  };
}
