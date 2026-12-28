/** Burn auras of living enemies: one radius for the damage rule and for the marker. Spec: combat-fairness. */
import { getStore, type World } from 'koota';
import { entityIndex } from '../core';
import { ACT2_AFFIX_DEFS } from '../enemies';
import { Q_ENEMY_POS } from '../world/queries';
import { Enemy, Position } from '../world/traits';
import { getEnemyLiveState } from './combat';

/** Heat around a Foundry Smelter. */
export const SMELTER_AURA_RADIUS = 4;

export interface EnemyAura {
  readonly entity: number;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

const AURA_AFFIXES = ['volatile', 'thermal_crucible'] as const;

/** The widest burn aura of every awake enemy that has one. */
export function readEnemyAuras(world: World): EnemyAura[] {
  const out: EnemyAura[] = [];
  const enemies = world.query(Q_ENEMY_POS);
  if (enemies.length === 0) return out;
  const enemy = getStore(world, Enemy);
  const position = getStore(world, Position);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e) continue;
    const row = entityIndex(e as number);
    if (!enemy.awake[row] || enemy.state[row] === 'dead') continue;
    const live = getEnemyLiveState(world, e);
    if (!live) continue;
    let radius = live.archetypeId === 'foundry_smelter' ? SMELTER_AURA_RADIUS : 0;
    for (const id of AURA_AFFIXES)
      if (live.act2Affixes?.includes(id))
        radius = Math.max(radius, ACT2_AFFIX_DEFS[id].ailment?.proximityRange ?? 0);
    if (radius > 0) {
      out.push({
        entity: e as number,
        x: position.x[row] as number,
        z: position.z[row] as number,
        radius,
      });
    }
  }
  return out;
}
