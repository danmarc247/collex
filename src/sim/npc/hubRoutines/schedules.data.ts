/** Names and places: who stands where in which shift. */
import {
  type AmbientCrewId,
  HUB_ROUTINE_CONSTANTS,
  type HubNpcCategory,
  type HubRoutineNpcId,
  type HubShiftCycle,
  type HubTriadId,
} from './ids.data';
import type { HubRoutineSchedule } from './types';

export const NPC_METADATA: Readonly<
  Record<HubRoutineNpcId, { readonly category: HubNpcCategory; readonly displayName: string }>
> = {
  pell: { category: 'triad', displayName: 'Pell Hargreave' },
  solis: { category: 'triad', displayName: 'Dr. Maren Solis' },
  kroll: { category: 'triad', displayName: 'Vesper Kroll' },
  sump_sweeper: { category: 'ambient', displayName: 'Sump-Deck Sweeper' },
  offshift_runner: { category: 'ambient', displayName: 'Off-Shift Runner' },
  crate_courier: { category: 'ambient', displayName: 'Crate Courier' },
};

export const TRIAD_DEFAULT_SCHEDULES: Readonly<Record<HubTriadId, HubRoutineSchedule>> = {
  pell: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 14.5, z: 10.5, yaw: Math.PI / 2, activity: 'sorting_crates', dwellS: 3.2 },
      { x: 13.5, z: 12.5, yaw: Math.PI * 0.75, activity: 'checking_manifest', dwellS: 2.4 },
      { x: 16.5, z: 11.5, yaw: 0, activity: 'inspecting_seals', dwellS: 2.4 },
    ],
  },
  solis: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 23.5, z: 32.5, yaw: Math.PI, activity: 'calibrating_optics', dwellS: 3.2 },
      { x: 21.5, z: 30.5, yaw: Math.PI / 2, activity: 'aligning_collimator', dwellS: 2.4 },
      { x: 25.5, z: 30.5, yaw: -Math.PI / 2, activity: 'logging_photometry', dwellS: 2.4 },
    ],
  },
  kroll: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 4.5, z: 17.5, yaw: Math.PI / 2, activity: 'logging_console', dwellS: 3.2 },
      { x: 7.5, z: 15.5, yaw: Math.PI / 4, activity: 'tracing_downlink', dwellS: 2.4 },
      { x: 7.5, z: 19.5, yaw: (3 * Math.PI) / 4, activity: 'checking_interlock', dwellS: 2.4 },
    ],
  },
};

export const AMBIENT_SHIFT_SCHEDULES: Readonly<
  Record<AmbientCrewId, Readonly<Record<HubShiftCycle, HubRoutineSchedule>>>
> = {
  sump_sweeper: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 18.5, z: 14.5, yaw: Math.PI / 2, activity: 'sweeping_west_sump', dwellS: 2.0 },
        { x: 18.5, z: 19.5, yaw: 0, activity: 'clearing_drain_grate', dwellS: 2.0 },
        { x: 21.5, z: 21.5, yaw: -Math.PI / 2, activity: 'checking_pump_gauge', dwellS: 1.8 },
      ],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 30.5, z: 15.5, yaw: Math.PI / 2, activity: 'sweeping_causeway_channel', dwellS: 2.0 },
        { x: 35.5, z: 17.5, yaw: 0, activity: 'flushing_east_grate', dwellS: 2.0 },
        { x: 30.5, z: 19.5, yaw: -Math.PI / 2, activity: 'testing_slurry_valve', dwellS: 1.8 },
      ],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 21.5, z: 4.5, yaw: Math.PI, activity: 'servicing_rig_alcove', dwellS: 4.0 },
        { x: 22.5, z: 5.5, yaw: Math.PI / 2, activity: 'draining_mop_tank', dwellS: 3.0 },
      ],
    },
  },
  offshift_runner: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 26.5, z: 5.5, yaw: -Math.PI / 2, activity: 'bench_rest', dwellS: 4.0 }],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 14.5, z: 23.5, yaw: Math.PI / 4, activity: 'bench_rest', dwellS: 4.0 }],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 20.5, z: 12.5, yaw: Math.PI / 2, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 26.5, z: 12.5, yaw: 0, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 26.5, z: 22.5, yaw: -Math.PI / 2, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 20.5, z: 22.5, yaw: Math.PI, activity: 'recovery_walk', dwellS: 1.0 },
      ],
    },
  },
  crate_courier: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 15.5, z: 11.5, yaw: 0, activity: 'loading_supply_crate', dwellS: 2.2 },
        { x: 14.5, z: 17.5, yaw: 0, activity: 'hauling_conduit_case', dwellS: 0.8 },
        { x: 15.5, z: 24.5, yaw: Math.PI, activity: 'unloading_tool_bay', dwellS: 2.2 },
      ],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 16.5, z: 11.5, yaw: Math.PI / 2, activity: 'stamping_gate_crate', dwellS: 2.2 },
        { x: 28.5, z: 15.5, yaw: Math.PI / 2, activity: 'crossing_rotunda_deck', dwellS: 0.8 },
        { x: 39.5, z: 17.5, yaw: Math.PI / 2, activity: 'staging_airlock_freight', dwellS: 2.2 },
      ],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 30.5, z: 24.5, yaw: -Math.PI / 4, activity: 'crate_standby', dwellS: 4.0 }],
    },
  },
};
