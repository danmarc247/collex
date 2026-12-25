/** What a floor started ends with it. These stores belong to the world and would outlive the entities they name. */
import { resetEnemyAilments } from '../ailmentCombos';
import { getWorldBossStore } from '../bossChoreography/state';
import { getChassisCombatState, VANGUARD_MOMENTUM_DECAY_STEPS } from '../combat/combatModifiers';
import type { SimInternal } from '../internal';

/** Call it before the new floor registers its own bosses. The ailments of the hero go along. */
export function clearFloorStores(sim: SimInternal): void {
  const bosses = getWorldBossStore(sim.world);
  bosses.bosses.clear();
  bosses.pendingAddSpawns.length = 0;
  bosses.pendingAttackEffects.length = 0;

  resetEnemyAilments(sim);

  const chassis = getChassisCombatState(sim.world);
  chassis.momentumStacks = 0;
  chassis.lastMomentumTick = -VANGUARD_MOMENTUM_DECAY_STEPS - 1;
  chassis.capacitorStacks = 0;
  chassis.lockedTarget = null;
}
