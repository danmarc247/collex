import { type Entity, getStore } from 'koota';
import type { Sim } from '../../world/sim';
import { Enemy, Health, Position } from '../../world/traits';
import { emit } from '../internal';
import { VolatileSlagCloud } from './cloud';
import type { EnemyAilmentRecord, EnemyAilmentSimEvent, EnemyAilmentSlot } from './types';

export interface EnemyAilmentWorldState {
  enemies: Map<Entity, EnemyAilmentRecord>;
  sortedKeys: Entity[];
  keysDirty: boolean;
}

const worldEnemyAilments = new WeakMap<object, EnemyAilmentWorldState>();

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
    state = { enemies: new Map(), sortedKeys: [], keysDirty: false };
    worldEnemyAilments.set(sim.world, state);
  }
  return state;
}

export function deleteEnemyAilment(ws: EnemyAilmentWorldState, enemy: Entity): void {
  if (ws.enemies.delete(enemy)) ws.keysDirty = true;
}

export function emitEnemyAilment(sim: Sim, ev: EnemyAilmentSimEvent): void {
  emit(sim, ev);
}

export function isLivingEnemy(sim: Sim, enemy: Entity): boolean {
  if (!sim.world.has(enemy) || !enemy.has(Enemy) || !enemy.has(Health) || !enemy.has(Position)) {
    return false;
  }
  return (getStore(sim.world, Health).hp[(enemy as number) & 0xfffff] as number) > 0;
}

/** Returns the enemy's ailment tracker record, initializing it on first access. */
export function getEnemyAilmentState(sim: Sim, enemy: Entity): EnemyAilmentRecord {
  const ws = getWorldState(sim);
  let rec = ws.enemies.get(enemy);
  if (!rec) {
    rec = createEnemyAilmentRecord();
    ws.enemies.set(enemy, rec);
    ws.keysDirty = true;
  }
  return rec;
}

/** Clears all enemy ailment records and destroys active Volatile Slag cloud entities in the world. */
export function resetEnemyAilments(sim: Sim): void {
  const ws = getWorldState(sim);
  ws.enemies.clear();
  ws.sortedKeys.length = 0;
  ws.keysDirty = false;
  for (const cloud of sim.world.query(VolatileSlagCloud)) {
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
