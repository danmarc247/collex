/**
 * Pure headless Sector 2 Zone Progression, Canonical Fixed Levels (Lv 7 / 9 / 11),
 * Fixed 3 / 4 / 5 Floor Descent, Extract Checkpoints, Death Reset, 120-Step Boss Summon,
 * and Outpost III (`hub_gallery`) Pre-Exit Lore Gate (`src/sim/systems/sector2Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sectorProgress.ts` conventions for Sector II (`hub_foundry`):
 * `sodium_lightbox` (3 floors, Lv 7) -> `ferrofluid_forge` (4 floors, Lv 9) -> `amber_dew` (5 floors, Lv 11).
 */

import { z } from 'zod';
import type { HubId } from '../level/hubs/types';
import { BOSS_LEVEL_DELTA } from './enemyLevelScaling';
import {
  BOSS_SUMMON_TELEGRAPH_STEPS,
  type HostileTrackingInput,
  type OnLocalBossDefeatedOptions,
  type WalkableTileCandidate,
  type WorldPoint,
} from './sectorClearance';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  createSectorFloorDescent,
  type DescendToNextFloorOptions,
  descendToNextFloor,
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  type SectorFloorDescentEvent,
  type SectorFloorDescentState,
  stepSectorFloorDescent,
} from './sectorFloorDescent';
import {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  ZoneClearanceStatusSchema,
  type ZoneProgress,
} from './sectorProgress';

export {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
};

export const OUTPOST_3_HUB_ID: HubId = 'hub_gallery';

export const SECTOR2_ZONE_IDS = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;
export type Sector2ZoneId = (typeof SECTOR2_ZONE_IDS)[number];

export const OUTPOST3_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost3GateState = (typeof OUTPOST3_GATE_STATES)[number];

export const OUTPOST3_AWAITING_EXIT_LORE_PROMPT =
  'Complete Outpost II transit authorization & foundry telemetry seal before departing to Outpost III.';

export const SECTOR2_ZONE_MAX_FLOORS: Readonly<Record<Sector2ZoneId, number>> = Object.freeze({
  sodium_lightbox: 3,
  ferrofluid_forge: 4,
  amber_dew: 5,
});

export const SECTOR2_FIXED_ZONE_LEVELS: Readonly<Record<Sector2ZoneId, number>> = Object.freeze({
  sodium_lightbox: 7,
  ferrofluid_forge: 9,
  amber_dew: 11,
});

export const SECTOR2_ZONE_LABELS: Readonly<Record<Sector2ZoneId, string>> = Object.freeze({
  sodium_lightbox: 'SODIUM LIGHTBOX',
  ferrofluid_forge: 'FERROFLUID FORGE',
  amber_dew: 'AMBER DEW',
});

export type Sector2ZoneBossId = 'monolith_arbiter' | 'copper_oxide_king' | 'amber_hydra';

export interface Sector2ZoneSpec {
  readonly zoneId: Sector2ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export const SECTOR2_ZONE_SPECS: Readonly<Record<Sector2ZoneId, Sector2ZoneSpec>> = Object.freeze({
  sodium_lightbox: Object.freeze({
    zoneId: 'sodium_lightbox',
    label: SECTOR2_ZONE_LABELS.sodium_lightbox,
    campaignZoneNumber: 4,
    floors: SECTOR2_ZONE_MAX_FLOORS.sodium_lightbox,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.sodium_lightbox,
    bossId: 'monolith_arbiter',
    bossName: 'MONOLITH ARBITER',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.sodium_lightbox + BOSS_LEVEL_DELTA,
  }),
  ferrofluid_forge: Object.freeze({
    zoneId: 'ferrofluid_forge',
    label: SECTOR2_ZONE_LABELS.ferrofluid_forge,
    campaignZoneNumber: 5,
    floors: SECTOR2_ZONE_MAX_FLOORS.ferrofluid_forge,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.ferrofluid_forge,
    bossId: 'copper_oxide_king',
    bossName: 'COPPER-OXIDE PRIME',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.ferrofluid_forge + BOSS_LEVEL_DELTA,
  }),
  amber_dew: Object.freeze({
    zoneId: 'amber_dew',
    label: SECTOR2_ZONE_LABELS.amber_dew,
    campaignZoneNumber: 6,
    floors: SECTOR2_ZONE_MAX_FLOORS.amber_dew,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.amber_dew,
    bossId: 'amber_hydra',
    bossName: 'AMBER MANIFOLD',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.amber_dew + BOSS_LEVEL_DELTA,
  }),
});

export interface Sector2LevelResolveOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector2ProgressState {
  readonly zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>;
  readonly outpost3GateState: Outpost3GateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector2ZoneId, number>>;
}

export interface Sector2ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector2ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface Outpost3UnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_gallery';
  readonly triggeredByZoneId: Sector2ZoneId;
  readonly tick: number;
}

