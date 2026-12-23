import type { Entity } from 'koota';
import type { Sim } from '../../sim';
import { Enemy, Health, Position } from '../../traits';
import { emit } from '../internal';
import { VolatileSlagCloud } from './definitions';
import {
  ENEMY_AILMENT_IDS,
  type EnemyAilmentId,
  type EnemyAilmentRecord,
  type EnemyAilmentSimEvent,
  type EnemyAilmentSlot,
} from './types';

interface EnemyAilmentWorldState {
  enemies: Map<Entity, EnemyAilmentRecord>;
}

const worldEnemyAilments = new WeakMap<object, EnemyAilmentWorldState>();

export const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
export const r2 = (v: number): number => Math.round(v * 100) / 100;

function emptySlot(): EnemyAilmentSlot {
  return {
    buildup: 0,
    active: false,
    stacks: 0,
    remainingSteps: 0,
    tickTimer: 0,
    immunitySteps: 0,
    sinceBuildupSteps: 0,
  };
}

export function createEnemyAilmentRecord(): EnemyAilmentRecord {
  return {
    slots: {
      burn: emptySlot(),
      poison: emptySlot(),
      shock: emptySlot(),
      cryo: emptySlot(),
    },
    resists: {
      burn: 0,
      poison: 0,
      shock: 0,
      cryo: 0,
    },
    comboCooldowns: {
      overload: 0,
      volatile_slag: 0,
      thermal_shock: 0,
      corrosive_melt: 0,
      shatter: 0,
    },
    corrosiveMeltSteps: 0,
    corrosiveMeltBonus: 0,
  };
}

export function getWorldState(sim: Sim): EnemyAilmentWorldState {
  let state = worldEnemyAilments.get(sim.world);
  if (!state) {
    state = { enemies: new Map() };
    worldEnemyAilments.set(sim.world, state);
  }
  return state;
}

export function emitEnemyAilment(sim: Sim, ev: EnemyAilmentSimEvent): void {
  emit(sim, ev as unknown as Parameters<typeof emit>[1]);
}

export function isLivingEnemy(sim: Sim, enemy: Entity): boolean {
  if (!sim.world.has(enemy) || !enemy.has(Enemy) || !enemy.has(Health) || !enemy.has(Position)) {
    return false;
  }
  const h = enemy.get(Health);
  return h !== undefined && h.hp > 0;
}

/** Returns the enemy's ailment tracker record, initializing it on first access. */
export function getEnemyAilmentState(sim: Sim, enemy: Entity): EnemyAilmentRecord {
  const ws = getWorldState(sim);
  let rec = ws.enemies.get(enemy);
  if (!rec) {
    rec = createEnemyAilmentRecord();
    ws.enemies.set(enemy, rec);
  }
  return rec;
}

/** Sets per-element resistance percentages (e.g. 50 = 50% buildup reduction) on an enemy. */
export function setEnemyAilmentResists(
  sim: Sim,
  enemy: Entity,
  resists: Partial<Record<EnemyAilmentId, number>>,
): void {
  const rec = getEnemyAilmentState(sim, enemy);
  for (const id of ENEMY_AILMENT_IDS) {
    const val = resists[id];
    if (typeof val === 'number' && Number.isFinite(val)) {
      rec.resists[id] = val;
    }
  }
}

/** Clears all enemy ailment records and destroys active Volatile Slag cloud entities in the world. */
export function resetEnemyAilments(sim: Sim): void {
  getWorldState(sim).enemies.clear();
  for (const cloud of [...sim.world.query(VolatileSlagCloud)]) {
    if (sim.world.has(cloud)) cloud.destroy();
  }
}

export function clearSlot(slot: EnemyAilmentSlot): void {
  slot.buildup = 0;
  slot.active = false;
  slot.stacks = 0;
  slot.remainingSteps = 0;
  slot.tickTimer = 0;
  slot.sinceBuildupSteps = 0;
}
