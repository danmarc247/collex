/**
 * Pure headless Outpost-04 (`projection_sanctuary`) Living NPC Routines & Proximity Barks (`src/sim/npc/`).
 *
 * Zero Three.js, zero DOM, zero wall-clock or unseeded RNG reads; 100% deterministic per seed
 * in fixed `1/60 s` ticks:
 *  - **Named Hub Triad** (`pell`, `solis`, `kroll`): maintenance, optics calibration, and telemetry
 *    waypoint schedules across Outpost-04.
 *  - **Ambient Outpost Crew** (`sump_sweeper`, `offshift_runner`, `crate_courier`): shift-dependent
 *    patrol loops and rest-bench idle routines (`alpha` | `beta` | `gamma`).
 *  - **Yuka** (`yuka`): `EntityManager` + `Vehicle` + `ArriveBehavior` for waypoint traversal and
 *    `SeekBehavior` for smooth orientation toward K-04 within `3.5 m` (and back to schedule heading).
 *  - **Sutra** (`@yantra-core/sutra`): declarative rule tree governing `'dwelling' | 'moving' | 'paused_facing'`
 *    transitions and cooldown-gated proximity barks.
 *  - **Tracery** (`tracery-grammar`): seeded proximity barks with strict hard sci-fi tone at
 *    `kband == 0` and subtle deadpan slips at `kband >= 1`.
 *
 * The parts are in `hubRoutines/`; this file keeps the import path and the exports.
 */

export { computeKband, generateRoutineBark } from './hubRoutines/barks';
export { createHubRoutinesSim } from './hubRoutines/create';
export {
  AMBIENT_CREW_IDS,
  type AmbientCrewId,
  HUB_ROUTINE_CONSTANTS,
  HUB_ROUTINE_NPC_IDS,
  HUB_ROUTINE_STATES,
  HUB_SHIFT_CYCLES,
  HUB_TRIAD_IDS,
  type HubKband,
  type HubNpcCategory,
  type HubRoutineNpcId,
  type HubRoutineState,
  type HubShiftCycle,
  type HubTriadId,
} from './hubRoutines/ids.data';
export { getShiftSchedule } from './hubRoutines/schedule';
export { snapshotHubRoutines } from './hubRoutines/snapshot';
export { stepHubRoutines } from './hubRoutines/step';
export type {
  CreateHubRoutinesOptions,
  HubRoutineBarkEvent,
  HubRoutineNpcSnapshot,
  HubRoutineSchedule,
  HubRoutinesSim,
  HubRoutinesSnapshot,
  HubWaypoint,
  StepHubRoutinesInput,
} from './hubRoutines/types';
