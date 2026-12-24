/**
 * Pure headless Prologue Onboarding Tutorial Zone state machine (`src/sim/systems/prologueOnboarding.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Models the onboarding corridor leading into Outpost-04 (`projection_sanctuary`):
 *   `'move' -> 'dash' -> 'combat' -> 'pickup_and_equip' -> 'enter_hub' -> 'complete'`
 */

export const PROLOGUE_STEPS = [
  'move',
  'dash',
  'combat',
  'pickup_and_equip',
  'enter_hub',
  'complete',
] as const;

export type PrologueStep = (typeof PROLOGUE_STEPS)[number];

export const PROLOGUE_TARGET_HOSTILES = 3;
export const PROLOGUE_MOVE_THRESHOLD_METERS = 4.0;
export const PROLOGUE_DASH_REQUIRED_COUNT = 1;

export interface PrologueState {
  readonly step: PrologueStep;
  readonly distanceMovedMeters: number;
  readonly dashesTriggered: number;
  readonly hostilesDefeated: number;
  readonly sampleItemSpawned: boolean;
  readonly sampleItemPickedUp: boolean;
  readonly sampleItemEquipped: boolean;
  readonly outpostGateOpen: boolean;
  readonly prologueCompleted: boolean;
  readonly firstHubBriefingComplete: boolean;
  /** Item id of the guaranteed drop once it has spawned; pickup and equip count only for this item. */
  readonly guaranteedItemId: number | null;
  /** Places of the way reached since the last start: 1 dash seam, 2 encounter bay, 3 exit bay. */
  readonly placesReached: number;
}

export interface CreatePrologueOptions {
  /** When true (e.g. `?test=1` or returning save), start completed. */
  readonly skipPrologue?: boolean;
  /** Optional override for whether the first Outpost-04 briefing is already complete. */
  readonly firstHubBriefingComplete?: boolean;
}

export type PrologueEvent =
  | { readonly type: 'move'; readonly distanceMeters: number }
  | { readonly type: 'dash'; readonly count?: number }
  | { readonly type: 'defeat_hostile'; readonly count?: number }
  | { readonly type: 'pickup_item' }
  | { readonly type: 'equip_item' }
  | { readonly type: 'enter_hub' }
  | { readonly type: 'complete_hub_briefing' };

export interface PrologueHudPrompt {
  readonly step: PrologueStep;
  readonly speaker: 'k04-internal';
  readonly line: string;
  readonly objective: string;
  readonly gateOpen: boolean;
}

const DEFAULT_INITIAL_STATE: PrologueState = Object.freeze({
  step: 'move',
  distanceMovedMeters: 0,
  dashesTriggered: 0,
  hostilesDefeated: 0,
  sampleItemSpawned: false,
  sampleItemPickedUp: false,
  sampleItemEquipped: false,
  outpostGateOpen: false,
  prologueCompleted: false,
  firstHubBriefingComplete: false,
  guaranteedItemId: null,
  placesReached: 0,
});

const SKIPPED_INITIAL_STATE: PrologueState = Object.freeze({
  step: 'complete',
  distanceMovedMeters: PROLOGUE_MOVE_THRESHOLD_METERS,
  dashesTriggered: PROLOGUE_DASH_REQUIRED_COUNT,
  hostilesDefeated: PROLOGUE_TARGET_HOSTILES,
  sampleItemSpawned: true,
  sampleItemPickedUp: true,
  sampleItemEquipped: true,
  outpostGateOpen: true,
  prologueCompleted: true,
  firstHubBriefingComplete: true,
  guaranteedItemId: null,
  placesReached: 0,
});

const SKIPPED_PENDING_BRIEFING_STATE: PrologueState = Object.freeze({
  ...SKIPPED_INITIAL_STATE,
  firstHubBriefingComplete: false,
});

const PROMPT_MOVE: PrologueHudPrompt = Object.freeze({
  step: 'move',
  speaker: 'k04-internal',
  line: "I'm up. There's a signal at the far end of this corridor. Outpost-04, if it's still there.",
  objective: 'Walk 4.0 m down the corridor',
  gateOpen: false,
});

