/** Direction of the next step towards a goal, straight or along the cached path. */

import { hexToWorld } from '../../hex';
import { cellAt, isLineClear } from '../../nav';
import type { Sim } from '../../sim';
import { type FloorHazardZone, segmentHitsHazard } from './hazards';
import { findHexPath } from './paths';
import { tmpWorld } from './scratch';
import type { AutoplayBotState } from './types';

export function steerAlongPath(
  sim: Sim,
  px: number,
  pz: number,
  goalX: number,
  goalZ: number,
  bot: AutoplayBotState,
  goalCell: number,
  hazards: readonly FloorHazardZone[],
  hazardCells: ReadonlySet<number> | null,
): { moveX: number; moveZ: number } {
  const nav = sim.nav;
  const directDx = goalX - px;
  const directDz = goalZ - pz;
  const directDist = Math.hypot(directDx, directDz);
  if (directDist < 1e-4) return { moveX: 0, moveZ: 0 };

  // Fast path: clear line of sight at short-to-medium range with no blacklisted detours or active hazards.
  if (
    directDist <= 10 &&
    bot.blacklistedCells.size === 0 &&
    !segmentHitsHazard(px, pz, goalX, goalZ, hazards) &&
    isLineClear(nav, px, pz, goalX, goalZ)
  ) {
    return { moveX: directDx / directDist, moveZ: directDz / directDist };
  }

  const startCell = cellAt(nav, px, pz);
  if (startCell < 0 || goalCell < 0 || startCell === goalCell) {
    return { moveX: directDx / directDist, moveZ: directDz / directDist };
  }

  // Invalidate cached path if the next waypoint became hazardous.
  if (hazardCells && bot.cachedPath.length > 0 && hazardCells.has(bot.cachedPath[0] as number)) {
    bot.cachedPath = [];
    bot.repathCooldown = 0;
  }

  if (bot.cachedGoalCell !== goalCell || bot.cachedPath.length === 0 || bot.repathCooldown <= 0) {
    bot.cachedPath = findHexPath(nav, startCell, goalCell, bot.blacklistedCells, hazardCells);
    bot.cachedGoalCell = goalCell;
    bot.repathCooldown = 24;
  } else {
    bot.repathCooldown--;
  }

  // Advance past waypoints already reached.
  while (bot.cachedPath.length > 0) {
    const headCell = bot.cachedPath[0] as number;
    const hc = headCell % nav.w;
    const hr = (headCell - hc) / nav.w;
    const pt = hexToWorld(hc, hr, tmpWorld);
    if (Math.hypot(pt.x - px, pt.z - pz) < 0.55) {
      bot.cachedPath.shift();
    } else {
      break;
    }
  }

  let tx = goalX;
  let tz = goalZ;
  if (bot.cachedPath.length > 0) {
    const nextCell = bot.cachedPath[0] as number;
    const nc = nextCell % nav.w;
    const nr = (nextCell - nc) / nav.w;
    const pt = hexToWorld(nc, nr, tmpWorld);
    tx = pt.x;
    tz = pt.z;
  }

  const dx = tx - px;
  const dz = tz - pz;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return { moveX: 0, moveZ: 0 };
  return { moveX: dx / len, moveZ: dz / len };
}
