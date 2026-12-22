/** Reactive evasion of boss telegraphs and active floor hazards. Comes before every mode. */

import { hexToWorld } from '../../../hex';
import { cellAt } from '../../../nav';
import { pickOpenNeighborCell } from '../cells';
import { findOverlappingHazard } from '../hazards';
import { tmpWorld } from '../scratch';
import { findBossTelegraphThreat } from '../search';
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

/** Leaves a hazard the player stands in. True when it has decided the step. */
export function leaveFloorHazard(view: BotView): boolean {
  const { sim, botState, actions, px, pz, playerCell, canDodge, floorHazards, hazardCells } = view;
  const overlappingHazard = findOverlappingHazard(px, pz, floorHazards);
  if (overlappingHazard) {
    const dx = px - overlappingHazard.x;
    const dz = pz - overlappingHazard.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      actions.moveX = dx / len;
      actions.moveZ = dz / len;
    } else {
      const safeNeighbor = pickOpenNeighborCell(sim.nav, playerCell, botState.blacklistedCells, hazardCells);
      if (safeNeighbor >= 0) {
        const sc = safeNeighbor % sim.nav.w;
        const sr = (safeNeighbor - sc) / sim.nav.w;
        const pt = hexToWorld(sc, sr, tmpWorld);
        const sdx = pt.x - px;
        const sdz = pt.z - pz;
        const slen = Math.hypot(sdx, sdz) || 1;
        actions.moveX = sdx / slen;
        actions.moveZ = sdz / slen;
      } else {
        actions.moveX = 1;
        actions.moveZ = 0;
      }
    }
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
