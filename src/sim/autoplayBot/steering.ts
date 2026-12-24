/** Direction of the next step towards a goal, straight or along the cached path. */

import { hexToWorld } from '../core';
import { cellAt, isLineClear } from '../world/nav';
import type { NavGrid, Sim } from '../world/sim';
import { type FloorHazardZone, segmentHitsHazard } from './hazards';
import { findHexPath } from './paths';
import { tmpWorld } from './scratch';
import type { AutoplayBotState } from './types';

/** Drops the waypoints already reached. The next one, or null at the end of the path. */
export function nextWaypoint(
  nav: NavGrid,
  bot: AutoplayBotState,
  px: number,
  pz: number,
): { x: number; z: number } | null {
  while (bot.cachedPath.length > 0) {
    const cell = bot.cachedPath[0] as number;
    const col = cell % nav.w;
    const at = hexToWorld(col, (cell - col) / nav.w, tmpWorld);
    if (Math.hypot(at.x - px, at.z - pz) >= 0.55) return at;
    bot.cachedPath.shift();
  }
  return null;
}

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
  const startCell = cellAt(nav, px, pz);
  if (
    directDist < 1e-4 ||
    startCell < 0 ||
    goalCell < 0 ||
    startCell === goalCell ||
    (directDist <= 10 &&
      bot.blacklistedCells.size === 0 &&
      !segmentHitsHazard(px, pz, goalX, goalZ, hazards) &&
      isLineClear(nav, px, pz, goalX, goalZ))
  ) {
    // Loot progress and stall recovery must never read a waypoint from the previous route.
    bot.cachedPath.length = 0;
    bot.cachedGoalCell = -1;
    bot.repathCooldown = 0;
    if (directDist < 1e-4) return { moveX: 0, moveZ: 0 };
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
    bot.crossing =
      hazardCells !== null && bot.cachedPath.some((cell) => cell !== goalCell && hazardCells.has(cell));
    bot.repathCooldown = 24;
  } else {
    bot.repathCooldown--;
  }

  const next = nextWaypoint(nav, bot, px, pz);
  const dx = (next?.x ?? goalX) - px;
  const dz = (next?.z ?? goalZ) - pz;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return { moveX: 0, moveZ: 0 };
  return { moveX: dx / len, moveZ: dz / len };
}