const PROMPT_DASH: PrologueHudPrompt = Object.freeze({
  step: 'dash',
  speaker: 'k04-internal',
  line: "Legs work. I'd rather not stand in that water. One quick push and I'm over.",
  objective: 'Trigger 1 dodge-dash',
  gateOpen: false,
});

const PROMPT_COMBAT: PrologueHudPrompt = Object.freeze({
  step: 'combat',
  speaker: 'k04-internal',
  line: "Three drones, and they're in the way. They used to let me through.",
  objective: 'Defeat 3 perimeter drones',
  gateOpen: false,
});

const PROMPT_PICKUP: PrologueHudPrompt = Object.freeze({
  step: 'pickup_and_equip',
  speaker: 'k04-internal',
  line: "One of them was carrying something. It's not much, but it beats walking in with nothing.",
  objective: 'Pick up Common sample item',
  gateOpen: false,
});

const PROMPT_EQUIP: PrologueHudPrompt = Object.freeze({
  step: 'pickup_and_equip',
  speaker: 'k04-internal',
  line: "One of them was carrying something. It's not much, but it beats walking in with nothing.",
  objective: 'Equip Common sample item',
  gateOpen: false,
});

const PROMPT_ENTER_HUB: PrologueHudPrompt = Object.freeze({
  step: 'enter_hub',
  speaker: 'k04-internal',
  line: "That fits. The gate's open, and somebody has left a light on.",
  objective: 'Enter Outpost-04 Entry Gate',
  gateOpen: true,
});

const PROMPT_COMPLETE_PENDING_BRIEFING: PrologueHudPrompt = Object.freeze({
  step: 'complete',
  speaker: 'k04-internal',
  line: "I'm in. It's warmer here. Someone will want to talk to me first.",
  objective: 'Complete Outpost-04 Hub briefing',
  gateOpen: true,
});

const PROMPT_COMPLETE_UNLOCKED: PrologueHudPrompt = Object.freeze({
  step: 'complete',
  speaker: 'k04-internal',
  line: "I know where I'm going now. The lift to the first zone is running.",
  objective: 'Deploy to Sector 1 Zone 1 (Corroded Noir)',
  gateOpen: true,
});

const ROUTE_LINE = 'Signal trace holds. Keep to the lit markers.';
const ROUTE_PROMPTS = Object.freeze({
  dash: Object.freeze({ ...PROMPT_DASH, line: ROUTE_LINE, objective: 'Follow the markers' }),
  combat: Object.freeze({ ...PROMPT_COMBAT, line: ROUTE_LINE, objective: 'Follow the markers' }),
  enter_hub: Object.freeze({ ...PROMPT_ENTER_HUB, line: ROUTE_LINE, objective: 'Follow the markers' }),
});

const PLACE_OF_STEP: Partial<Record<PrologueStep, number>> = { dash: 1, combat: 2, enter_hub: 3 };

/** True while the player is on the way to the place where the current step happens. */
export function isOnPrologueRoute(state: Pick<PrologueState, 'step' | 'placesReached'>): boolean {
  return state.placesReached < (PLACE_OF_STEP[state.step] ?? 0);
}

/** Creates the initial pure Prologue onboarding state. */
export function createPrologueState(options?: CreatePrologueOptions): PrologueState {
  if (options?.skipPrologue) {
    return options.firstHubBriefingComplete === false
      ? SKIPPED_PENDING_BRIEFING_STATE
      : SKIPPED_INITIAL_STATE;
  }
  return DEFAULT_INITIAL_STATE;
}

/**
 * Advances the Prologue state machine deterministically for a single event.
 * Out-of-order, duplicate, or invalid events return the exact prior state reference (zero-alloc).
 */
