/** COMBAT: fights a nearby or awake enemy and walks to a distant one. */

import { cellAt } from '../../../nav';
import { isOnPrologueRoute } from '../../../systems/prologueOnboarding';
import { COMBAT_ENGAGE_RADIUS, DODGE_THREAT_RADIUS, STALL_TICK_LIMIT } from '../limits.data';
import { findIncomingProjectileThreat } from '../search';
import { steerAlongPath } from '../steering';
import type { Pursuit } from '../types';
import type { BotView } from '../view';

/** Dodges, attacks or closes in on a nearby or awake enemy. True when there is one. */
export function fightNearbyEnemy(view: BotView): boolean {
  const { sim, botState, actions, px, pz, nearestEnemy, isRanged, attackRange, canAttackNow, canDodge } =
    view;
  const { floorHazards, hazardCells, pressing } = view;
  if (nearestEnemy && (nearestEnemy.dist <= COMBAT_ENGAGE_RADIUS || nearestEnemy.awake)) {
    botState.mode = 'COMBAT';
    const enemyCell = cellAt(sim.nav, nearestEnemy.x, nearestEnemy.z);
    botState.target = {
      x: nearestEnemy.x,
      z: nearestEnemy.z,
      pursuit:
        !canAttackNow && !nearestEnemy.awake
          ? nextPursuit(botState.target?.pursuit, nearestEnemy.entityId, px, pz)
          : undefined,
      label: `HOSTILE#${nearestEnemy.entityId}`,
      cell: enemyCell,
    };
    actions.aimX = nearestEnemy.x;
    actions.aimZ = nearestEnemy.z;

    // Reactive dodge against enemy strikes or incoming projectiles.
    const projThreat = findIncomingProjectileThreat(sim, px, pz);
    if (
      canDodge &&
      (projThreat || (nearestEnemy.windupOrStrike && nearestEnemy.dist <= DODGE_THREAT_RADIUS))
    ) {
      const tx = projThreat ? projThreat.x : nearestEnemy.x;
      const tz = projThreat ? projThreat.z : nearestEnemy.z;
      const dx = px - tx;
      const dz = pz - tz;
      const len = Math.hypot(dx, dz) || 1;
      // Sidestep perpendicular + slightly back to evade linear attacks. Rolling back from every shot
      // never reaches an enemy that keeps its distance, so a pressing player rolls past it.
      const back = pressing ? -0.66 : 0.66;
      actions.moveX = (-dz / len) * 0.75 + (dx / len) * back;
      actions.moveZ = (dx / len) * 0.75 + (dz / len) * back;
      actions.dodge = true;
      return true;
    }

    if (canAttackNow) {
      actions.attack = true;
      actions.skill1 = true;
      actions.skill2 = true;
      // Repeated frontal shots can all be deflected. Close diagonally and
      // circle the target until a shot lands instead of backing straight away.
      const misses = botState.missedShots;
      if (isRanged && misses?.target === botState.target.label && misses.count >= 5) {
        const dx = nearestEnemy.x - px;
        const dz = nearestEnemy.z - pz;
        const approach = nearestEnemy.dist > 1.6 ? 1 : 0.2;
        const side = Math.floor(misses.count / 12) % 2 ? -0.65 : 0.65;
        const len = Math.hypot(dx, dz) * Math.hypot(approach, side) || 1;
        actions.moveX = (dx * approach - dz * side) / len;
        actions.moveZ = (dz * approach + dx * side) / len;
      } else if (isRanged && nearestEnemy.dist < 3.6) {
        const dx = px - nearestEnemy.x;
        const dz = pz - nearestEnemy.z;
        const len = Math.hypot(dx, dz) || 1;
        actions.moveX = dx / len;
        actions.moveZ = dz / len;
      } else if (!isRanged && nearestEnemy.dist > attackRange * 0.72) {
        const dx = nearestEnemy.x - px;
        const dz = nearestEnemy.z - pz;
        const len = Math.hypot(dx, dz) || 1;
        actions.moveX = dx / len;
        actions.moveZ = dz / len;
      }
      return true;
    }

    const steer = steerAlongPath(
      sim,
      px,
      pz,
      nearestEnemy.x,
      nearestEnemy.z,
      botState,
      enemyCell,
      floorHazards,
      hazardCells,
    );
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    // Prologue dash beat while advancing toward hostiles.
    if (canDodge && sim.prologue?.step === 'dash' && !isOnPrologueRoute(sim.prologue)) {
      actions.dodge = true;
    }
    return true;
  }
  return false;
}

// Two approach routes can cross many times during a perfectly good approach.
// Only break a loop after three seconds in a three-metre radius and at least
// two round trips between the same enemies. Attacking or changing mode ends pursuit.
function nextPursuit(last: Pursuit | undefined, id: number, x: number, z: number): Pursuit {
  if (last?.committed && last.id === id) return last;
  if (!last || last.committed || Math.hypot(x - last.originX, z - last.originZ) > 3) {
    return { id, originX: x, originZ: z, ticks: 1, reversals: 0, committed: false };
  }
  if (last.id !== id) {
    last.reversals = last.previous === id ? last.reversals + 1 : 0;
    last.previous = last.id;
    last.id = id;
  }
  last.ticks++;
  last.committed = last.ticks >= 3 * STALL_TICK_LIMIT && last.reversals >= 3;
  return last;
}

/** Walks to any remaining distant enemy in the zone. True when there is one. */
export function seekDistantEnemy(view: BotView): boolean {
  const { sim, botState, actions, px, pz, nearestEnemy, canDodge, floorHazards, hazardCells } = view;
  if (nearestEnemy) {
    botState.mode = 'COMBAT';
    const enemyCell = cellAt(sim.nav, nearestEnemy.x, nearestEnemy.z);
    botState.target = {
      x: nearestEnemy.x,
      z: nearestEnemy.z,
      pursuit: nextPursuit(botState.target?.pursuit, nearestEnemy.entityId, px, pz),
      label: `SEEK_HOSTILE#${nearestEnemy.entityId}`,
      cell: enemyCell,
    };
    const steer = steerAlongPath(
      sim,
      px,
      pz,
      nearestEnemy.x,
      nearestEnemy.z,
      botState,
      enemyCell,
      floorHazards,
      hazardCells,
    );
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    actions.aimX = nearestEnemy.x;
    actions.aimZ = nearestEnemy.z;
    if (canDodge && sim.prologue?.step === 'dash' && !isOnPrologueRoute(sim.prologue)) {
      actions.dodge = true;
    }
    return true;
  }
  return false;
}
