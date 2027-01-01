/**
 * Pure simulation Sector III Gallery & Optic combat zones:
 * - `bloom_gallery`: deterministic flora-optic refractive foliage, bio-luminescent canopy arches,
 *   and bloom optic color grading metadata.
 * - `triptych_monolith`: three massive alignment monoliths and synchronized light-wall gate
 *   open/close state machine.
 * - `polarized_prism`: mirror-floor reflective PBR physics spec (`roughness: 0.05`, `metalness: 0.95`)
 *   and optic zone color grading metadata.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import { createRng, deriveSeed } from '../../core';
import { round3 } from '../../math/rounding';
import { type OpticColorGrading, TRIPTYCH_MONOLITH_COLOR_GRADING } from './galleryLayout';

export {
  BLOOM_GALLERY_COLOR_GRADING,
  type BloomGalleryLayout,
  type BloomGalleryLayoutOptions,
  type CanopyArchNode,
  FLORA_OPTIC_KINDS,
  type FloraOpticKind,
  type FloraOpticNode,
  generateBloomGalleryLayout,
  MIRROR_FLOOR_PHYSICS,
  type MirrorFloorPhysicsSpec,
  OPTIC_ZONE_SPECS,
  type OpticColorGrading,
  type OpticZoneSpec,
  POLARIZED_PRISM_COLOR_GRADING,
  TRIPTYCH_MONOLITH_COLOR_GRADING,
} from './galleryLayout';

// ============================================================================
// 2. TRIPTYCH MONOLITH — Alignment Monoliths & Synchronized Light-Wall Gate
// ============================================================================

export const TRIPTYCH_MONOLITH_IDS = ['left_panel', 'center_panel', 'right_panel'] as const;
export type MonolithPanelId = (typeof TRIPTYCH_MONOLITH_IDS)[number];

export type LightWallGateStatus = 'closed' | 'synchronizing' | 'open';

export interface TriptychMonolithState {
  readonly id: MonolithPanelId;
  readonly sequenceIndex: 0 | 1 | 2;
  readonly x: number;
  readonly z: number;
  readonly interactionRadius: number;
  readonly aligned: boolean;
  readonly activatedAtTick: number | null;
  readonly pulseIntensity: number;
}

export interface LightWallGateState {
  readonly id: string;
  readonly status: LightWallGateStatus;
  readonly blocksPath: boolean;
  readonly openProgress: number;
  readonly syncTicksRemaining: number;
  readonly autoCloseTicksRemaining: number | null;
}

export type TriptychEvent =
  | {
      readonly type: 'monolithAligned';
      readonly monolithId: MonolithPanelId;
      readonly sequenceStep: number;
      readonly tick: number;
    }
  | {
      readonly type: 'monolithSequenceReset';
      readonly attemptedMonolithId: MonolithPanelId;
      readonly expectedMonolithId: MonolithPanelId;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallSyncStarted';
      readonly gateId: string;
      readonly syncTicks: number;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallOpened';
      readonly gateId: string;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallClosed';
      readonly gateId: string;
      readonly tick: number;
    };

export interface CreateTriptychOptions {
  readonly gateId?: string;
  readonly syncDurationTicks?: number;
  readonly autoCloseTicks?: number | null;
  readonly shuffleSequence?: boolean;
  /** World positions of the monoliths, replacing the zone's own arena coordinates. */
  readonly positions?: Readonly<Record<MonolithPanelId, readonly [number, number]>>;
}

export interface TriptychMonolithZoneState {
  readonly zoneId: 'triptych_monolith';
  readonly seed: number;
  readonly tick: number;
  readonly colorGrading: OpticColorGrading;
  readonly requiredSequence: readonly MonolithPanelId[];
  readonly nextSequenceIndex: number;
  readonly monoliths: readonly TriptychMonolithState[];
  readonly gate: LightWallGateState;
  readonly syncDurationTicks: number;
  readonly autoCloseTicks: number | null;
}

export interface TriptychTransitionResult {
  readonly state: TriptychMonolithZoneState;
  readonly events: readonly TriptychEvent[];
  readonly gateOpened: boolean;
}

