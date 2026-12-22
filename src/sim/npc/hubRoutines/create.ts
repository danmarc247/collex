/** Puts the crew at its places. */
import * as YUKA from 'yuka';
import { createRng, deriveSeed } from '../../rng';
import {
  HUB_ROUTINE_CONSTANTS,
  HUB_ROUTINE_NPC_IDS,
  type HubRoutineNpcId,
  type HubShiftCycle,
} from './ids.data';
import { normalizeYaw, resolveSchedule } from './schedule';
import { NPC_METADATA } from './schedules.data';
import type {
  CreateHubRoutinesOptions,
  HubRoutineNpcRuntime,
  HubRoutineSchedule,
  HubRoutinesSim,
  HubWaypoint,
} from './types';

function createNpcRuntime(
  seed: number,
  npcId: HubRoutineNpcId,
  index: number,
  shiftCycle: HubShiftCycle,
  customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>,
  entityManager: YUKA.EntityManager,
): HubRoutineNpcRuntime {
  const meta = NPC_METADATA[npcId];
  const schedule = resolveSchedule(npcId, shiftCycle, customSchedules);
  const startWp = schedule.waypoints[0] as HubWaypoint;
  const rng = createRng(deriveSeed(seed, `hub-routine-init-${npcId}`));
  const initialDwell =
    schedule.waypoints.length > 1 ? startWp.dwellS * rng.range(0.45, 0.95) : startWp.dwellS;
  const startYaw = normalizeYaw(startWp.yaw);

  const locomotionVehicle = new YUKA.Vehicle();
  locomotionVehicle.position.set(startWp.x, 0, startWp.z);
  locomotionVehicle.velocity.set(0, 0, 0);
  locomotionVehicle.maxSpeed = schedule.moveSpeed;
  locomotionVehicle.maxForce = schedule.moveSpeed * 4.5;

  const arriveBehavior = new YUKA.ArriveBehavior(
    new YUKA.Vector3(startWp.x, 0, startWp.z),
    HUB_ROUTINE_CONSTANTS.arriveDeceleration,
    HUB_ROUTINE_CONSTANTS.arriveTolerance,
  );
  arriveBehavior.active = false;
  locomotionVehicle.steering.add(arriveBehavior);
  entityManager.add(locomotionVehicle);

  const facingVehicle = new YUKA.Vehicle();
  facingVehicle.position.set(startWp.x, 0, startWp.z);
  facingVehicle.velocity.set(Math.sin(startYaw), 0, Math.cos(startYaw));
  facingVehicle.maxSpeed = 1;
  facingVehicle.maxForce = HUB_ROUTINE_CONSTANTS.defaultTurnForce;

  const seekBehavior = new YUKA.SeekBehavior(
    new YUKA.Vector3(startWp.x + Math.sin(startYaw) * 2, 0, startWp.z + Math.cos(startYaw) * 2),
  );
  seekBehavior.weight = HUB_ROUTINE_CONSTANTS.seekWeight;
  facingVehicle.steering.add(seekBehavior);
  entityManager.add(facingVehicle);

  return {
    id: npcId,
    category: meta.category,
    displayName: meta.displayName,
    turnSide: index % 2 === 0 ? 1 : -1,
    locomotionVehicle,
    arriveBehavior,
    facingVehicle,
    seekBehavior,
    shiftCycle,
    waypoints: schedule.waypoints,
    moveSpeed: schedule.moveSpeed,
    x: startWp.x,
    z: startWp.z,
    facingYaw: startYaw,
    targetYaw: startYaw,
    distanceToPlayer: Number.POSITIVE_INFINITY,
    inProximity: false,
    paused: false,
    state: 'dwelling',
    waypointIndex: 0,
    dwellRemainingS: initialDwell,
    barkCooldown: 0,
    barkTimer: 0,
    barkCount: 0,
    lastBark: '',
    lastBarkKband: null,
    lastBarkTick: -1,
  };
}

/**
 * Creates the deterministic Outpost-04 Living NPC Routines simulation (`pell`, `solis`, `kroll`,
 * plus `sump_sweeper`, `offshift_runner`, `crate_courier`).
 */
export function createHubRoutinesSim(seed: number, options?: CreateHubRoutinesOptions): HubRoutinesSim {
  const normalizedSeed = seed | 0;
  const shiftCycle = options?.shiftCycle ?? 'alpha';
  const proximityRadius = options?.proximityRadius ?? HUB_ROUTINE_CONSTANTS.proximityRadius;
  const barkCooldownS = options?.barkCooldownS ?? HUB_ROUTINE_CONSTANTS.barkCooldownS;
  const customSchedules = options?.schedules ?? {};
  const entityManager = new YUKA.EntityManager();

  const npcs = HUB_ROUTINE_NPC_IDS.map((npcId, index) =>
    createNpcRuntime(normalizedSeed, npcId, index, shiftCycle, customSchedules, entityManager),
  );

  return {
    seed: normalizedSeed,
    tick: 0,
    shiftCycle,
    proximityRadius,
    barkCooldownS,
    entityManager,
    npcs,
    customSchedules,
    recentBarks: [],
  };
}
