/** Talks, telemetry wall and staging together. */
import {
  advanceShiftIntro,
  createShiftIntro,
  type ShiftIntroEvent,
  type ShiftIntroOptions,
  type ShiftIntroSnapshot,
  type ShiftIntroState,
  snapshotShiftIntro,
} from '../shiftIntro';
import { createDebriefTracker, snapshotDebriefBeacons } from './debriefs';
import type { DebriefBeaconsSnapshot, DebriefTrackerState } from './debriefTypes';
import type { HubOperatorId } from './operators.data';
import { computeStagingEvolution, type StagingEvolutionInput, type StagingEvolutionState } from './staging';
import { aggregateTelemetryWall, type HubTelemetryWall, type TelemetryWallInput } from './telemetryWall';

export interface HubProgressionOptions extends ShiftIntroOptions {
  readonly initialUnread?: Partial<Record<HubOperatorId, readonly string[]>>;
  readonly telemetry?: TelemetryWallInput;
  readonly evolution?: StagingEvolutionInput;
}

export interface HubProgressionState {
  readonly shiftIntro: ShiftIntroState;
  readonly debriefs: DebriefTrackerState;
  readonly telemetryWall: Readonly<HubTelemetryWall>;
  readonly staging: Readonly<StagingEvolutionState>;
}

export interface HubProgressionSnapshot {
  readonly shiftIntro: ShiftIntroSnapshot;
  readonly debriefs: DebriefBeaconsSnapshot;
  readonly telemetryWall: Readonly<HubTelemetryWall>;
  readonly staging: Readonly<StagingEvolutionState>;
  readonly hubModulesUnlocked: boolean;
}

/**
 * Initializes the full pure-sim Outpost-04 progression state, supporting `{ skipIntro: true }`
 * for `?test=1` boot flows.
 */
export function createHubProgression(opts?: HubProgressionOptions): HubProgressionState {
  const shiftIntro = createShiftIntro({ skipIntro: opts?.skipIntro });
  const debriefs = createDebriefTracker(opts?.initialUnread);
  const telemetryWall = aggregateTelemetryWall(opts?.telemetry ?? {});
  const staging = computeStagingEvolution(opts?.evolution ?? { deaths: 0, runs: 0, know: 0 });

  return Object.freeze({
    shiftIntro,
    debriefs,
    telemetryWall,
    staging,
  });
}

/**
 * Advances the embedded `shiftIntro` state machine within `HubProgressionState`.
 */
export function advanceHubShiftIntro(
  state: HubProgressionState,
  event: ShiftIntroEvent,
): HubProgressionState {
  const nextIntro = advanceShiftIntro(state.shiftIntro, event);
  if (nextIntro === state.shiftIntro) return state;
  return Object.freeze({
    ...state,
    shiftIntro: nextIntro,
  });
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the entire Outpost-04 hub progression state.
 */
export function snapshotHubProgression(state: HubProgressionState): HubProgressionSnapshot {
  const shiftIntro = snapshotShiftIntro(state.shiftIntro);
  return Object.freeze({
    shiftIntro,
    debriefs: snapshotDebriefBeacons(state.debriefs),
    telemetryWall: state.telemetryWall,
    staging: state.staging,
    hubModulesUnlocked: shiftIntro.complete,
  });
}
