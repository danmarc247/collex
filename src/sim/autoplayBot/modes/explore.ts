/** EXPLORE: the nearest cell nobody has visited yet, else the exit of the level. */

import { hexToWorld } from '../../core';
import { cellAt } from '../../world/nav';
import { findNearestFrontier } from '../paths';
import { steerAlongPath } from '../steering';
import type { BotView } from '../view';

export function explore(view: BotView): void {
  const { sim, botState, actions, px, pz, playerCell, floorHazards, hazardCells } = view;
  botState.mode = 'EXPLORE';
  let frontier = findNearestFrontier(
    sim.nav,
    playerCell,
    botState.visitedCells,
    botState.blacklistedCells,
    hazardCells,
  );
  if (!frontier && botState.blacklistedCells.size > 0) {
    botState.blacklistedCells.clear();
    frontier = findNearestFrontier(
      sim.nav,
      playerCell,
      botState.visitedCells,
      botState.blacklistedCells,
      hazardCells,
    );
  }
  if (frontier) {
    const fc = frontier.goalCell % sim.nav.w;
    const fr = (frontier.goalCell - fc) / sim.nav.w;
    // Not the shared scratch point: steering writes the next waypoint into it.
    const pt = hexToWorld(fc, fr);
    botState.target = { x: pt.x, z: pt.z, label: `FRONTIER(${fc},${fr})`, cell: frontier.goalCell };
    botState.cachedPath = frontier.path;
    botState.cachedGoalCell = frontier.goalCell;
    botState.repathCooldown = 12;
    const steer = steerAlongPath(
      sim,
      px,
      pz,
      pt.x,
      pt.z,
      botState,
      frontier.goalCell,
      floorHazards,
      hazardCells,
    );
    // Unvisited floor inside a pool is no reason to walk into it.
    botState.crossing = false;
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    actions.aimX = pt.x;
    actions.aimZ = pt.z;
    return;
  }

  // Fallback: head toward level exit coordinates.
  const ex = sim.level.exit.x;
  const ez = sim.level.exit.z;
  const exitCell = cellAt(sim.nav, ex, ez);
  botState.target = { x: ex, z: ez, label: 'EXIT_FALLBACK', cell: exitCell };
  const steer = steerAlongPath(sim, px, pz, ex, ez, botState, exitCell, floorHazards, hazardCells);
  actions.moveX = steer.moveX;
  actions.moveZ = steer.moveZ;
  actions.aimX = ex;
  actions.aimZ = ez;
}
