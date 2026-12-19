/**
 * Pure simulation state machine and surface metadata for the Outpost-04
 * Locomotion & Footing Sprint Gate (`hub-act1-movement-and-dodge-course`).
 *
 * Zero Three.js, zero DOM, zero wall-clock timers, zero non-deterministic RNG.
 * Time advances strictly by deterministic 1/60 s simulation ticks.
 */

export const SPRINT_TICK_HZ = 60;
export const SPRINT_STEP_S = 1 / SPRINT_TICK_HZ;

export const TRACTION_SURFACES = ['concrete', 'wet_asphalt', 'cyan_paint', 'ferrofluid'] as const;
export type TractionSurfaceId = (typeof TRACTION_SURFACES)[number];

export type SurfaceFoleyKind = 'dry' | 'wet' | 'slick' | 'squelch';

export interface TractionSurfaceMeta {
  readonly id: TractionSurfaceId;
  readonly label: string;
  /** Top-speed multiplier while traversing this strip. */
  readonly speedMult: number;
  /** Acceleration multiplier while building velocity on this strip. */
  readonly accelMult: number;
  /** Deceleration multiplier when releasing input (`1.0` = zero-overshoot concrete stop). */
  readonly decelMult: number;
  /** Continuous momentum-preserving slide / drag factor in `[0, 1]`. */
  readonly dragFactor: number;
  /** Foley audio cue category emitted on footsteps across this strip. */
  readonly foley: SurfaceFoleyKind;
  /** Non-rendering semantic color tag (`0xRRGGBB`) for lane signage/HUD metadata. */
  readonly accentHex: number;
}

export const TRACTION_SURFACE_META: Readonly<Record<TractionSurfaceId, TractionSurfaceMeta>> = {
  concrete: {
    id: 'concrete',
    label: 'Dry Concrete',
    speedMult: 1.0,
    accelMult: 1.0,
    decelMult: 1.0,
    dragFactor: 0.0,
    foley: 'dry',
    accentHex: 0x8a8f96,
  },
  wet_asphalt: {
    id: 'wet_asphalt',
    label: 'Wet Asphalt',
    speedMult: 1.0,
    accelMult: 0.85,
    decelMult: 0.55,
    dragFactor: 0.08,
    foley: 'wet',
    accentHex: 0x2d3642,
  },
  cyan_paint: {
    id: 'cyan_paint',
    label: 'Cyan Industrial Paint',
    speedMult: 1.25,
    accelMult: 1.35,
    decelMult: 0.85,
    dragFactor: 0.02,
    foley: 'slick',
    accentHex: 0x00d8ff,
  },
  ferrofluid: {
    id: 'ferrofluid',
    label: 'Ochre Ferrofluid Spill',
    speedMult: 0.6,
    accelMult: 0.65,
    decelMult: 1.45,
    dragFactor: 0.35,
    foley: 'squelch',
    accentHex: 0xc87a19,
  },
};

export interface SprintZoneBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface TractionZone {
  readonly surface: TractionSurfaceId;
  readonly bounds: SprintZoneBounds;
  readonly meta: TractionSurfaceMeta;
}

export interface SprintGateConfig {
  readonly entryGate: SprintZoneBounds;
  readonly exitGate: SprintZoneBounds;
  /** Optional corridor boundary; stepping outside while `running` cancels the attempt. */
  readonly laneBounds: SprintZoneBounds | null;
  readonly zones: readonly TractionZone[];
}

export const DEFAULT_SPRINT_ZONES: readonly TractionZone[] = [
  {
    surface: 'concrete',
    bounds: { minX: 11, maxX: 16, minZ: 12, maxZ: 16 },
    meta: TRACTION_SURFACE_META.concrete,
  },
  {
    surface: 'wet_asphalt',
    bounds: { minX: 16, maxX: 21, minZ: 12, maxZ: 16 },
    meta: TRACTION_SURFACE_META.wet_asphalt,
  },
  {
    surface: 'cyan_paint',
    bounds: { minX: 21, maxX: 26, minZ: 12, maxZ: 16 },
    meta: TRACTION_SURFACE_META.cyan_paint,
  },
  {
    surface: 'ferrofluid',
    bounds: { minX: 26, maxX: 31, minZ: 12, maxZ: 16 },
    meta: TRACTION_SURFACE_META.ferrofluid,
  },
];

export const DEFAULT_SPRINT_GATE_CONFIG: SprintGateConfig = {
  entryGate: { minX: 10, maxX: 11.5, minZ: 12, maxZ: 16 },
  exitGate: { minX: 30.5, maxX: 32, minZ: 12, maxZ: 16 },
  laneBounds: { minX: 9.5, maxX: 32.5, minZ: 11.5, maxZ: 16.5 },
  zones: DEFAULT_SPRINT_ZONES,
};

export type SprintGatePhase = 'idle' | 'running' | 'finished';

export type SprintCancelReason = 'manual' | 'out_of_bounds' | 'reset';