const DEFAULT_MONOLITH_COORDS: Readonly<Record<MonolithPanelId, readonly [number, number]>> = Object.freeze({
  left_panel: Object.freeze([12, 16] as const),
  center_panel: Object.freeze([22, 12] as const),
  right_panel: Object.freeze([32, 16] as const),
});

/**
 * Initializes `triptych_monolith` alignment monoliths and closed light-wall gate state.
 */
export function createTriptychMonolithState(
  seed: number,
  options: CreateTriptychOptions = {},
): TriptychMonolithZoneState {
  const gateId = options.gateId ?? 'triptych_light_wall_gate_1';
  const syncDurationTicks = Math.max(0, Math.floor(options.syncDurationTicks ?? 0));
  const autoCloseTicks =
    options.autoCloseTicks !== undefined && options.autoCloseTicks !== null
      ? Math.max(1, Math.floor(options.autoCloseTicks))
      : null;

  const sequence: MonolithPanelId[] = [...TRIPTYCH_MONOLITH_IDS];
  if (options.shuffleSequence === true) {
    const rng = createRng(deriveSeed(seed, 'triptych_monolith:sequence'));
    rng.shuffle(sequence);
  }

  const monoliths: TriptychMonolithState[] = TRIPTYCH_MONOLITH_IDS.map((id) => {
    const coords = options.positions?.[id] ?? DEFAULT_MONOLITH_COORDS[id];
    const seqIdx = sequence.indexOf(id) as 0 | 1 | 2;
    return {
      id,
      sequenceIndex: seqIdx,
      x: coords[0],
      z: coords[1],
      interactionRadius: 3.0,
      aligned: false,
      activatedAtTick: null,
      pulseIntensity: 0.25,
    };
  });

  return {
    zoneId: 'triptych_monolith',
    seed: seed | 0,
    tick: 0,
    colorGrading: TRIPTYCH_MONOLITH_COLOR_GRADING,
    requiredSequence: sequence,
    nextSequenceIndex: 0,
    monoliths,
    gate: {
      id: gateId,
      status: 'closed',
      blocksPath: true,
      openProgress: 0,
      syncTicksRemaining: 0,
      autoCloseTicksRemaining: null,
    },
    syncDurationTicks,
    autoCloseTicks,
  };
}

/**
 * Activates one of the three alignment monoliths in `triptych_monolith`.
 * - Correct sequence order aligns the monolith and advances progress.
 * - Completing all three monoliths in sequence opens the synchronized light-wall gate
 *   (immediately if `syncDurationTicks === 0`, or after `syncDurationTicks` fixed steps)
 *   and emits a `lightWallOpened` transition success event.
 * - Out-of-order activation resets all monoliths and emits `monolithSequenceReset`.
 */
