/** Who lives in the outpost, the shifts, the states and the fixed numbers of the routines. */
export const HUB_TRIAD_IDS = ['pell', 'solis', 'kroll'] as const;
export type HubTriadId = (typeof HUB_TRIAD_IDS)[number];

export const AMBIENT_CREW_IDS = ['sump_sweeper', 'offshift_runner', 'crate_courier'] as const;
export type AmbientCrewId = (typeof AMBIENT_CREW_IDS)[number];

export const HUB_ROUTINE_NPC_IDS = [...HUB_TRIAD_IDS, ...AMBIENT_CREW_IDS] as const;
export type HubRoutineNpcId = (typeof HUB_ROUTINE_NPC_IDS)[number];

export type HubNpcCategory = 'triad' | 'ambient';

export const HUB_SHIFT_CYCLES = ['alpha', 'beta', 'gamma'] as const;
export type HubShiftCycle = (typeof HUB_SHIFT_CYCLES)[number];

export type HubKband = 0 | 1 | 2;

export const HUB_ROUTINE_STATES = ['dwelling', 'moving', 'paused_facing'] as const;
export type HubRoutineState = (typeof HUB_ROUTINE_STATES)[number];

export const HUB_ROUTINE_CONSTANTS = {
  fixedStepS: 1 / 60,
  proximityRadius: 3.5,
  arriveTolerance: 0.12,
  arriveDeceleration: 0.9,
  barkDurationS: 2.5,
  barkCooldownS: 10.0,
  seekWeight: 4.5,
  defaultTurnForce: 6.0,
  triadMoveSpeed: 1.35,
  ambientMoveSpeed: 1.45,
} as const;
