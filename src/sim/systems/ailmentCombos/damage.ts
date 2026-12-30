import { type Entity, getStore } from 'koota';
import type { EnemyAilmentId } from '../../../shared/ailments';
import { round2 } from '../../math/rounding';
import { Q_ENEMY_POS_HEALTH } from '../../world/queries';
import type { Sim } from '../../world/sim';
import { Corpse, Enemy, Health, Position } from '../../world/traits';
import { isBossInvulnerable } from '../bossChoreography';
import { isEnemyImmune } from '../combatHooks';
import { opensCore } from '../finaleHold';
import { emit, must, type SimInternal } from '../internal';
import { damageShareAgainst } from '../levelGap';
import { deleteEnemyAilment, getWorldState, isLivingEnemy } from './state';

export interface AilmentCombatHooks {
  wakePack: (sim: SimInternal, pack: number) => void;
  killEnemy: (sim: SimInternal, enemy: Entity, crit: boolean) => void;
  checkBossPhase: (sim: SimInternal, enemy: Entity) => void;
}

let combatHooks: AilmentCombatHooks | null = null;

/** Registers combat lifecycle hooks (`wakePack`, `killEnemy`, `checkBossPhase`) without introducing a circular module import. */
export function registerAilmentCombatHooks(hooks: AilmentCombatHooks): void {
  combatHooks = hooks;
}

/**
 * Applies deterministic elemental/combo damage directly to a living enemy, emitting `hit`,
 * waking its pack if asleep, and transitioning to a corpse if fatal. A boss can change its phase.
 */
export function applyElementalDamage(
  sim: SimInternal,
  enemy: Entity,
  rawAmount: number,
  element?: EnemyAilmentId,
): number {
  if (!isLivingEnemy(sim, enemy)) return 0;
  const E = must(enemy.get(Enemy));
  if (E.kind === 'understudy' && isBossInvulnerable(sim.world, enemy)) return 0;
  if (isEnemyImmune(sim, enemy)) return 0;
  const dmg = round2(Math.max(0, rawAmount) * damageShareAgainst(sim, enemy));
  if (dmg <= 0) return 0;

  const h = must(enemy.get(Health));
  const pos = must(enemy.get(Position));

  h.hp -= dmg;
  if (h.hp <= 0 && opensCore(sim.world, enemy)) h.hp = 1;
  enemy.set(Health, h);
  const killed = h.hp <= 0;

  emit(sim, {
    type: 'hit',
    target: enemy as number,
    x: pos.x,
    z: pos.z,
    amount: dmg,
    crit: false,
    player: false,
    killed,
    element,
  });

  if (!E.awake) {
    if (combatHooks) {
      combatHooks.wakePack(sim, E.pack);
    } else {
      E.awake = true;
      E.state = 'chase';
      enemy.set(Enemy, E);
    }
  }
  if (killed) {
    if (combatHooks) {
      combatHooks.killEnemy(sim, enemy, false);
    } else {
      emit(sim, { type: 'death', entity: enemy as number, kind: E.kind, x: pos.x, z: pos.z, elite: E.elite });
      enemy.remove(Enemy, Health);
      enemy.add(Corpse({ kind: E.kind, steps: 180 }));
    }
    deleteEnemyAilment(getWorldState(sim), enemy);
  } else combatHooks?.checkBossPhase(sim, enemy);
  return dmg;
}

export function enemiesInRadiusSorted(sim: Sim, x: number, z: number, radius: number): Entity[] {
  const list = sim.world.query(Q_ENEMY_POS_HEALTH);
  const hits: Entity[] = [];
  if (list.length === 0) return hits;
  const r2Dist = radius * radius;
  const posStore = getStore(sim.world, Position);
  const healthStore = getStore(sim.world, Health);
  for (let i = 0; i < list.length; i++) {
    const candidate = list[i] as Entity;
    const row = (candidate as number) & 0xfffff;
    if ((healthStore.hp[row] as number) <= 0) continue;
    const dx = (posStore.x[row] as number) - x;
    if (Math.abs(dx) > radius) continue;
    const dz = (posStore.z[row] as number) - z;
    if (Math.abs(dz) > radius) continue;
    if (dx * dx + dz * dz <= r2Dist) {
      hits.push(candidate);
    }
  }
  if (hits.length > 1) hits.sort((a, b) => (a as number) - (b as number));
  return hits;
}
