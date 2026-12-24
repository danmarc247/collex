/** One step of the bot: look around, then the first mode that applies decides. */

import { type Actions, noActions } from '../world/actions';
import type { Sim } from '../world/sim';
import { lookAround } from './lookAround';
import { backtrack } from './modes/backtrack';
import { fightNearbyEnemy, seekDistantEnemy } from './modes/combat';
import { evadeBossTelegraph, leaveFloorHazard } from './modes/evade';
import { explore } from './modes/explore';
import { extract } from './modes/extract';
import { collectDrop } from './modes/loot';
import { observeEvents } from './state';
import type { AutoplayBotState } from './types';

/**
 * Computes one deterministic `Actions` frame from the current `Sim` state and mutates `botState`.
 */
export function stepAutoplayBot(sim: Sim, botState: AutoplayBotState): Actions {
  const actions = noActions();
  observeEvents(sim, botState);

  const view = lookAround(sim, botState, actions);
  if (!view) return actions;

  const decided =
    evadeBossTelegraph(view) ||
    leaveFloorHazard(view) ||
    backtrack(view) ||
    fightNearbyEnemy(view) ||
    collectDrop(view) ||
    extract(view) ||
    seekDistantEnemy(view);
  if (!decided) explore(view);
  return actions;
}
