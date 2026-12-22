/** Burn auras of living enemies: one radius for the damage rule and for the marker. Spec: combat-fairness. */
import type { World } from 'koota';
import { ACT2_AFFIX_DEFS } from '../enemies/act2FoundryRoster';
import { Enemy, Position } from '../traits';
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
  for (const e of world.query(Enemy, Position)) {
    const E = e.get(Enemy);
    const live = getEnemyLiveState(world, e);
    const pos = e.get(Position);
    if (!E?.awake || E.state === 'dead' || !live || !pos) continue;
    let radius = live.archetypeId === 'foundry_smelter' ? SMELTER_AURA_RADIUS : 0;
    for (const id of AURA_AFFIXES)
      if (live.act2Affixes?.includes(id))
        radius = Math.max(radius, ACT2_AFFIX_DEFS[id].ailment?.proximityRange ?? 0);
    if (radius > 0) out.push({ entity: e as number, x: pos.x, z: pos.z, radius });
  }
  return out;
}