export function activateTriptychMonolith(
  state: TriptychMonolithZoneState,
  monolithId: MonolithPanelId,
): TriptychTransitionResult {
  if (state.gate.status === 'open' || state.gate.status === 'synchronizing') {
    return { state, events: [], gateOpened: false };
  }

  const expectedId = state.requiredSequence[state.nextSequenceIndex];
  if (!expectedId) {
    return { state, events: [], gateOpened: false };
  }

  if (monolithId !== expectedId) {
    const resetMonoliths = state.monoliths.map((m) => ({
      ...m,
      aligned: false,
      activatedAtTick: null,
      pulseIntensity: 0.25,
    }));
    return {
      state: {
        ...state,
        nextSequenceIndex: 0,
        monoliths: resetMonoliths,
      },
      events: [
        {
          type: 'monolithSequenceReset',
          attemptedMonolithId: monolithId,
          expectedMonolithId: expectedId,
          tick: state.tick,
        },
      ],
      gateOpened: false,
    };
  }

  const nextIndex = state.nextSequenceIndex + 1;
  const updatedMonoliths = state.monoliths.map((m) =>
    m.id === monolithId
      ? {
          ...m,
          aligned: true,
          activatedAtTick: state.tick,
          pulseIntensity: 1.0,
        }
      : m,
  );

  const events: TriptychEvent[] = [
    {
      type: 'monolithAligned',
      monolithId,
      sequenceStep: nextIndex,
      tick: state.tick,
    },
  ];

  if (nextIndex < state.requiredSequence.length) {
    return {
      state: {
        ...state,
        nextSequenceIndex: nextIndex,
        monoliths: updatedMonoliths,
      },
      events,
      gateOpened: false,
    };
  }

  // All 3 monoliths aligned in correct sequence
  if (state.syncDurationTicks === 0) {
    events.push({
      type: 'lightWallOpened',
      gateId: state.gate.id,
      tick: state.tick,
    });
    return {
      state: {
        ...state,
        nextSequenceIndex: nextIndex,
        monoliths: updatedMonoliths,
        gate: {
          ...state.gate,
          status: 'open',
          blocksPath: false,
          openProgress: 1,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: state.autoCloseTicks,
        },
      },
      events,
      gateOpened: true,
    };
  }

  events.push({
    type: 'lightWallSyncStarted',
    gateId: state.gate.id,
    syncTicks: state.syncDurationTicks,
    tick: state.tick,
  });

  return {
    state: {
      ...state,
      nextSequenceIndex: nextIndex,
      monoliths: updatedMonoliths,
      gate: {
        ...state.gate,
        status: 'synchronizing',
        blocksPath: true,
        openProgress: 0,
        syncTicksRemaining: state.syncDurationTicks,
        autoCloseTicksRemaining: null,
      },
    },
    events,
    gateOpened: false,
  };
}

/**
 * Advances `triptych_monolith` light-wall synchronization and auto-close timers
 * deterministically in fixed 1/60 s steps.
 */
export function stepTriptychMonolithState(
  state: TriptychMonolithZoneState,
  steps = 1,
): TriptychTransitionResult {
  const count = Math.max(0, Math.floor(steps));
  if (count === 0) {
    return { state, events: [], gateOpened: false };
  }

  let current = state;
  const allEvents: TriptychEvent[] = [];
  let gateOpened = false;

  for (let i = 0; i < count; i++) {
    const nextTick = current.tick + 1;
    let nextGate = current.gate;
    let nextMonoliths = current.monoliths;
    let nextSeqIdx = current.nextSequenceIndex;

    if (nextGate.status === 'synchronizing') {
      const remaining = Math.max(0, nextGate.syncTicksRemaining - 1);
      if (remaining === 0) {
        nextGate = {
          ...nextGate,
          status: 'open',
          blocksPath: false,
          openProgress: 1,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: current.autoCloseTicks,
        };
        allEvents.push({
          type: 'lightWallOpened',
          gateId: nextGate.id,
          tick: nextTick,
        });
        gateOpened = true;
      } else {
        const progress =
          current.syncDurationTicks > 0 ? round3(1 - remaining / current.syncDurationTicks) : 1;
        nextGate = {
          ...nextGate,
          syncTicksRemaining: remaining,
          openProgress: progress,
        };
      }
    } else if (nextGate.status === 'open' && nextGate.autoCloseTicksRemaining !== null) {
      const remaining = Math.max(0, nextGate.autoCloseTicksRemaining - 1);
      if (remaining === 0) {
        nextGate = {
          ...nextGate,
          status: 'closed',
          blocksPath: true,
          openProgress: 0,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: null,
        };
        nextSeqIdx = 0;
        nextMonoliths = current.monoliths.map((m) => ({
          ...m,
          aligned: false,
          activatedAtTick: null,
          pulseIntensity: 0.25,
        }));
        allEvents.push({
          type: 'lightWallClosed',
          gateId: nextGate.id,
          tick: nextTick,
        });
      } else {
        nextGate = {
          ...nextGate,
          autoCloseTicksRemaining: remaining,
        };
      }
    }

    current = {
      ...current,
      tick: nextTick,
      nextSequenceIndex: nextSeqIdx,
      monoliths: nextMonoliths,
      gate: nextGate,
    };
  }

  return {
    state: current,
    events: allEvents,
    gateOpened,
  };
}
