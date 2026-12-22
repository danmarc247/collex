/** The schedule of a person in a shift. */
import { HUB_ROUTINE_CONSTANTS, type HubRoutineNpcId, type HubShiftCycle } from './ids.data';
import { AMBIENT_SHIFT_SCHEDULES, NPC_METADATA, TRIAD_DEFAULT_SCHEDULES } from './schedules.data';
import type { HubRoutineSchedule, HubWaypoint } from './types';

/** Returns the canonical deterministic schedule for `npcId` under `shiftCycle`. */
export function getShiftSchedule(npcId: HubRoutineNpcId, shiftCycle: HubShiftCycle): HubRoutineSchedule {
  if (npcId === 'pell' || npcId === 'solis' || npcId === 'kroll') {
    return TRIAD_DEFAULT_SCHEDULES[npcId];
  }
  return AMBIENT_SHIFT_SCHEDULES[npcId][shiftCycle];
}

export function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

export function resolveSchedule(
  npcId: HubRoutineNpcId,
  shiftCycle: HubShiftCycle,
  customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>,
): { readonly waypoints: readonly HubWaypoint[]; readonly moveSpeed: number } {
  const custom = customSchedules[npcId];
  const base = custom ?? getShiftSchedule(npcId, shiftCycle);
  if (base.waypoints.length === 0) {
    throw new Error(`Hub routine schedule for ${npcId} requires at least one waypoint`);
  }
  const defaultSpeed =
    NPC_METADATA[npcId].category === 'triad'
      ? HUB_ROUTINE_CONSTANTS.triadMoveSpeed
      : HUB_ROUTINE_CONSTANTS.ambientMoveSpeed;
  return {
    waypoints: base.waypoints,
    moveSpeed: base.moveSpeed ?? defaultSpeed,
  };
}