export function advancePrologue(state: PrologueState, event: PrologueEvent): PrologueState {
  switch (event.type) {
    case 'move': {
      if (state.step !== 'move') return state;
      if (!Number.isFinite(event.distanceMeters) || event.distanceMeters <= state.distanceMovedMeters) {
        return state;
      }
      const nextDist = Math.min(PROLOGUE_MOVE_THRESHOLD_METERS, event.distanceMeters);
      const reached = event.distanceMeters >= PROLOGUE_MOVE_THRESHOLD_METERS;
      if (nextDist === state.distanceMovedMeters && !reached) return state;
      return {
        ...state,
        distanceMovedMeters: reached ? PROLOGUE_MOVE_THRESHOLD_METERS : nextDist,
        step: reached ? 'dash' : 'move',
      };
    }

    case 'dash': {
      if (state.step !== 'dash') return state;
      const count = event.count ?? 1;
      if (!Number.isFinite(count) || count <= 0) return state;
      const nextDashes = Math.min(PROLOGUE_DASH_REQUIRED_COUNT, state.dashesTriggered + Math.floor(count));
      if (nextDashes === state.dashesTriggered) return state;
      return {
        ...state,
        dashesTriggered: nextDashes,
        step: nextDashes >= PROLOGUE_DASH_REQUIRED_COUNT ? 'combat' : 'dash',
      };
    }

    case 'defeat_hostile': {
      // Kills count in every step up to combat: a player who fights first must still get the drop.
      if (state.step !== 'move' && state.step !== 'dash' && state.step !== 'combat') return state;
      const count = event.count ?? 1;
      if (!Number.isFinite(count) || count <= 0) return state;
      const nextDefeated = Math.min(PROLOGUE_TARGET_HOSTILES, state.hostilesDefeated + Math.floor(count));
      if (nextDefeated === state.hostilesDefeated) return state;
      const cleared = nextDefeated >= PROLOGUE_TARGET_HOSTILES;
      return {
        ...state,
        hostilesDefeated: nextDefeated,
        sampleItemSpawned: cleared,
        step: cleared ? 'pickup_and_equip' : state.step,
      };
    }

    case 'pickup_item': {
      if (state.step !== 'pickup_and_equip' || !state.sampleItemSpawned || state.sampleItemPickedUp) {
        return state;
      }
      return {
        ...state,
        sampleItemPickedUp: true,
      };
    }

    case 'equip_item': {
      if (state.step !== 'pickup_and_equip' || !state.sampleItemPickedUp || state.sampleItemEquipped) {
        return state;
      }
      return {
        ...state,
        sampleItemEquipped: true,
        outpostGateOpen: true,
        step: 'enter_hub',
      };
    }

    case 'enter_hub': {
      if (state.step !== 'enter_hub' || !state.outpostGateOpen) return state;
      return {
        ...state,
        prologueCompleted: true,
        step: 'complete',
      };
    }

    case 'complete_hub_briefing': {
      if (!state.prologueCompleted || state.firstHubBriefingComplete) return state;
      return {
        ...state,
        firstHubBriefingComplete: true,
      };
    }
  }
}

/** Returns true only once both the Prologue corridor and first Outpost-04 briefing are complete. */
export function isZone1UnlockedByPrologue(state: PrologueState): boolean {
  return state.prologueCompleted && state.firstHubBriefingComplete;
}

/** Returns a pre-allocated frozen HUD prompt for the current Prologue step (zero-alloc). */
export function getPrologueHudPrompt(state: PrologueState): PrologueHudPrompt {
  if (isOnPrologueRoute(state)) return ROUTE_PROMPTS[state.step as keyof typeof ROUTE_PROMPTS];
  switch (state.step) {
    case 'move':
      return PROMPT_MOVE;
    case 'dash':
      return PROMPT_DASH;
    case 'combat':
      return PROMPT_COMBAT;
    case 'pickup_and_equip':
      return state.sampleItemPickedUp ? PROMPT_EQUIP : PROMPT_PICKUP;
    case 'enter_hub':
      return PROMPT_ENTER_HUB;
    case 'complete':
      return state.firstHubBriefingComplete ? PROMPT_COMPLETE_UNLOCKED : PROMPT_COMPLETE_PENDING_BRIEFING;
  }
}
