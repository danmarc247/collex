/** LOOT: gear on the floor. */

import { cellAt } from '../../../nav';
import { PICKUP_APPROACH_RADIUS } from '../limits.data';
import { steerAlongPath } from '../steering';
import type { BotView } from '../view';

/** Walks to the nearest item and picks it up. True when there is one. */
export function collectDrop(view: BotView): boolean {
  const { sim, botState, actions, px, pz, nearestItemDrop, floorHazards, hazardCells } = view;
  if (nearestItemDrop) {
    botState.mode = 'LOOT';
    const dropCell = cellAt(sim.nav, nearestItemDrop.x, nearestItemDrop.z);
    botState.target = {
      x: nearestItemDrop.x,
      z: nearestItemDrop.z,
      label: `DROP#${nearestItemDrop.entityId}`,
      cell: dropCell,
    };
    actions.aimX = nearestItemDrop.x;
    actions.aimZ = nearestItemDrop.z;
    if (nearestItemDrop.dist <= PICKUP_APPROACH_RADIUS) {
      actions.commands.push({ type: 'pickup_item', dropEntityId: nearestItemDrop.entityId });
    } else {
      const steer = steerAlongPath(
        sim,
        px,
        pz,
        nearestItemDrop.x,
        nearestItemDrop.z,
        botState,
        dropCell,
        floorHazards,
        hazardCells,
      );
      actions.moveX = steer.moveX;
      actions.moveZ = steer.moveZ;
    }
    return true;
  }
  return false;
}
