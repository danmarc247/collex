/** Housekeeping before a mode is chosen: items from the bag, stall counter, start of a detour. */

import type { Actions } from '../world/actions';
import { cellAt } from '../world/nav';
import type { Sim } from '../world/sim';
import { Inventory } from '../world/traits';
import { BACKTRACK_DURATION_TICKS, STALL_DISTANCE_METERS, STIM_HP_RATIO } from './limits.data';
import type { AutoplayBotState } from './types';

/** Queues the stim when injured and the equip command of the prologue. */
export function queueBagCommands(sim: Sim, hp: { hp: number; max: number }, actions: Actions): void {
  // Use stim when injured.
  const inv = sim.world.get(Inventory);
  if (inv && !inv.stimCooldown && hp.hp < hp.max * STIM_HP_RATIO) {
    actions.commands.push({ type: 'useStim' });
  }

  // Prologue equip beat: if we already picked up the guaranteed sample item, equip it immediately.
  if (
    sim.prologue &&
    !sim.prologue.prologueCompleted &&
    sim.prologue.step === 'pickup_and_equip' &&
    sim.prologue.sampleItemPickedUp &&
    !sim.prologue.sampleItemEquipped &&
    inv &&
    inv.items.length > 0
  ) {
    const newest = inv.items[inv.items.length - 1];
    if (newest) {
      actions.commands.push({ type: 'equip', itemId: newest.id });
    }
  }
}

/** Counts the steps in which the player has hardly moved. */
export function trackStall(botState: AutoplayBotState, px: number, pz: number): void {
  if (!botState.lastPos) {
    botState.lastPos = { x: px, z: pz };
    botState.stallTicks = 0;
  } else {
    const moved = Math.hypot(px - botState.lastPos.x, pz - botState.lastPos.z);
    if (moved >= STALL_DISTANCE_METERS) {
      botState.lastPos.x = px;
      botState.lastPos.z = pz;
      botState.stallTicks = 0;
    } else {
      botState.stallTicks++;
    }
  }
}

/** Starts a detour after a stall and avoids the cell that blocked the way. */
export function startBacktrack(
  sim: Sim,
  botState: AutoplayBotState,
  px: number,
  pz: number,
  playerCell: number,
): void {
  botState.mode = 'BACKTRACK';
  botState.backtrackTicks = BACKTRACK_DURATION_TICKS;
  botState.stallTicks = 0;
  botState.lastPos = { x: px, z: pz };
  const blockedCell = botState.cachedPath[0] ?? botState.target?.cell ?? -1;
  const exitCell = cellAt(sim.nav, sim.level.exit.x, sim.level.exit.z);
  if (blockedCell >= 0 && blockedCell !== playerCell && blockedCell !== exitCell) {
    botState.blacklistedCells.add(blockedCell);
  }
  botState.cachedPath = [];
  botState.cachedGoalCell = -1;
  botState.repathCooldown = 0;
}
