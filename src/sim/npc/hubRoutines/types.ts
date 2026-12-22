/** Schedules, inputs, barks and what the view gets. */
import type * as YUKA from 'yuka';
import type { HubKband, HubNpcCategory, HubRoutineNpcId, HubRoutineState, HubShiftCycle } from './ids.data';

export interface HubWaypoint {
  readonly x: number;
  readonly z: number;
  /** Heading in radians (`0` = `+Z`, `Math.atan2(dx, dz)`) assumed while dwelling here. */
  readonly yaw: number;
  readonly activity: string;
  readonly dwellS: number;
}

export interface HubRoutineSchedule {
  readonly waypoints: readonly HubWaypoint[];
  readonly moveSpeed?: number;
}

export interface CreateHubRoutinesOptions {
  readonly shiftCycle?: HubShiftCycle;
  readonly schedules?: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>;
  readonly barkCooldownS?: number;
  readonly proximityRadius?: number;
}

export interface StepHubRoutinesInput {
  readonly playerX: number;
  readonly playerZ: number;
  readonly dt?: number;
  readonly kband?: HubKband;
  readonly know?: number;
  readonly shiftCycle?: HubShiftCycle;
}

export interface HubRoutineBarkEvent {
  readonly npcId: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly text: string;
  readonly kband: HubKband;
  readonly tick: number;
  readonly x: number;
  readonly z: number;
}

export interface HubRoutineNpcSnapshot {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly shiftCycle: HubShiftCycle;
  readonly x: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly targetYaw: number;
  readonly distanceToPlayer: number;
  readonly inProximity: boolean;
  readonly paused: boolean;
  readonly state: HubRoutineState;
  readonly activity: string;
  readonly waypointIndex: number;
  readonly waypointCount: number;
  readonly dwellRemainingS: number;
  readonly barkCooldown: number;
  readonly barkTimer: number;
  readonly barkCount: number;
  readonly lastBark: string;
  readonly lastBarkKband: HubKband | null;
  readonly lastBarkTick: number;
}

export interface HubRoutinesSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly elapsedS: number;
  readonly shiftCycle: HubShiftCycle;
  readonly npcs: readonly HubRoutineNpcSnapshot[];
  readonly recentBarks: readonly HubRoutineBarkEvent[];
}

export interface HubRoutineNpcRuntime {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly turnSide: 1 | -1;
  readonly locomotionVehicle: YUKA.Vehicle;
  readonly arriveBehavior: YUKA.ArriveBehavior;
  readonly facingVehicle: YUKA.Vehicle;
  readonly seekBehavior: YUKA.SeekBehavior;
  shiftCycle: HubShiftCycle;
  waypoints: readonly HubWaypoint[];
  moveSpeed: number;
  x: number;
  z: number;
  facingYaw: number;
  targetYaw: number;
  distanceToPlayer: number;
  inProximity: boolean;
  paused: boolean;
  state: HubRoutineState;
  waypointIndex: number;
  dwellRemainingS: number;
  barkCooldown: number;
  barkTimer: number;
  barkCount: number;
  lastBark: string;
  lastBarkKband: HubKband | null;
  lastBarkTick: number;
}

export interface HubRoutinesSim {
  readonly seed: number;
  tick: number;
  shiftCycle: HubShiftCycle;
  readonly proximityRadius: number;
  readonly barkCooldownS: number;
  readonly entityManager: YUKA.EntityManager;
  readonly npcs: readonly HubRoutineNpcRuntime[];
  readonly customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>;
  recentBarks: HubRoutineBarkEvent[];
}
