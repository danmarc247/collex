/** Reactive evasion of boss telegraphs and active floor hazards. Comes before every mode. */

import { hexToWorld } from '../../core';
import { cellAt, isLineClear } from '../../world/nav';
import { pickOpenNeighborCell } from '../cells';
import { type FloorHazardZone, findOverlappingHazard } from '../hazards';
import { pathOutOfHazard } from '../paths';
import { tmpWorld } from '../scratch';
import { findBossTelegraphThreat } from '../search';
import { nextWaypoint } from '../steering';
import type { BotView } from '../view';

/** Dodges sideways out of a boss telegraph. True when it has decided the step. */
export function evadeBossTelegraph(view: BotView): boolean {
  const { sim, botState, actions, px, pz, canDodge } = view;
  const bossTelegraph = findBossTelegraphThreat(sim, px, pz);
  if (bossTelegraph && canDodge) {
    botState.mode = 'COMBAT';
    const dx = px - bossTelegraph.x;
    const dz = pz - bossTelegraph.z;
    const len = Math.hypot(dx, dz) || 1;
    actions.moveX = (-dz / len) * 0.72 + (dx / len) * 0.69;
    actions.moveZ = (dx / len) * 0.72 + (dz / len) * 0.69;
    actions.aimX = bossTelegraph.x;
    actions.aimZ = bossTelegraph.z;
    actions.dodge = true;
    botState.target = {
      x: bossTelegraph.x,
      z: bossTelegraph.z,
      label: `BOSS_DODGE#${bossTelegraph.entityId}`,
      cell: cellAt(sim.nav, bossTelegraph.x, bossTelegraph.z),
    };
    return true;
  }
  return false;
}

/** Straight away from the centre, or along the floor when a wall stands in that way. */
function directionOut(view: BotView, hazard: FloorHazardZone): { x: number; z: number } {
  const { sim, botState, px, pz, playerCell, hazardCells } = view;
  const dx = px - hazard.x;
  const dz = pz - hazard.z;
  const len = Math.hypot(dx, dz);
  if (len > 1e-4) {
    const edge = { x: hazard.x + (dx / len) * hazard.radius, z: hazard.z + (dz / len) * hazard.radius };
    if (isLineClear(sim.nav, px, pz, edge.x, edge.z)) return { x: dx / len, z: dz / len };
  }
  const path = hazardCells ? pathOutOfHazard(sim.nav, playerCell, hazardCells) : [];
  const next = path[0] ?? pickOpenNeighborCell(sim.nav, playerCell, botState.blacklistedCells, hazardCells);
  if (next < 0) return { x: 1, z: 0 };
  const col = next % sim.nav.w;
  const to = hexToWorld(col, (next - col) / sim.nav.w, tmpWorld);
  const reach = Math.hypot(to.x - px, to.z - pz) || 1;
  return { x: (to.x - px) / reach, z: (to.z - pz) / reach };
}

/** Onwards through a pool that lies across the only way. Null when there is a way round it. */
function directionAcross(view: BotView, hazard: FloorHazardZone): { x: number; z: number } | null {
  const { sim, botState, px, pz } = view;
  if (!botState.crossing || hazard.passes) return null;
  const to = nextWaypoint(sim.nav, botState, px, pz);
  if (!to) return null;
  const reach = Math.hypot(to.x - px, to.z - pz);
  return { x: (to.x - px) / reach, z: (to.z - pz) / reach };
}

/** Leaves a hazard the player stands in. True when it has decided the step. */
export function leaveFloorHazard(view: BotView): boolean {
  const { botState, actions, px, pz, playerCell, canDodge, floorHazards } = view;
  const overlappingHazard = findOverlappingHazard(px, pz, floorHazards);
  if (overlappingHazard) {
    const way = directionAcross(view, overlappingHazard) ?? directionOut(view, overlappingHazard);
    actions.moveX = way.x;
    actions.moveZ = way.z;
    actions.aimX = px + actions.moveX * 3;
    actions.aimZ = pz + actions.moveZ * 3;
    if (canDodge) {
      actions.dodge = true;
    }
    botState.target = {
      x: px + actions.moveX * 2,
      z: pz + actions.moveZ * 2,
      label: 'HAZARD_EVADE',
      cell: playerCell,
    };
    return true;
  }
  return false;
}
