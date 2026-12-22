/** What the view gets of the crew. */
import { HUB_ROUTINE_CONSTANTS } from './ids.data';
import type { HubRoutinesSim, HubRoutinesSnapshot, HubWaypoint } from './types';

/**
 * Returns a deeply frozen, timestamp-free snapshot of the Outpost-04 living NPC routines simulation.
 */
export function snapshotHubRoutines(sim: HubRoutinesSim): HubRoutinesSnapshot {
  const npcs = Object.freeze(
    sim.npcs.map((npc) => {
      const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;
      return Object.freeze({
        id: npc.id,
        category: npc.category,
        displayName: npc.displayName,
        shiftCycle: npc.shiftCycle,
        x: npc.x,
        z: npc.z,
        facingYaw: npc.facingYaw,
        targetYaw: npc.targetYaw,
        distanceToPlayer: npc.distanceToPlayer,
        inProximity: npc.inProximity,
        paused: npc.paused,
        state: npc.state,
        activity: npc.paused ? 'attending_k04' : wp.activity,
        waypointIndex: npc.waypointIndex,
        waypointCount: npc.waypoints.length,
        dwellRemainingS: npc.dwellRemainingS,
        barkCooldown: npc.barkCooldown,
        barkTimer: npc.barkTimer,
        barkCount: npc.barkCount,
        lastBark: npc.lastBark,
        lastBarkKband: npc.lastBarkKband,
        lastBarkTick: npc.lastBarkTick,
      });
    }),
  );

  return Object.freeze({
    seed: sim.seed,
    tick: sim.tick,
    elapsedS: sim.tick * HUB_ROUTINE_CONSTANTS.fixedStepS,
    shiftCycle: sim.shiftCycle,
    npcs,
    recentBarks: Object.freeze([...sim.recentBarks]),
  });
}
