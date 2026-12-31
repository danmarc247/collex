/** EXTRACT: leaves the zone through the open exit. */

import { cellAt } from '../../world/nav';
import { steerAlongPath } from '../steering';
import type { BotView } from '../view';

/** Walks to the exit and uses it. True when the exit is open and this is not the hub. */
export function extract(view: BotView): boolean {
  const { sim, botState, actions, run, px, pz, floorHazards, hazardCells } = view;
  if (run.scene !== 'hub' && run.exitOpen) {
    botState.mode = 'EXTRACT';
    const ex = sim.level.exit.x;
    const ez = sim.level.exit.z;
    const exitCell = cellAt(sim.nav, ex, ez);
    botState.target = { x: ex, z: ez, label: 'EXIT_PORTAL', cell: exitCell };
    actions.aimX = ex;
    actions.aimZ = ez;
    const distToExit = Math.hypot(ex - px, ez - pz);
    if (run.nearStation === 'exit') {
      const elapsed = botState.gateSteps ?? 0;
      // A blocked threshold must still be usable from interaction range.
      if (distToExit > 1.1 && elapsed < 60) {
        botState.gateSteps = elapsed + 1;
        actions.moveX = (ex - px) / distToExit;
        actions.moveZ = (ez - pz) / distToExit;
        return true;
      }
      botState.gateSteps = Math.max(60, elapsed) + 1;
      if (botState.gateSteps <= 84) return true;
      botState.interactToggle = !botState.interactToggle;
      actions.interact = botState.interactToggle;
    } else {
      botState.gateSteps = 0;
      const steer = steerAlongPath(sim, px, pz, ex, ez, botState, exitCell, floorHazards, hazardCells);
      actions.moveX = steer.moveX;
      actions.moveZ = steer.moveZ;
    }
    return true;
  }
  return false;
}