export type Sector2ProgressEvent = Sector2ZoneClearedEvent | Outpost3UnlockedEvent;

export interface MarkSector2ZoneResult {
  readonly state: Sector2ProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly Sector2ProgressEvent[];
  readonly nextHubUnlocked: Outpost3UnlockedEvent | null;
}

export interface Sector2ZoneOverviewEntry {
  readonly zoneId: Sector2ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector2Overview {
  readonly zones: readonly Sector2ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector2ZoneId[];
  readonly allCleared: boolean;
  readonly outpost3GateState: Outpost3GateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly summaryLabel: string;
}

export interface Sector2HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector2ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost3Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost3ExitOptions {
  readonly foundryTransitAuthorized?: boolean;
  readonly foundryTelemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost3Result {
  readonly state: Sector2ProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost3GateState: Outpost3GateState;
  readonly events: readonly Sector2ProgressEvent[];
  readonly nextHubUnlocked: Outpost3UnlockedEvent | null;
}

export interface MarkSector2ZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkSector2ZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface Sector2ClearanceProgressInput {
  readonly zoneId: Sector2ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}

export const Sector2ZoneIdSchema = z.enum(SECTOR2_ZONE_IDS);
export const Outpost3GateStateSchema = z.enum(OUTPOST3_GATE_STATES);
const Sector2HubIdSchema = z.enum(HUB_IDS);

const RawFloorCheckpointsSchema = z
  .object({
    sodium_lightbox: z.number().int().min(1).max(SECTOR2_ZONE_MAX_FLOORS.sodium_lightbox).optional(),
    ferrofluid_forge: z.number().int().min(1).max(SECTOR2_ZONE_MAX_FLOORS.ferrofluid_forge).optional(),
    amber_dew: z.number().int().min(1).max(SECTOR2_ZONE_MAX_FLOORS.amber_dew).optional(),
  })
  .prefault({});

const RawZoneProgressSchema = z
  .object({
    status: ZoneClearanceStatusSchema.default('uncleared'),
    bossDefeated: z.boolean().default(false),
    mapEmptied: z.boolean().optional(),
  })
  .prefault({});

const RawZonesMapSchema = z
  .object({
    sodium_lightbox: RawZoneProgressSchema,
    ferrofluid_forge: RawZoneProgressSchema,
    amber_dew: RawZoneProgressSchema,
  })
  .prefault({});

function normalizeZoneEntry(raw: z.infer<typeof RawZoneProgressSchema>): ZoneProgress {
  const mapEmptied = raw.mapEmptied ?? raw.status === 'cleared';
  return {
    status: raw.status,
    bossDefeated: raw.bossDefeated,
    mapEmptied,
  };
}

function areAllSector2ZonesCleared(zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>): boolean {
  return SECTOR2_ZONE_IDS.every((id) => zones[id].status === 'cleared');
}

function collectRemainingSector2ZoneIds(
  zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>,
): Sector2ZoneId[] {
  const remaining: Sector2ZoneId[] = [];
  for (const id of SECTOR2_ZONE_IDS) {
    if (zones[id].status !== 'cleared') {
      remaining.push(id);
    }
  }
  return remaining;
}

function buildSector2UnlockedHubs(existing: readonly HubId[], outpost3Authorized: boolean): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_3_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost3Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
  }
  return Array.from(unlocked);
}

