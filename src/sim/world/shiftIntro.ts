/**
 * Pure headless "Shift Cycle 01" First-Hub Intro State Machine (`src/sim/world/shiftIntro.ts`).
 *
 * Renderer-agnostic, DOM-free, 100% deterministic with zero randomness or wall-clock reads:
 *  - Models the 5-state Outpost-04 Hub I induction flow:
 *    `'arrival_lift' -> 'kroll_briefing' -> 'gear_draw' -> 'gate_deploy' -> 'complete'`.
 *  - Driven exclusively by discrete events:
 *    `'arrived' | 'talked_kroll' | 'equipped_or_drawn' | 'entered_gate' | 'skip'`.
 *  - Supports `{ skipIntro: true }` so `?test=1` and returning saves boot directly in `'complete'`.
 */

export const SHIFT_INTRO_STATES = [
  'arrival_lift',
  'kroll_briefing',
  'gear_draw',
  'gate_deploy',
  'complete',
] as const;

export type ShiftIntroStateId = (typeof SHIFT_INTRO_STATES)[number];

export const SHIFT_INTRO_EVENTS = [
  'arrived',
  'talked_kroll',
  'equipped_or_drawn',
  'entered_gate',
  'skip',
] as const;

export type ShiftIntroEvent = (typeof SHIFT_INTRO_EVENTS)[number];

export type ShiftIntroAdvanceEvent = Exclude<ShiftIntroEvent, 'skip'>;

export type ShiftIntroTargetOperator = 'telemetry_archivist' | 'quartermaster' | null;

export interface ShiftIntroBeat {
  readonly id: ShiftIntroStateId;
  readonly index: number;
  readonly code: string;
  readonly directive: string;
  readonly subtext: string;
  readonly expectedEvent: ShiftIntroAdvanceEvent | null;
  readonly nextState: ShiftIntroStateId | null;
  readonly targetOperator: ShiftIntroTargetOperator;
}

export interface ShiftIntroOptions {
  /** When true (e.g. `?test=1` or returning save), initialize directly in `'complete'`. */
  readonly skipIntro?: boolean;
}

export interface ShiftIntroState {
  readonly beat: ShiftIntroStateId;
  readonly stepIndex: number;
  readonly complete: boolean;
  readonly skipped: boolean;
  readonly transitionCount: number;
  readonly history: readonly ShiftIntroStateId[];
}

export interface ShiftIntroSnapshot {
  readonly beat: ShiftIntroStateId;
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly code: string;
  readonly directive: string;
  readonly subtext: string;
  readonly expectedEvent: ShiftIntroAdvanceEvent | null;
  readonly targetOperator: ShiftIntroTargetOperator;
  readonly complete: boolean;
  readonly skipped: boolean;
  readonly transitionCount: number;
  readonly history: readonly ShiftIntroStateId[];
}

const TOTAL_PLAYABLE_STEPS = SHIFT_INTRO_STATES.length - 1;

export const SHIFT_INTRO_BEATS: Readonly<Record<ShiftIntroStateId, ShiftIntroBeat>> = Object.freeze({
  arrival_lift: Object.freeze({
    id: 'arrival_lift',
    index: 0,
    code: 'SHIFT-01 // A',
    directive: 'SHIFT CYCLE 01 // EXIT FREIGHT LIFT TO OUTPOST-04 CONCOURSE',
    subtext: 'LIFT SOLENOID SEALED — CLEAR THE PLATFORM THRESHOLD',
    expectedEvent: 'arrived',
    nextState: 'kroll_briefing',
    targetOperator: null,
  }),
  kroll_briefing: Object.freeze({
    id: 'kroll_briefing',
    index: 1,
    code: 'SHIFT-01 // B',
    directive: 'REPORT TO VESPER KROLL // ARCHIVE CONSOLE',
    subtext: 'COLLECT ZONE 01 TELEMETRY DOSSIER AND GATE CLEARANCE',
    expectedEvent: 'talked_kroll',
    nextState: 'gear_draw',
    targetOperator: 'telemetry_archivist',
  }),
  gear_draw: Object.freeze({
    id: 'gear_draw',
    index: 2,
    code: 'SHIFT-01 // C',
    directive: 'DRAW HARDWARE AT REQUISITION LOCKERS // EQUIP LOADOUT',
    subtext: 'VERIFY PRIMARY TOOLING WITH PELL HARGREAVE BEFORE TRANSIT',
    expectedEvent: 'equipped_or_drawn',
    nextState: 'gate_deploy',
    targetOperator: 'quartermaster',
  }),
  gate_deploy: Object.freeze({
    id: 'gate_deploy',
    index: 3,
    code: 'SHIFT-01 // D',
    directive: 'DEPLOY THROUGH CORRODED NOIR GATE // SUB-DECK 01',
    subtext: 'CROSS AIRLOCK THRESHOLD TO INITIATE AUTHORIZED SWEEP',
    expectedEvent: 'entered_gate',
    nextState: 'complete',
    targetOperator: null,
  }),
  complete: Object.freeze({
    id: 'complete',
    index: 4,
    code: 'SHIFT-01 // OK',
    directive: 'SHIFT CYCLE 01 ACTIVE // SWEEP AUTHORIZED',
    subtext: 'OUTPOST-04 INDUCTION LOGGED — PROCEED AT DISCRETION',
    expectedEvent: null,
    nextState: null,
    targetOperator: null,
  }),
});

