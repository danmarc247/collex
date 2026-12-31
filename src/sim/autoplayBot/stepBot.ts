/** One step of the bot: look around, then the first mode that applies decides. */

import { type Actions, noActions } from '../world/actions';
import type { Sim } from '../world/sim';
import { Clock, Inventory } from '../world/traits';
import { improves, isGear } from './gear';
import { lookAround } from './lookAround';
import { backtrack } from './modes/backtrack';
import { fightNearbyEnemy, seekDistantEnemy } from './modes/combat';
import { evadeBossTelegraph, leaveFloorHazard } from './modes/evade';
import { explore } from './modes/explore';
import { extract } from './modes/extract';
import { collectDrop } from './modes/loot';
import { findIncomingProjectileThreat } from './search';
import { observeEvents } from './state';
import { Tactics } from './tactics';
import type { AutoplayBotState } from './types';

const tacticsByBot = new WeakMap<AutoplayBotState, Tactics>();
/**
 * Computes one deterministic `Actions` frame from the current `Sim` state and mutates `botState`.
 */
export function stepAutoplayBot(sim: Sim, botState: AutoplayBotState): Actions {
  const actions = noActions();
  observeEvents(sim, botState);

  const previousLevel = botState.lastLevelKey;
  const view = lookAround(sim, botState, actions);
  if (!view) return actions;

  // A pickup changes the bag length. An equip may swap two items without changing
  // it, so check again after a swap, then sleep until a pickup, level or periodic refresh.
  if (!sim.prologue || sim.prologue.prologueCompleted) {
    const inv = sim.world.get(Inventory),
      last = botState.bagCheck;
    const tick = sim.world.get(Clock)?.tick ?? 0,
      level = view.run.level;
    if (inv && (!last || inv.items.length !== last.size || last.level !== level || tick - last.tick >= 120)) {
      const wanted = inv.equipped.weapon?.weaponClass ?? 'baton';
      const next = inv.items.find(
        (item) => isGear(item) && (!inv.equipped[item.kind] || improves(inv.equipped, item, level, wanted)),
      );
      if (next) actions.commands.push({ type: 'equip', itemId: next.id });
      botState.bagCheck = next ? undefined : { size: inv.items.length, level, tick };
      if (next) botState.appraisals?.clear();
    }
  }
  if (botState.campaign && sim.prologue?.prologueCompleted !== false) {
    let tactics = tacticsByBot.get(botState);
    if (!tactics || previousLevel !== botState.lastLevelKey) {
      tactics = new Tactics(sim, botState);
      tacticsByBot.set(botState, tactics);
    }
    tactics.marks.observe(sim);
    if (!view.pressing && tactics.leaveMark(view)) return actions;
    const canDodge = view.canDodge;
    view.canDodge = canDodge && findIncomingProjectileThreat(sim, view.px, view.pz) !== null;
    const decided =
      leaveFloorHazard({ ...view, canDodge }) ||
      backtrack(view) ||
      (botState.mode === 'LOOT' && !view.nearestEnemy?.awake && collectDrop(view)) ||
      fightNearbyEnemy(view) ||
      collectDrop(view) ||
      tactics.alignMonoliths(view) ||
      extract(view) ||
      seekDistantEnemy(view);
    if (!decided) explore(view);
    actions.skill1 = actions.attack;
    actions.skill2 = actions.attack;
    actions.skill3 = actions.attack;
    actions.skill4 = actions.attack;
    if (tactics.marks.strikesIn(sim, view.px, view.pz) !== null) tactics.rollThrough(view);
    else if (!view.pressing) {
      tactics.stayOut(view);
      if (view.canTravel) tactics.travel(view);
    }
    return actions;
  }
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
