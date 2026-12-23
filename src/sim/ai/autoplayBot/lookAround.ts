/** Reads the simulation for one step of the bot. */

import type { Actions } from '../../actions';
import { INVENTORY_CAPACITY } from '../../items';
import { cellAt, isLineClear } from '../../nav';
import type { Sim } from '../../sim';
import { Health, Inventory, Player, Position, Run } from '../../traits';
import { DODGE, WEAPONS } from '../../tuning';
import { markVisitedNeighborhood } from './cells';
import { buildHazardCellSet, collectActiveFloorHazards } from './hazards';
import { STALL_TICK_LIMIT } from './limits.data';
import { findNearestItemDrop, selectEnemy } from './search';
import { levelKey, resetNavigationForLevel } from './state';
import type { AutoplayBotState } from './types';
import { queueBagCommands, startBacktrack, trackStall } from './upkeep';
import type { BotView } from './view';

/** Collects what the modes need. Null when there is no living player to steer. */
export function lookAround(sim: Sim, botState: AutoplayBotState, actions: Actions): BotView | null {
  const key = levelKey(sim);
  if (key !== botState.lastLevelKey) {
    resetNavigationForLevel(botState, key);
  }

  const run = sim.world.get(Run);
  const pe = sim.world.queryFirst(Player, Position, Health);
  if (!run || !pe || run.flow === 'dead') {
    return null;
  }

  const pos = pe.get(Position);
  const hp = pe.get(Health);
  const player = pe.get(Player);
  if (!pos || !hp || !player || hp.hp <= 0 || player.state === 'dead') {
    return null;
  }

  const px = pos.x;
  const pz = pos.z;
  const playerCell = cellAt(sim.nav, px, pz);
  markVisitedNeighborhood(sim.nav, playerCell, botState.visitedCells);

  queueBagCommands(sim, hp, actions);
  trackStall(botState, px, pz);

  // Let ordinary detours change the target. Commit only after two round trips
  // (A → B → A → B → A) without an intervening fight, pickup or recovery.
  const pursuit = botState.target?.pursuit;
  const nearestEnemy = selectEnemy(sim, px, pz, pursuit && pursuit.reversals >= 3 ? pursuit.id : undefined);
  // Gear that does not fit stays on the floor, else the bot asks for the same item on every step.
  const bagHasRoom = (sim.world.get(Inventory)?.items.length ?? 0) < INVENTORY_CAPACITY;
  const nearestItemDrop = bagHasRoom ? findNearestItemDrop(sim, px, pz) : null;
  const weapon = WEAPONS[player.weaponClass ?? 'baton'];
  const isRanged = weapon.projectile !== null;
  // Pellet spread makes maximum range unreliable for the shotgun.
  const shotRange = weapon.projectile && weapon.projectile.count > 1 ? weapon.range[0] / 2 : 9.5;
  const attackRange = isRanged ? shotRange : weapon.range[0] + 0.35;
  const canAttackNow =
    nearestEnemy !== null &&
    nearestEnemy.dist <= attackRange &&
    (!isRanged || isLineClear(sim.nav, px, pz, nearestEnemy.x, nearestEnemy.z));

  // Don't count standing still to swing at an enemy in range as a navigation stall.
  if (canAttackNow && botState.mode === 'COMBAT') {
    botState.stallTicks = 0;
  }

  // Trigger stall recovery -> BACKTRACK.
  if (botState.stallTicks >= STALL_TICK_LIMIT) {
    startBacktrack(sim, botState, px, pz, playerCell);
  }

  const canDodge = player.dodgeCooldown === 0 && player.energy >= DODGE.cost && player.state !== 'dodge';
  const floorHazards = collectActiveFloorHazards(sim);
  const hazardCells = buildHazardCellSet(sim.nav, floorHazards);

  return {
    sim,
    botState,
    actions,
    run,
    px,
    pz,
    playerCell,
    nearestEnemy,
    nearestItemDrop,
    isRanged,
    attackRange,
    canAttackNow,
    canDodge,
    floorHazards,
    hazardCells,
  };
}