Object.freeze(SHIFT_INTRO_STATES);
Object.freeze(SHIFT_INTRO_EVENTS);

function buildState(
  beat: ShiftIntroStateId,
  skipped: boolean,
  transitionCount: number,
  history: readonly ShiftIntroStateId[],
): ShiftIntroState {
  const beatSpec = SHIFT_INTRO_BEATS[beat];
  return Object.freeze({
    beat,
    stepIndex: beatSpec.index,
    complete: beat === 'complete',
    skipped,
    transitionCount,
    history: Object.freeze([...history]),
  });
}

/**
 * Creates a deterministic Shift Cycle 01 intro state machine.
 * Starts in `'arrival_lift'`, or directly in `'complete'` when `opts.skipIntro` is true.
 */
export function createShiftIntro(opts?: ShiftIntroOptions): ShiftIntroState {
  if (opts?.skipIntro) {
    return buildState('complete', true, 0, ['complete']);
  }
  return buildState('arrival_lift', false, 0, ['arrival_lift']);
}

/**
 * Advances the Shift Cycle 01 state machine deterministically for a single event.
 * Duplicate, out-of-order, or post-completion events are strict idempotent no-ops.
 */
export function advanceShiftIntro(state: ShiftIntroState, event: ShiftIntroEvent): ShiftIntroState {
  if (state.beat === 'complete') {
    return state;
  }

  if (event === 'skip') {
    return buildState('complete', true, state.transitionCount + 1, [...state.history, 'complete']);
  }

  const currentBeat = SHIFT_INTRO_BEATS[state.beat];
  if (currentBeat.expectedEvent !== event || currentBeat.nextState === null) {
    return state;
  }

  const nextBeat = currentBeat.nextState;
  return buildState(nextBeat, state.skipped, state.transitionCount + 1, [...state.history, nextBeat]);
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the current Shift Cycle 01 intro state.
 */
export function snapshotShiftIntro(state: ShiftIntroState): ShiftIntroSnapshot {
  const beatSpec = SHIFT_INTRO_BEATS[state.beat];
  return Object.freeze({
    beat: state.beat,
    stepIndex: state.stepIndex,
    totalSteps: TOTAL_PLAYABLE_STEPS,
    code: beatSpec.code,
    directive: beatSpec.directive,
    subtext: beatSpec.subtext,
    expectedEvent: beatSpec.expectedEvent,
    targetOperator: beatSpec.targetOperator,
    complete: state.complete,
    skipped: state.skipped,
    transitionCount: state.transitionCount,
    history: Object.freeze([...state.history]),
  });
}

/** Only a fresh corridor-to-Outpost-04 crossing starts guidance. Leaving retires unfinished hints. */
export function shiftTravel(state: ShiftIntroState, firstHub: boolean, fromCorridor: boolean) {
  if (firstHub && fromCorridor) return advanceShiftIntro(state, 'arrived');
  return advanceShiftIntro(state, state.beat === 'gate_deploy' ? 'entered_gate' : 'skip');
}

export function shiftGreeting(state: ShiftIntroState, station: string) {
  if (station === 'supervisor') return advanceShiftIntro(state, 'talked_kroll');
  // Pell points to the gate. Buying or equipping gear is optional.
  if (station === 'merchant') return advanceShiftIntro(state, 'equipped_or_drawn');
  return state;
}

/** A new character carries the first briefing history for this session only. */
export function shiftOnEntry(
  state: ShiftIntroState,
  hubDepth: number | null,
  highestOutpost: number,
  previousZone?: string,
) {
  if (hubDepth === 1 && highestOutpost === 0 && state.history.includes('kroll_briefing')) {
    return advanceShiftIntro(createShiftIntro(), 'arrived');
  }
  return shiftTravel(state, hubDepth === 0, previousZone === 'zone0_prologue');
}
