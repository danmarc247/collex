/** Reads the simulation for one step of the bot. */

import { INVENTORY_CAPACITY } from '../items';
import { DODGE, WEAPONS } from '../tuning';
import type { Actions } from '../world/actions';
import { cellAt, isLineClear } from '../world/nav';
import type { Sim } from '../world/sim';
import { Health, Inventory, Player, Position, Run } from '../world/traits';
import { markVisitedNeighborhood } from './cells';
import { buildHazardCellSet, collectActiveFloorHazards } from './hazards';
import { COMBAT_ENGAGE_RADIUS, PATIENCE_TICKS, STALL_TICK_LIMIT } from './limits.data';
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

  // Gear that does not fit stays on the floor, else the bot asks for the same item on every step.
  const bagHasRoom = (sim.world.get(Inventory)?.items.length ?? 0) < INVENTORY_CAPACITY;
  if (botState.campaign && sim.prologue?.prologueCompleted !== false) botState.appraisals ??= new Map();
  const nearestItemDrop = bagHasRoom
    ? findNearestItemDrop(sim, px, pz, botState.dropApproaches, botState.appraisals)
    : null;
  const weapon = WEAPONS[player.weaponClass ?? 'baton'];
  const isRanged = weapon.projectile !== null;
  // Pellet spread makes maximum range unreliable for the shotgun.
  const pressing = botState.ticksWithoutHit > PATIENCE_TICKS;
  const isSpread = weapon.projectile !== null && weapon.projectile.count > 1;
  const shotRange = isSpread ? weapon.range[0] * (pressing ? 0.9 : 0.5) : 9.5;
  const attackRange = isRanged ? shotRange : weapon.range[0] + 0.35;
  const pursuit = botState.target?.pursuit;
  // At a fork two targets can trade places within a step. Keep one route for a full
  // stall window before blacklisting a waypoint that may be perfectly traversable.
  if (botState.stallTicks >= STALL_TICK_LIMIT && pursuit && !pursuit.committed && pursuit.reversals >= 3) {
    pursuit.committed = true;
    botState.stallTicks = 0;
  }
  const nearestEnemy = selectEnemy(sim, px, pz, pursuit?.committed ? pursuit.id : undefined, attackRange);
  const canAttackNow =
    nearestEnemy !== null &&
    nearestEnemy.dist <= attackRange &&
    isLineClear(sim.nav, px, pz, nearestEnemy.x, nearestEnemy.z);

  // Swinging at a boss that cannot be hurt for a while is no reason to walk through its marks.
  if (!nearestEnemy?.awake || nearestEnemy.dist > COMBAT_ENGAGE_RADIUS) botState.ticksWithoutHit = 0;
  else if (!canAttackNow) botState.ticksWithoutHit++;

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
    pressing,
    canAttackNow,
    canDodge,
    canTravel: canDodge && player.energy >= DODGE.cost * 2,
    floorHazards,
    hazardCells,
  };
}