function resolveOutpost3Gate(
  zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>,
  foundryTransitAuthorized: boolean,
  foundryTelemetrySealSigned: boolean,
): { readonly outpost3GateState: Outpost3GateState; readonly canAccessOutpost3: boolean } {
  if (!areAllSector2ZonesCleared(zones)) {
    return {
      outpost3GateState: 'locked_zones',
      canAccessOutpost3: false,
    };
  }
  if (foundryTransitAuthorized && foundryTelemetrySealSigned) {
    return {
      outpost3GateState: 'authorized_open',
      canAccessOutpost3: true,
    };
  }
  return {
    outpost3GateState: 'awaiting_exit_lore',
    canAccessOutpost3: false,
  };
}

function clampSector2FloorCheckpoint(zoneId: Sector2ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR2_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/**
 * Backward-compatible Zod schema for persisted Sector 2 zone progression and Outpost III gating.
 * Missing or partial payloads safely default to all Sector 2 zones `'uncleared'` and Outpost III locked.
 * Legacy saves with all 3 zones cleared and `canAccessOutpost3: true` (without explicit gate flags)
 * migrate cleanly to `'authorized_open'`.
 */
export const Sector2ProgressSchema = z
  .object({
    zones: RawZonesMapSchema,
    outpost3GateState: Outpost3GateStateSchema.optional(),
    foundryTransitAuthorized: z.boolean().optional(),
    foundryTelemetrySealSigned: z.boolean().optional(),
    canAccessOutpost3: z.boolean().optional(),
    unlockedHubs: z.array(Sector2HubIdSchema).optional(),
    floorCheckpoints: RawFloorCheckpointsSchema,
  })
  .prefault({})
  .transform((raw): Sector2ProgressState => {
    const zones: Record<Sector2ZoneId, ZoneProgress> = {
      sodium_lightbox: normalizeZoneEntry(raw.zones.sodium_lightbox),
      ferrofluid_forge: normalizeZoneEntry(raw.zones.ferrofluid_forge),
      amber_dew: normalizeZoneEntry(raw.zones.amber_dew),
    };
    const allCleared = areAllSector2ZonesCleared(zones);
    const legacyPreGateAuthorized =
      allCleared &&
      raw.foundryTransitAuthorized === undefined &&
      raw.foundryTelemetrySealSigned === undefined &&
      (raw.outpost3GateState === 'authorized_open' ||
        (raw.outpost3GateState === undefined && raw.canAccessOutpost3 === true));

    const foundryTransitAuthorized = legacyPreGateAuthorized ? true : (raw.foundryTransitAuthorized ?? false);
    const foundryTelemetrySealSigned = legacyPreGateAuthorized
      ? true
      : (raw.foundryTelemetrySealSigned ?? false);
    const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(
      zones,
      foundryTransitAuthorized,
      foundryTelemetrySealSigned,
    );
    const unlockedHubs = buildSector2UnlockedHubs(
      raw.unlockedHubs ?? [OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID],
      canAccessOutpost3,
    );

    const floorCheckpoints: Partial<Record<Sector2ZoneId, number>> = {};
    for (const id of SECTOR2_ZONE_IDS) {
      const cp = raw.floorCheckpoints[id];
      if (cp !== undefined) {
        floorCheckpoints[id] = clampSector2FloorCheckpoint(id, cp);
      }
    }

    return {
      zones,
      outpost3GateState,
      foundryTransitAuthorized,
      foundryTelemetrySealSigned,
      canAccessOutpost3,
      unlockedHubs,
      floorCheckpoints,
    };
  });

/** Creates a fresh Sector 2 progress state with all combat zones `'uncleared'` and Outpost III locked. */
export function createSector2ProgressState(): Sector2ProgressState {
  return Sector2ProgressSchema.parse({});
}

/** Parses unknown persisted Sector 2 progress data; returns `null` if non-nullish input violates schema. */
export function parseSector2Progress(raw: unknown): Sector2ProgressState | null {
  if (raw === undefined || raw === null) {
    return createSector2ProgressState();
  }
  const parsed = Sector2ProgressSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Parses persisted Sector 2 progress data, falling back to clean initial defaults when invalid or missing. */
export function parseSector2ProgressOrDefault(raw: unknown): Sector2ProgressState {
  return parseSector2Progress(raw) ?? createSector2ProgressState();
}

/** Returns the fixed floor count (`3 / 4 / 5`) for a Sector 2 zone. */
export function getSector2ZoneFloorCount(zoneId: Sector2ZoneId): number {
  return SECTOR2_ZONE_MAX_FLOORS[zoneId];
}

/** Returns the static canonical specification for a Sector 2 zone. */
export function getSector2ZoneSpec(zoneId: Sector2ZoneId): Sector2ZoneSpec {
  return SECTOR2_ZONE_SPECS[zoneId];
}

/**
 * Resolves the active Zone Level for a Sector 2 zone:
 * - Campaign pass (`dynamicScaling !== true`): strictly fixed canonical level (`7 | 9 | 11`).
 * - Post-15-Zones dynamic scaling (`dynamicScaling === true`): scales to `playerLevel` (clamped `>= 1`).
 */
export function resolveSector2ZoneLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  if (
    options.dynamicScaling === true &&
    options.playerLevel !== undefined &&
    Number.isFinite(options.playerLevel)
  ) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR2_FIXED_ZONE_LEVELS[zoneId];
}

/**
 * Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 2 zone:
 * `10 | 12 | 14` during the fixed canonical campaign pass.
 */
export function resolveSector2BossLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  return resolveSector2ZoneLevel(zoneId, options) + BOSS_LEVEL_DELTA;
}

