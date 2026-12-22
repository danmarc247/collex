/** One step of the crew: walk, turn, work, talk. */
import { markUsed } from '../../usage';
import { computeKband, generateRoutineBark } from './barks';
import { hubRoutineSutraTree, type RoutineSutraEval } from './behaviour';
import { HUB_ROUTINE_CONSTANTS, type HubKband, type HubShiftCycle } from './ids.data';
import { normalizeYaw, resolveSchedule } from './schedule';
import type {
  HubRoutineBarkEvent,
  HubRoutineNpcRuntime,
  HubRoutinesSim,
  HubWaypoint,
  StepHubRoutinesInput,
} from './types';

function applyShiftCycleIfChanged(sim: HubRoutinesSim, nextShift: HubShiftCycle): void {
  if (sim.shiftCycle === nextShift) return;
  sim.shiftCycle = nextShift;
  for (const npc of sim.npcs) {
    npc.shiftCycle = nextShift;
    const schedule = resolveSchedule(npc.id, nextShift, sim.customSchedules);
    npc.waypoints = schedule.waypoints;
    npc.moveSpeed = schedule.moveSpeed;
    npc.waypointIndex = 0;
    const wp = npc.waypoints[0] as HubWaypoint;
    npc.x = wp.x;
    npc.z = wp.z;
    npc.dwellRemainingS = wp.dwellS;
    npc.state = 'dwelling';
    npc.paused = false;
    npc.locomotionVehicle.position.set(wp.x, 0, wp.z);
    npc.locomotionVehicle.velocity.set(0, 0, 0);
    npc.locomotionVehicle.maxSpeed = schedule.moveSpeed;
    npc.locomotionVehicle.maxForce = schedule.moveSpeed * 4.5;
    npc.arriveBehavior.active = false;
    npc.arriveBehavior.target.set(wp.x, 0, wp.z);
    const yaw = normalizeYaw(wp.yaw);
    npc.facingYaw = yaw;
    npc.targetYaw = yaw;
    npc.facingVehicle.position.set(wp.x, 0, wp.z);
    npc.facingVehicle.velocity.set(Math.sin(yaw), 0, Math.cos(yaw));
  }
}

function steerFacingTarget(npc: HubRoutineNpcRuntime, desiredYaw: number): void {
  npc.targetYaw = normalizeYaw(desiredYaw);
  let dirX = Math.sin(npc.targetYaw);
  let dirZ = Math.cos(npc.targetYaw);

  // Prevent collinear 180-degree steering collapse with a deterministic lateral bias.
  const vx = npc.facingVehicle.velocity.x;
  const vz = npc.facingVehicle.velocity.z;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 1e-5) {
    const dot = (vx / vLen) * dirX + (vz / vLen) * dirZ;
    if (dot < -0.96) {
      const perpX = -dirZ * npc.turnSide * 0.35;
      const perpZ = dirX * npc.turnSide * 0.35;
      const nudgedLen = Math.hypot(dirX + perpX, dirZ + perpZ) || 1;
      dirX = (dirX + perpX) / nudgedLen;
      dirZ = (dirZ + perpZ) / nudgedLen;
    }
  }

  npc.facingVehicle.position.set(npc.x, 0, npc.z);
  npc.seekBehavior.target.set(npc.x + dirX * 2, 0, npc.z + dirZ * 2);
}

