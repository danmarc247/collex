/** LOOT: gear on the floor. */

import { cellAt } from '../../../nav';
import { PICKUP_APPROACH_RADIUS, STALL_DISTANCE_METERS } from '../limits.data';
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
      botState.dropApproaches.delete(nearestItemDrop.entityId);
      actions.commands.push({ type: 'pickup_item', dropEntityId: nearestItemDrop.entityId });
    } else {
      if (botState.cachedGoalCell !== dropCell) botState.repathCooldown = 0;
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
      // A route around a wall can initially lead away from the item. Count either
      // a shorter remaining route or a closer position as real progress.
      const { entityId, dist } = nearestItemDrop;
      const path = botState.cachedPath.length || Infinity;
      const progress = botState.dropApproaches.get(entityId);
      if (!progress)
        botState.dropApproaches.set(entityId, { bestDistance: dist, shortestPath: path, stalled: 0 });
      else if (dist <= progress.bestDistance - STALL_DISTANCE_METERS || path < progress.shortestPath) {
        progress.bestDistance = Math.min(progress.bestDistance, dist);
        progress.shortestPath = Math.min(progress.shortestPath, path);
        progress.stalled = 0;
      } else progress.stalled++;
      actions.moveX = steer.moveX;
      actions.moveZ = steer.moveZ;
    }
    return true;
  }
  return false;
}
