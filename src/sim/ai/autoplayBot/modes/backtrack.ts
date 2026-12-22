/** BACKTRACK: a short detour after a stall. */

import { hexToWorld } from '../../../hex';
import { pickOpenNeighborCell } from '../cells';
import { BACKTRACK_DURATION_TICKS } from '../limits.data';
import { tmpWorld } from '../scratch';
import type { BotView } from '../view';

/** Routes around walls and obstacles. True while a detour runs. */
export function backtrack(view: BotView): boolean {
  const { sim, botState, actions, px, pz, playerCell, canDodge, hazardCells } = view;
  if (botState.backtrackTicks > 0) {
    botState.mode = 'BACKTRACK';
    botState.backtrackTicks--;
    const escapeCell = pickOpenNeighborCell(sim.nav, playerCell, botState.blacklistedCells, hazardCells);
    if (escapeCell >= 0) {
      const ec = escapeCell % sim.nav.w;
      const er = (escapeCell - ec) / sim.nav.w;
      const pt = hexToWorld(ec, er, tmpWorld);
      const dx = pt.x - px;
      const dz = pt.z - pz;
      const len = Math.hypot(dx, dz) || 1;
      actions.moveX = dx / len;
      actions.moveZ = dz / len;
      actions.aimX = pt.x;
      actions.aimZ = pt.z;
      botState.target = { x: pt.x, z: pt.z, label: 'BACKTRACK_DETOUR', cell: escapeCell };
      if (botState.backtrackTicks === BACKTRACK_DURATION_TICKS - 1 && canDodge) {
        actions.dodge = true;
      }
    } else {
      // If everything around is blacklisted, clear blacklist and resume exploration.
      botState.blacklistedCells.clear();
      botState.backtrackTicks = 0;
    }
    return true;
  }
  return false;
}