function stepSingleTick(
  sim: HubRoutinesSim,
  playerX: number,
  playerZ: number,
  kband: HubKband,
  emitted: HubRoutineBarkEvent[],
): void {
  const dt = HUB_ROUTINE_CONSTANTS.fixedStepS;
  sim.tick += 1;

  const evalResults: RoutineSutraEval[] = [];
  markUsed('@yantra-core/sutra');

  for (const npc of sim.npcs) {
    if (npc.barkTimer > 0) {
      npc.barkTimer = Math.max(0, npc.barkTimer - dt);
    }
    if (npc.barkCooldown > 0) {
      npc.barkCooldown = Math.max(0, npc.barkCooldown - dt);
    }

    const dxP = playerX - npc.x;
    const dzP = playerZ - npc.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    npc.distanceToPlayer = distToPlayer;
    npc.inProximity = distToPlayer <= sim.proximityRadius;

    const evalState: RoutineSutraEval = {
      state: 'moving',
      paused: false,
      facePlayer: false,
      triggerBark: false,
    };

    hubRoutineSutraTree.tick(
      {
        inProximity: npc.inProximity,
        singleWaypoint: npc.waypoints.length <= 1,
        dwellRemainingS: npc.dwellRemainingS,
        barkTimer: npc.barkTimer,
        barkCooldown: npc.barkCooldown,
      },
      evalState,
    );

    npc.state = evalState.state;
    npc.paused = evalState.paused;
    evalResults.push(evalState);

    const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;

    if (evalState.state === 'moving') {
      npc.arriveBehavior.active = true;
      npc.arriveBehavior.target.set(wp.x, 0, wp.z);
      npc.locomotionVehicle.position.set(npc.x, 0, npc.z);
    } else {
      npc.arriveBehavior.active = false;
      npc.locomotionVehicle.position.set(npc.x, 0, npc.z);
      npc.locomotionVehicle.velocity.set(0, 0, 0);
    }

    let desiredYaw = wp.yaw;
    if (evalState.facePlayer) {
      desiredYaw = distToPlayer > 1e-4 ? Math.atan2(dxP, dzP) : npc.facingYaw;
    } else if (evalState.state === 'moving') {
      const dxW = wp.x - npc.x;
      const dzW = wp.z - npc.z;
      if (Math.hypot(dxW, dzW) > 1e-4) {
        desiredYaw = Math.atan2(dxW, dzW);
      }
    }

    steerFacingTarget(npc, desiredYaw);
  }

  markUsed('yuka');
  sim.entityManager.update(dt);

  for (let i = 0; i < sim.npcs.length; i++) {
    const npc = sim.npcs[i] as HubRoutineNpcRuntime;
    const evalState = evalResults[i] as RoutineSutraEval;
    const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;

    if (evalState.state === 'moving') {
      npc.x = npc.locomotionVehicle.position.x;
      npc.z = npc.locomotionVehicle.position.z;

      const distToWp = Math.hypot(wp.x - npc.x, wp.z - npc.z);
      if (distToWp <= HUB_ROUTINE_CONSTANTS.arriveTolerance) {
        npc.x = wp.x;
        npc.z = wp.z;
        npc.locomotionVehicle.position.set(wp.x, 0, wp.z);
        npc.locomotionVehicle.velocity.set(0, 0, 0);
        npc.arriveBehavior.active = false;
        npc.dwellRemainingS = wp.dwellS;
        npc.state = 'dwelling';
      }
    } else if (evalState.state === 'dwelling' && npc.waypoints.length > 1) {
      npc.dwellRemainingS = Math.max(0, npc.dwellRemainingS - dt);
      if (npc.dwellRemainingS <= 0) {
        npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
      }
    }

    // Update smooth facingYaw from facingVehicle unit velocity.
    npc.facingVehicle.position.set(npc.x, 0, npc.z);
    const fSpeed = Math.hypot(npc.facingVehicle.velocity.x, npc.facingVehicle.velocity.z);
    if (fSpeed > 1e-6) {
      npc.facingVehicle.velocity.set(
        npc.facingVehicle.velocity.x / fSpeed,
        0,
        npc.facingVehicle.velocity.z / fSpeed,
      );
      npc.facingYaw = Math.atan2(npc.facingVehicle.velocity.x, npc.facingVehicle.velocity.z);
    } else {
      npc.facingVehicle.velocity.set(Math.sin(npc.targetYaw), 0, Math.cos(npc.targetYaw));
      npc.facingYaw = npc.targetYaw;
    }

    if (evalState.triggerBark) {
      const barkText = generateRoutineBark(sim.seed, npc.id, npc.barkCount, kband);
      npc.lastBark = barkText;
      npc.lastBarkKband = kband;
      npc.lastBarkTick = sim.tick;
      npc.barkCount += 1;
      npc.barkTimer = HUB_ROUTINE_CONSTANTS.barkDurationS;
      npc.barkCooldown = sim.barkCooldownS;

      const event: HubRoutineBarkEvent = Object.freeze({
        npcId: npc.id,
        category: npc.category,
        displayName: npc.displayName,
        text: barkText,
        kband,
        tick: sim.tick,
        x: npc.x,
        z: npc.z,
      });
      emitted.push(event);
    }
  }
}

/**
 * Advances Outpost-04 living NPC routines in deterministic `1/60 s` fixed steps.
 * Returns all cooldown-gated proximity barks emitted during this call.
 */
export function stepHubRoutines(
  sim: HubRoutinesSim,
  input: StepHubRoutinesInput,
): readonly HubRoutineBarkEvent[] {
  if (input.shiftCycle !== undefined) {
    applyShiftCycleIfChanged(sim, input.shiftCycle);
  }

  const dt = input.dt ?? HUB_ROUTINE_CONSTANTS.fixedStepS;
  if (!Number.isFinite(dt) || dt <= 0) {
    return Object.freeze([]);
  }

  const kband: HubKband = input.kband ?? computeKband(input.know ?? 0);
  const steps =
    dt <= HUB_ROUTINE_CONSTANTS.fixedStepS + 1e-6 ? 1 : Math.round(dt / HUB_ROUTINE_CONSTANTS.fixedStepS);
  const emitted: HubRoutineBarkEvent[] = [];

  for (let i = 0; i < steps; i++) {
    stepSingleTick(sim, input.playerX, input.playerZ, kband, emitted);
  }

  sim.recentBarks = emitted;
  return Object.freeze(emitted);
}