export type SurfaceTickCounts = Readonly<Record<TractionSurfaceId, number>>;

export interface SprintGateState {
  readonly phase: SprintGatePhase;
  readonly tick: number;
  readonly startTick: number | null;
  readonly elapsedTicks: number;
  readonly lastRunTicks: number | null;
  readonly bestTicks: number | null;
  readonly runCount: number;
  readonly activeSurface: TractionSurfaceId | null;
  readonly surfaceTicks: SurfaceTickCounts;
  readonly ledDisplayText: string;
  readonly entryTriggered: boolean;
  readonly exitTriggered: boolean;
}

export type SprintGateEvent =
  | { readonly type: 'sprintStart'; readonly startTick: number }
  | {
      readonly type: 'sprintFinish';
      readonly elapsedTicks: number;
      readonly bestTicks: number;
      readonly isNewBest: boolean;
      readonly surfaceTicks: SurfaceTickCounts;
    }
  | {
      readonly type: 'sprintCancel';
      readonly reason: SprintCancelReason;
      readonly elapsedTicks: number;
    }
  | {
      readonly type: 'sprintBestUpdated';
      readonly previousBestTicks: number | null;
      readonly bestTicks: number;
    };

export interface SprintGateStepInput {
  readonly x: number;
  readonly z: number;
  /** Optional explicit reset request during this tick. */
  readonly reset?: boolean;
  /** Optional explicit cancel request during this tick. */
  readonly cancel?: boolean;
}

export interface SprintGateStepResult {
  readonly state: SprintGateState;
  readonly events: readonly SprintGateEvent[];
}

function emptySurfaceTicks(): SurfaceTickCounts {
  return {
    concrete: 0,
    wet_asphalt: 0,
    cyan_paint: 0,
    ferrofluid: 0,
  };
}

function sanitizeBestTicks(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.floor(value);
  return rounded > 0 ? rounded : null;
}

/** Deterministic LED board string for the wall display adjacent to the finish gate. */
export function formatSprintLedText(bestTicks: number | null): string {
  if (bestTicks === null) return 'BEST: --';
  const seconds = (bestTicks * SPRINT_STEP_S).toFixed(2);
  return `BEST: ${bestTicks}T (${seconds}s)`;
}

/** Checks whether `(x, z)` lies inside an axis-aligned zone bounding box (inclusive). */
export function containsPoint(bounds: SprintZoneBounds, x: number, z: number): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

/** Returns the traction surface zone covering `(x, z)`, or `null` outside the course. */
export function tractionSurfaceAt(zones: readonly TractionZone[], x: number, z: number): TractionZone | null {
  for (const zone of zones) {
    if (containsPoint(zone.bounds, x, z)) return zone;
  }
  return null;
}

/** Returns the traction surface metadata at `(x, z)`, or `null` outside all strips. */
export function tractionMetaAt(
  x: number,
  z: number,
  config: SprintGateConfig = DEFAULT_SPRINT_GATE_CONFIG,
): TractionSurfaceMeta | null {
  return tractionSurfaceAt(config.zones, x, z)?.meta ?? null;
}

/** Creates a fresh deterministic sprint gate state, optionally seeded with a persisted best tick record. */
export function createSprintGate(initialBestTicks: number | null = null): SprintGateState {
  const bestTicks = sanitizeBestTicks(initialBestTicks);
  return {
    phase: 'idle',
    tick: 0,
    startTick: null,
    elapsedTicks: 0,
    lastRunTicks: null,
    bestTicks,
    runCount: 0,
    activeSurface: null,
    surfaceTicks: emptySurfaceTicks(),
    ledDisplayText: formatSprintLedText(bestTicks),
    entryTriggered: false,
    exitTriggered: false,
  };
}

/** Explicitly starts a sprint run from `'idle'` or `'finished'` (no-op if already `'running'`). */
export function startSprintGate(state: SprintGateState): SprintGateStepResult {
  if (state.phase === 'running') {
    return { state, events: [] };
  }
  const next: SprintGateState = {
    ...state,
    phase: 'running',
    startTick: state.tick,
    elapsedTicks: 0,
    activeSurface: null,
    surfaceTicks: emptySurfaceTicks(),
    entryTriggered: true,
    exitTriggered: false,
  };
  return {
    state: next,
    events: [{ type: 'sprintStart', startTick: state.tick }],
  };
}

/** Explicitly finishes an active `'running'` sprint run and updates the best-tick record if beaten. */
export function finishSprintGate(state: SprintGateState): SprintGateStepResult {
  if (state.phase !== 'running') {
    return { state, events: [] };
  }
  const finalTicks = Math.max(1, state.elapsedTicks);
  const previousBest = state.bestTicks;
  const isNewBest = previousBest === null || finalTicks < previousBest;
  const bestTicks = isNewBest ? finalTicks : previousBest;
  const events: SprintGateEvent[] = [];
  if (isNewBest) {
    events.push({
      type: 'sprintBestUpdated',
      previousBestTicks: previousBest,
      bestTicks,
    });
  }
  events.push({
    type: 'sprintFinish',
    elapsedTicks: finalTicks,
    bestTicks,
    isNewBest,
    surfaceTicks: state.surfaceTicks,
  });
  const next: SprintGateState = {
    ...state,
    phase: 'finished',
    elapsedTicks: finalTicks,
    lastRunTicks: finalTicks,
    bestTicks,
    runCount: state.runCount + 1,
    ledDisplayText: formatSprintLedText(bestTicks),
    exitTriggered: true,
  };
  return { state: next, events };
}

