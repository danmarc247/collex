/**
 * Pure headless Prologue Onboarding Tutorial Zone state machine (`src/sim/systems/prologueOnboarding.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Models a tight ~90 s 4-beat onboarding corridor leading into Outpost-04 (`projection_sanctuary`):
 *   `'move' -> 'dash' -> 'combat' -> 'pickup_and_equip' -> 'enter_hub' -> 'complete'`
 */

import type { ItemSlot } from '../items';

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

export interface PrologueHostileSpawnSpec {
  readonly id: string;
  readonly role: 'drone';
  readonly level: 1;
  readonly affixCount: 0;
  readonly maxHp: number;
  readonly hexX: number;
  readonly hexZ: number;
}

export interface PrologueGuaranteedDropSpec {
  readonly id: string;
  readonly name: string;
  readonly slot: ItemSlot;
  readonly tier: 1;
  readonly rarity: 'Common';
  readonly affixCount: 0;
  readonly level: 1;
}

export interface PrologueCorridorSpec {
  readonly zoneId: 'prologue_corridor';
  readonly label: string;
  readonly widthHexes: 28;
  readonly heightHexes: 14;
  readonly targetDurationSeconds: 90;
  readonly moveThresholdMeters: 4;
  readonly dashRequiredCount: 1;
  readonly dropPoint: { readonly hexX: number; readonly hexZ: number };
  readonly seamPoint: { readonly hexX: number; readonly hexZ: number };
  readonly hostileSpawns: readonly [
    PrologueHostileSpawnSpec,
    PrologueHostileSpawnSpec,
    PrologueHostileSpawnSpec,
  ];
  readonly guaranteedDrop: PrologueGuaranteedDropSpec;
  readonly outpostGate: {
    readonly hexX: number;
    readonly hexZ: number;
    readonly targetHubId: 'projection_sanctuary';
    readonly targetHubLabel: 'Outpost-04';
  };
}

export const PROLOGUE_CORRIDOR_SPEC: PrologueCorridorSpec = Object.freeze({
  zoneId: 'prologue_corridor',
  label: 'PROLOGUE CORRIDOR // APPROACH TO OUTPOST-04',
  widthHexes: 28,
  heightHexes: 14,
  targetDurationSeconds: 90,
  moveThresholdMeters: PROLOGUE_MOVE_THRESHOLD_METERS,
  dashRequiredCount: PROLOGUE_DASH_REQUIRED_COUNT,
  dropPoint: Object.freeze({ hexX: 2, hexZ: 7 }),
  seamPoint: Object.freeze({ hexX: 9, hexZ: 7 }),
  hostileSpawns: Object.freeze([
    Object.freeze({
      id: 'prologue_drone_1',
      role: 'drone',
      level: 1,
      affixCount: 0,
      maxHp: 18,
      hexX: 14,
      hexZ: 5,
    }),
    Object.freeze({
      id: 'prologue_drone_2',
      role: 'drone',
      level: 1,
      affixCount: 0,
      maxHp: 18,
      hexX: 16,
      hexZ: 7,
    }),
    Object.freeze({
      id: 'prologue_drone_3',
      role: 'drone',
      level: 1,
      affixCount: 0,
      maxHp: 18,
      hexX: 18,
      hexZ: 9,
    }),
  ] as const),
  guaranteedDrop: Object.freeze({
    id: 'prologue_issue_baton',
    name: 'K-04 Issue Arc-Baton',
    slot: 'weapon',
    tier: 1,
    rarity: 'Common',
    affixCount: 0,
    level: 1,
  }),
  outpostGate: Object.freeze({
    hexX: 25,
    hexZ: 7,
    targetHubId: 'projection_sanctuary',
    targetHubLabel: 'Outpost-04',
  }),
});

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
});

const SKIPPED_PENDING_BRIEFING_STATE: PrologueState = Object.freeze({
  ...SKIPPED_INITIAL_STATE,
  firstHubBriefingComplete: false,
});

const PROMPT_MOVE: PrologueHudPrompt = Object.freeze({
  step: 'move',
  speaker: 'k04-internal',
  line: 'Chassis K-04 online. Signal trace points down-corridor toward Outpost-04.',
  objective: 'Walk 4.0 m down the corridor',
  gateOpen: false,
});

const PROMPT_DASH: PrologueHudPrompt = Object.freeze({
  step: 'dash',
  speaker: 'k04-internal',
  line: 'Actuators responsive. Clear the flooded seam.',
  objective: 'Trigger 1 dodge-dash',
  gateOpen: false,
});

const PROMPT_COMBAT: PrologueHudPrompt = Object.freeze({
  step: 'combat',
  speaker: 'k04-internal',
  line: 'Three perimeter drones blocking the conduit. Clear the path to Outpost-04.',
  objective: 'Defeat 3 perimeter drones',
  gateOpen: false,
});

const PROMPT_PICKUP: PrologueHudPrompt = Object.freeze({
  step: 'pickup_and_equip',
  speaker: 'k04-internal',
  line: 'Standard-issue hardware dropped. Recover and equip it before the checkpoint.',
  objective: 'Pick up Common sample item',
  gateOpen: false,
});

const PROMPT_EQUIP: PrologueHudPrompt = Object.freeze({
  step: 'pickup_and_equip',
  speaker: 'k04-internal',
  line: 'Standard-issue hardware dropped. Recover and equip it before the checkpoint.',
  objective: 'Equip Common sample item',
  gateOpen: false,
});

const PROMPT_ENTER_HUB: PrologueHudPrompt = Object.freeze({
  step: 'enter_hub',
  speaker: 'k04-internal',
  line: 'Loadout synced. Outpost-04 entry gate unsealed—step inside.',
  objective: 'Enter Outpost-04 Entry Gate',
  gateOpen: true,
});

const PROMPT_COMPLETE_PENDING_BRIEFING: PrologueHudPrompt = Object.freeze({
  step: 'complete',
  speaker: 'k04-internal',
  line: 'Outpost-04 airlock sealed. Report for Sector 1 briefing.',
  objective: 'Complete Outpost-04 Hub briefing',
  gateOpen: true,
});

const PROMPT_COMPLETE_UNLOCKED: PrologueHudPrompt = Object.freeze({
  step: 'complete',
  speaker: 'k04-internal',
  line: 'Briefing logged. Outpost-04 transit to Sector 1 Zone 1 unlocked.',
  objective: 'Deploy to Sector 1 Zone 1 (Corroded Noir)',
  gateOpen: true,
});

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