/**
 * Sequential Sector 2 zone unlock check:
 * - `sodium_lightbox` is unlocked initially.
 * - `ferrofluid_forge` unlocks only after `sodium_lightbox` is `'cleared'`.
 * - `amber_dew` unlocks only after `ferrofluid_forge` (and prior zones) are `'cleared'`.
 */
export function isSector2ZoneUnlocked(state: Sector2ProgressState, zoneId: Sector2ZoneId): boolean {
  const idx = SECTOR2_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR2_ZONE_IDS[i];
    if (prevId && state.zones[prevId].status !== 'cleared') {
      return false;
    }
  }
  return true;
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getSector2FloorCheckpoint(state: Sector2ProgressState, zoneId: Sector2ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampSector2FloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveSector2FloorCheckpoint(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  floorIndex: number,
): Sector2ProgressState {
  const clamped = clampSector2FloorCheckpoint(zoneId, floorIndex);
  if (state.floorCheckpoints[zoneId] === clamped) {
    return state;
  }
  return {
    ...state,
    floorCheckpoints: {
      ...state.floorCheckpoints,
      [zoneId]: clamped,
    },
  };
}

/**
 * Resets `zoneId`'s floor checkpoint back to Floor `1` on player death.
 */
export function resetSector2FloorCheckpointOnDeath(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
): Sector2ProgressState {
  if (state.floorCheckpoints[zoneId] === 1) {
    return state;
  }
  return {
    ...state,
    floorCheckpoints: {
      ...state.floorCheckpoints,
      [zoneId]: 1,
    },
  };
}

/**
 * Transitions a Sector 2 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markSector2ZoneInProgress(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  options: MarkSector2ZoneInProgressOptions = {},
): MarkSector2ZoneResult {
  const prev = state.zones[zoneId];
  if (prev.status === 'cleared') {
    return {
      state,
      changed: false,
      cleared: true,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const nextMapEmptied = options.mapEmptied ?? prev.mapEmptied;
  const nextBossDefeated = options.bossDefeated ?? prev.bossDefeated;
  const nextStatus: ZoneClearanceStatus = 'in_progress';

  if (
    prev.status === nextStatus &&
    prev.mapEmptied === nextMapEmptied &&
    prev.bossDefeated === nextBossDefeated
  ) {
    return {
      state,
      changed: false,
      cleared: false,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const nextZones: Record<Sector2ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(
    nextZones,
    state.foundryTransitAuthorized,
    state.foundryTelemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost3GateState,
      canAccessOutpost3,
      unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 2 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost3GateState` to `'awaiting_exit_lore'` once all 3 Sector 2 zones are cleared
 * (emitting `nextHubUnlocked` for `'hub_gallery'` only if both pre-exit lore flags are already satisfied).
 */
export function markSector2ZoneCleared(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  options: MarkSector2ZoneClearedOptions = {},
): MarkSector2ZoneResult {
  const prev = state.zones[zoneId];
  if (prev.status === 'cleared') {
    return {
      state,
      changed: false,
      cleared: true,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const hasExplicitFlags = options.mapEmptied !== undefined || options.bossDefeated !== undefined;
  const nextMapEmptied = hasExplicitFlags ? (options.mapEmptied ?? prev.mapEmptied) : true;
  const nextBossDefeated = hasExplicitFlags ? (options.bossDefeated ?? prev.bossDefeated) : true;
  const tick = Math.max(0, Math.floor(options.tick ?? 0));

  if (!nextMapEmptied || !nextBossDefeated) {
    return markSector2ZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost3Accessible = state.canAccessOutpost3;
  const nextZones: Record<Sector2ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(
    nextZones,
    state.foundryTransitAuthorized,
    state.foundryTelemetrySealSigned,
  );
  const nextState: Sector2ProgressState = {
    ...state,
    zones: nextZones,
    outpost3GateState,
    canAccessOutpost3,
    unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
  };

  const zoneClearedEvent: Sector2ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: Outpost3UnlockedEvent | null =
    !wasOutpost3Accessible && canAccessOutpost3
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_gallery',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: Sector2ProgressEvent[] = nextHubUnlockedEvent
    ? [zoneClearedEvent, nextHubUnlockedEvent]
    : [zoneClearedEvent];

  return {
    state: nextState,
    changed: true,
    cleared: true,
    events,
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

function applyOutpost3PreExitGateFlags(
  state: Sector2ProgressState,
  grantFoundryTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost3Result {
  const nextTransit = state.foundryTransitAuthorized || grantFoundryTransit;
  const nextSeal = state.foundryTelemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(state.zones, nextTransit, nextSeal);

  if (
    nextTransit === state.foundryTransitAuthorized &&
    nextSeal === state.foundryTelemetrySealSigned &&
    outpost3GateState === state.outpost3GateState &&
    canAccessOutpost3 === state.canAccessOutpost3
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost3,
      outpost3GateState: state.outpost3GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost3;
  const nextState: Sector2ProgressState = {
    ...state,
    foundryTransitAuthorized: nextTransit,
    foundryTelemetrySealSigned: nextSeal,
    outpost3GateState,
    canAccessOutpost3,
    unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
  };

  const nextHubUnlockedEvent: Outpost3UnlockedEvent | null =
    !wasAccessible && canAccessOutpost3
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_gallery',
          triggeredByZoneId: 'amber_dew',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost3,
    outpost3GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Outpost II Sector 02 transit authorization sign-off. */
export function authorizeFoundryTransit(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3Options = {},
): AuthorizeOutpost3Result {
  return applyOutpost3PreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Outpost II Foundry Telemetry Seal. */
export function signFoundryTelemetrySeal(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3Options = {},
): AuthorizeOutpost3Result {
  return applyOutpost3PreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost III authorization flags (`foundryTransitAuthorized` & `foundryTelemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost III (`hub_gallery`)
 * and emits `nextHubUnlocked` once all 3 Sector 2 zones are cleared and both flags are true.
 */
export function authorizeOutpost3Exit(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3ExitOptions = {},
): AuthorizeOutpost3Result {
  const grantBoth =
    options.foundryTransitAuthorized === undefined && options.foundryTelemetrySealSigned === undefined;
  return applyOutpost3PreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.foundryTransitAuthorized),
    grantBoth ? true : Boolean(options.foundryTelemetrySealSigned),
    options.tick ?? 0,
  );
}

/**
 * Synchronizes a Sector 2 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncSector2ZoneFromSectorClearance(
  state: Sector2ProgressState,
  input: Sector2ClearanceProgressInput,
): MarkSector2ZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markSector2ZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markSector2ZoneInProgress(state, input.zoneId, {
      mapEmptied,
      bossDefeated: input.bossDefeated,
    });
  }

  return {
    state,
    changed: false,
    cleared: state.zones[input.zoneId].status === 'cleared',
    events: [],
    nextHubUnlocked: null,
  };
}

/** Aggregates Sector 2 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector2Overview(state: Sector2ProgressState): Sector2Overview {
  const zones: Sector2ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector2ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR2_ZONE_IDS) {
    const entry = state.zones[zoneId];
    const spec = SECTOR2_ZONE_SPECS[zoneId];
    if (entry.status === 'cleared') {
      clearedCount += 1;
    } else {
      remainingZoneIds.push(zoneId);
      if (entry.status === 'in_progress') {
        inProgressCount += 1;
      } else {
        unclearedCount += 1;
      }
    }

    zones.push({
      zoneId,
      label: spec.label,
      campaignZoneNumber: spec.campaignZoneNumber,
      floors: spec.floors,
      fixedZoneLevel: spec.fixedZoneLevel,
      bossName: spec.bossName,
      fixedBossLevel: spec.fixedBossLevel,
      unlocked: isSector2ZoneUnlocked(state, zoneId),
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR2_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost3GateState: state.outpost3GateState,
    foundryTransitAuthorized: state.foundryTransitAuthorized,
    foundryTelemetrySealSigned: state.foundryTelemetrySealSigned,
    canAccessOutpost3: state.canAccessOutpost3,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}

/**
 * Strict Sector 2 -> Outpost III hub travel gate.
 * Blocks Outpost III (`hub_gallery`) and later hubs until all 3 Sector 2 zones reach `'cleared'`
 * AND both pre-exit lore authorizations are completed (`'authorized_open'`).
 */
export function canTravelFromSector2ToHub(
  state: Sector2ProgressState,
  hubId: HubId | string,
): Sector2HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID || hubId === OUTPOST_2_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector2ZoneIds(state.zones);

  if (hubId === OUTPOST_3_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost III locked until Sector 2 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost3GateState === 'awaiting_exit_lore' || !state.canAccessOutpost3) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_bleach' || hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 2 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost3GateState === 'awaiting_exit_lore' || !state.canAccessOutpost3) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
      };
    }
    if (!state.unlockedHubs.includes(hubId)) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: `Hub ${hubId} has not been unlocked yet`,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  return {
    allowed: false,
    hubId,
    remainingZoneIds,
    reason: `Unknown hub destination: ${hubId}`,
  };
}

// ---------------------------------------------------------------------------
// Sector 2 One-Way Descent, Checkpoints, Death Reset & 120-Step Boss Summon
// ---------------------------------------------------------------------------

export interface Sector2ZoneRunState {
  progress: Sector2ProgressState;
  activeZoneId: Sector2ZoneId | null;
  descent: SectorFloorDescentState | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossId: Sector2ZoneBossId | null;
  bossName: string | null;
  dynamicScaling: boolean;
  playerLevel: number;
}

export interface CreateSector2ZoneRunOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneOptions {
  readonly zoneId: Sector2ZoneId;
  readonly zoneSeed: number;
  readonly floorIndex?: number;
  readonly initialHostiles?: number;
  readonly hostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneResult {
  readonly ok: boolean;
  readonly reason: 'zone_locked' | null;
  readonly zoneId: Sector2ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector2ProgressState;
}

export interface DefeatSector2BossResult {
  readonly ok: boolean;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly progressResult: MarkSector2ZoneResult | null;
  readonly progress: Sector2ProgressState;
}

export interface ExtractSector2ZoneResult {
  readonly ok: boolean;
  readonly zoneId: Sector2ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: Sector2ProgressState;
}

export interface Sector2PlayerDeathResult {
  readonly ok: boolean;
  readonly zoneId: Sector2ZoneId | null;
  readonly resetFloor: number;
  readonly progress: Sector2ProgressState;
}

/** Creates an idle Sector 2 zone run controller anchored to Outpost II progress. */
export function createSector2ZoneRunState(
  initialProgress: Sector2ProgressState = createSector2ProgressState(),
  options: CreateSector2ZoneRunOptions = {},
): Sector2ZoneRunState {
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : 7;
  return {
    progress: initialProgress,
    activeZoneId: null,
    descent: null,
    zoneLevel: null,
    bossLevel: null,
    bossId: null,
    bossName: null,
    dynamicScaling: options.dynamicScaling === true,
    playerLevel,
  };
}

/**
 * Deploys into a Sector 2 zone enforcing sequential zone unlock, fixed `3 / 4 / 5` floors,
 * canonical fixed Zone Level (`7 / 9 / 11`), saved extraction checkpoint resume, and
 * 120-step final-floor Boss summon telegraph.
 */
export function deploySector2Zone(
  runState: Sector2ZoneRunState,
  options: DeploySector2ZoneOptions,
): DeploySector2ZoneResult {
  const { zoneId } = options;
  const spec = SECTOR2_ZONE_SPECS[zoneId];
  const dynamicScaling = options.dynamicScaling ?? runState.dynamicScaling;
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : runState.playerLevel;
  const zoneLevel = resolveSector2ZoneLevel(zoneId, { dynamicScaling, playerLevel });
  const bossLevel = resolveSector2BossLevel(zoneId, { dynamicScaling, playerLevel });

  if (!isSector2ZoneUnlocked(runState.progress, zoneId)) {
    return {
      ok: false,
      reason: 'zone_locked',
      zoneId,
      currentFloor: 0,
      totalFloors: spec.floors,
      zoneLevel,
      bossLevel,
      bossId: spec.bossId,
      bossName: spec.bossName,
      descent: null,
      progress: runState.progress,
    };
  }

  const initialFloor =
    options.floorIndex !== undefined
      ? clampSector2FloorCheckpoint(zoneId, options.floorIndex)
      : getSector2FloorCheckpoint(runState.progress, zoneId);

  const marked = markSector2ZoneInProgress(runState.progress, zoneId);
  runState.progress = marked.state;
  runState.activeZoneId = zoneId;
  runState.dynamicScaling = dynamicScaling;
  runState.playerLevel = playerLevel;
  runState.zoneLevel = zoneLevel;
  runState.bossLevel = bossLevel;
  runState.bossId = spec.bossId;
  runState.bossName = spec.bossName;
  runState.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors: spec.floors,
    initialFloor,
    initialHostiles: options.initialHostiles,
    hostiles: options.hostiles,
    playerPos: options.playerPos,
    walkableTiles: options.walkableTiles,
    telegraphSteps: options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS,
    minSpawnDistanceM: options.minSpawnDistanceM,
  });

  return {
    ok: true,
    reason: null,
    zoneId,
    currentFloor: runState.descent.currentFloor,
    totalFloors: runState.descent.totalFloors,
    zoneLevel,
    bossLevel,
    bossId: spec.bossId,
    bossName: spec.bossName,
    descent: runState.descent,
    progress: runState.progress,
  };
}

/** Records a hostile defeat on the active Sector 2 floor (opening Descent Gate or starting 120-step boss telegraph). */
export function onSector2HostileDefeated(
  runState: Sector2ZoneRunState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return onFloorHostileDefeated(runState.descent, hostileId, playerPos, walkableTiles);
}

/** Advances the active Sector 2 floor descent by `steps` deterministic 1/60 s simulation steps. */
export function stepSector2ZoneRun(
  runState: Sector2ZoneRunState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return stepSectorFloorDescent(runState.descent, steps);
}

/** Advances one-way through the open Descent Gate to the next sequential floor, sealing the previous floor. */
export function descendSector2Floor(
  runState: Sector2ZoneRunState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return descendToNextFloor(runState.descent, nextFloorHostiles, options);
}

/** Enforces strict one-way descent in Sector 2 by rejecting backtracking to sealed floors. */
export function attemptSector2Backtrack(
  runState: Sector2ZoneRunState,
  targetFloor: number,
): BacktrackAttemptResult {
  if (!runState.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(runState.descent, targetFloor);
}

/** Resolves final-floor local boss defeat, opening the extraction gate and marking the Sector 2 zone cleared. */
export function defeatSector2FinalFloorBoss(
  runState: Sector2ZoneRunState,
  options: OnLocalBossDefeatedOptions = {},
): DefeatSector2BossResult {
  if (!runState.descent || !runState.activeZoneId) {
    return {
      ok: false,
      events: [],
      progressResult: null,
      progress: runState.progress,
    };
  }

  const events = onFinalFloorBossDefeated(runState.descent, options);
  if (events.length === 0) {
    return {
      ok: false,
      events: [],
      progressResult: null,
      progress: runState.progress,
    };
  }

  const progressResult = markSector2ZoneCleared(runState.progress, runState.activeZoneId, {
    mapEmptied: true,
    bossDefeated: true,
    tick: runState.descent.tick,
  });
  runState.progress = progressResult.state;

  return {
    ok: true,
    events,
    progressResult,
    progress: runState.progress,
  };
}

/** Extracts from the active Sector 2 zone, saving the current floor checkpoint for resume on next entry. */
export function extractSector2Zone(runState: Sector2ZoneRunState): ExtractSector2ZoneResult {
  const zoneId = runState.activeZoneId;
  const descent = runState.descent;
  if (!zoneId || !descent) {
    return {
      ok: false,
      zoneId: null,
      savedFloor: null,
      progress: runState.progress,
    };
  }

  runState.progress = saveSector2FloorCheckpoint(runState.progress, zoneId, descent.currentFloor);
  const savedFloor = getSector2FloorCheckpoint(runState.progress, zoneId);
  runState.activeZoneId = null;
  runState.descent = null;
  runState.zoneLevel = null;
  runState.bossLevel = null;
  runState.bossId = null;
  runState.bossName = null;

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: runState.progress,
  };
}

/** Handles player death in Sector 2 by resetting the active zone's floor checkpoint back to Floor `1`. */
export function onSector2PlayerDeath(runState: Sector2ZoneRunState): Sector2PlayerDeathResult {
  const zoneId = runState.activeZoneId;
  if (!zoneId) {
    return {
      ok: false,
      zoneId: null,
      resetFloor: 1,
      progress: runState.progress,
    };
  }

  runState.progress = resetSector2FloorCheckpointOnDeath(runState.progress, zoneId);
  runState.activeZoneId = null;
  runState.descent = null;
  runState.zoneLevel = null;
  runState.bossLevel = null;
  runState.bossId = null;
  runState.bossName = null;

  return {
    ok: true,
    zoneId,
    resetFloor: 1,
    progress: runState.progress,
  };
}