/** Cancels an active `'running'` sprint (or returns `'finished'`/`'idle'` cleanly to `'idle'`). */
export function cancelSprintGate(
  state: SprintGateState,
  reason: SprintCancelReason = 'manual',
): SprintGateStepResult {
  const wasRunning = state.phase === 'running';
  const priorElapsed = state.elapsedTicks;
  const next: SprintGateState = {
    ...state,
    phase: 'idle',
    startTick: null,
    elapsedTicks: 0,
    activeSurface: null,
    surfaceTicks: emptySurfaceTicks(),
    entryTriggered: false,
    exitTriggered: false,
  };
  const events: SprintGateEvent[] = wasRunning
    ? [{ type: 'sprintCancel', reason, elapsedTicks: priorElapsed }]
    : [];
  return { state: next, events };
}

/**
 * Resets the sprint gate back to `'idle'`. Preserves `bestTicks`, `lastRunTicks`, and `runCount`
 * by default; pass `{ preserveBest: false }` for a complete clear.
 */
export function resetSprintGate(
  state: SprintGateState,
  options: { readonly preserveBest?: boolean } = {},
): SprintGateStepResult {
  const preserveBest = options.preserveBest ?? true;
  if (!preserveBest) {
    const events: SprintGateEvent[] =
      state.phase === 'running'
        ? [{ type: 'sprintCancel', reason: 'reset', elapsedTicks: state.elapsedTicks }]
        : [];
    return {
      state: {
        ...createSprintGate(null),
        tick: state.tick,
      },
      events,
    };
  }
  return cancelSprintGate(state, 'reset');
}

/**
 * Advances the sprint gate by one deterministic fixed simulation tick (`1/60 s`).
 */
export function stepSprintGate(
  state: SprintGateState,
  input: SprintGateStepInput,
  config: SprintGateConfig = DEFAULT_SPRINT_GATE_CONFIG,
): SprintGateStepResult {
  if (input.reset) {
    const resetRes = resetSprintGate({ ...state, tick: state.tick + 1 });
    return resetRes;
  }
  if (input.cancel) {
    const cancelRes = cancelSprintGate({ ...state, tick: state.tick + 1 }, 'manual');
    return cancelRes;
  }

  const nextTick = state.tick + 1;
  const inEntry = containsPoint(config.entryGate, input.x, input.z);
  const inExit = containsPoint(config.exitGate, input.x, input.z);
  const surfaceZone = tractionSurfaceAt(config.zones, input.x, input.z);
  const activeSurface = surfaceZone?.surface ?? null;

  if (state.phase === 'idle' || state.phase === 'finished') {
    const canTriggerEntry = inEntry && !state.entryTriggered;
    if (canTriggerEntry) {
      const started = startSprintGate({
        ...state,
        tick: nextTick,
        activeSurface,
      });
      return {
        state: {
          ...started.state,
          activeSurface,
          exitTriggered: inExit,
        },
        events: started.events,
      };
    }

    return {
      state: {
        ...state,
        tick: nextTick,
        activeSurface,
        entryTriggered: inEntry,
        exitTriggered: inExit,
      },
      events: [],
    };
  }

  // Phase === 'running'
  const nextElapsed = state.elapsedTicks + 1;
  const nextSurfaceTicks: Record<TractionSurfaceId, number> = { ...state.surfaceTicks };
  if (activeSurface !== null) {
    nextSurfaceTicks[activeSurface] += 1;
  }

  if (inExit && !state.exitTriggered) {
    return finishSprintGate({
      ...state,
      tick: nextTick,
      elapsedTicks: nextElapsed,
      activeSurface,
      surfaceTicks: nextSurfaceTicks,
      entryTriggered: inEntry,
      exitTriggered: true,
    });
  }

  if (config.laneBounds !== null && !containsPoint(config.laneBounds, input.x, input.z)) {
    return cancelSprintGate(
      {
        ...state,
        tick: nextTick,
        elapsedTicks: nextElapsed,
        activeSurface,
        surfaceTicks: nextSurfaceTicks,
      },
      'out_of_bounds',
    );
  }

  return {
    state: {
      ...state,
      tick: nextTick,
      elapsedTicks: nextElapsed,
      activeSurface,
      surfaceTicks: nextSurfaceTicks,
      entryTriggered: inEntry,
      exitTriggered: inExit,
    },
    events: [],
  };
}
