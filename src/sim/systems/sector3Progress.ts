/**
 * Pure headless Sector 3 (`SECTOR III — GALLERY & OPTIC`) Zone Progression,
 * Canonical Fixed Levels (Lv 13 / 15 / 17), Fixed 3 / 4 / 5 Floor Descent,
 * Extract Checkpoints, Death Reset, 120-Step Boss Summon, and Outpost IV (`hub_bleach`)
 * Pre-Exit Briefing & Optic Telemetry Gate (`src/sim/systems/sector3Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sector2Progress.ts` conventions for Sector III (`hub_gallery`):
 * `bloom_gallery` (3 floors, Lv 13) -> `triptych_monolith` (4 floors, Lv 15) -> `polarized_prism` (5 floors, Lv 17).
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

export const SECTOR3_ID = 3 as const;
export const SECTOR3_CODE = 'III' as const;
export const SECTOR3_NAME = 'SECTOR III — GALLERY & OPTIC' as const;

export const OUTPOST_3_HUB_ID: HubId = 'hub_gallery';
export const OUTPOST_4_HUB_ID: HubId = 'hub_bleach';

export const SECTOR3_ZONE_IDS = ['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const;
export type Sector3ZoneId = (typeof SECTOR3_ZONE_IDS)[number];

export const OUTPOST4_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost4GateState = (typeof OUTPOST4_GATE_STATES)[number];

export const OUTPOST4_AWAITING_EXIT_LORE_PROMPT =
  'Complete Outpost III pre-exit briefing & optic telemetry seal before departing to Outpost IV.';

export const SECTOR3_ZONE_MAX_FLOORS: Readonly<Record<Sector3ZoneId, number>> = Object.freeze({
  bloom_gallery: 3,
  triptych_monolith: 4,
  polarized_prism: 5,
});

export const SECTOR3_FIXED_ZONE_LEVELS: Readonly<Record<Sector3ZoneId, number>> = Object.freeze({
  bloom_gallery: 13,
  triptych_monolith: 15,
  polarized_prism: 17,
});

export const SECTOR3_ZONE_LABELS: Readonly<Record<Sector3ZoneId, string>> = Object.freeze({
  bloom_gallery: 'BLOOM GALLERY',
  triptych_monolith: 'TRIPTYCH MONOLITH',
  polarized_prism: 'POLARIZED PRISM',
});

export type Sector3ZoneBossId = 'ultraviolet_choreographer' | 'three_panel_warden' | 'ruby_chevron_prime';

export interface Sector3ZoneConfig {
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export type Sector3ZoneSpec = Sector3ZoneConfig;

export const SECTOR3_ZONE_CONFIGS: Readonly<Record<Sector3ZoneId, Sector3ZoneConfig>> = Object.freeze({
  bloom_gallery: Object.freeze({
    zoneId: 'bloom_gallery',
    label: SECTOR3_ZONE_LABELS.bloom_gallery,
    campaignZoneNumber: 7,
    floors: SECTOR3_ZONE_MAX_FLOORS.bloom_gallery,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.bloom_gallery,
    bossId: 'ultraviolet_choreographer',
    bossName: 'ULTRAVIOLET CHOREOGRAPHER',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.bloom_gallery + BOSS_LEVEL_DELTA,
  }),
  triptych_monolith: Object.freeze({
    zoneId: 'triptych_monolith',
    label: SECTOR3_ZONE_LABELS.triptych_monolith,
    campaignZoneNumber: 8,
    floors: SECTOR3_ZONE_MAX_FLOORS.triptych_monolith,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.triptych_monolith,
    bossId: 'three_panel_warden',
    bossName: 'THE THREE-PANEL WARDEN',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.triptych_monolith + BOSS_LEVEL_DELTA,
  }),
  polarized_prism: Object.freeze({
    zoneId: 'polarized_prism',
    label: SECTOR3_ZONE_LABELS.polarized_prism,
    campaignZoneNumber: 9,
    floors: SECTOR3_ZONE_MAX_FLOORS.polarized_prism,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.polarized_prism,
    bossId: 'ruby_chevron_prime',
    bossName: 'RUBY CHEVRON PRIME',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.polarized_prism + BOSS_LEVEL_DELTA,
  }),
});

export const SECTOR3_ZONE_SPECS = SECTOR3_ZONE_CONFIGS;

export interface Sector3LevelResolveOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface CreateSector3ProgressOptions {
  readonly outpost3Authorized?: boolean;
}

export interface Sector3ProgressState {
  readonly zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector3ZoneId, number>>;
}

export interface Sector3ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector3ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface Outpost4UnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_bleach';
  readonly triggeredByZoneId: Sector3ZoneId;
  readonly tick: number;
}

export type Sector3ProgressEvent = Sector3ZoneClearedEvent | Outpost4UnlockedEvent;

export interface MarkSector3ZoneResult {
  readonly state: Sector3ProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly Sector3ProgressEvent[];
  readonly nextHubUnlocked: Outpost4UnlockedEvent | null;
}

export interface Sector3ZoneOverviewEntry {
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector3Overview {
  readonly zones: readonly Sector3ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector3ZoneId[];
  readonly allCleared: boolean;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly summaryLabel: string;
}

export interface Sector3HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector3ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost4Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost4ExitOptions {
  readonly galleryTransitAuthorized?: boolean;
  readonly galleryTelemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost4Result {
  readonly state: Sector3ProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly events: readonly Sector3ProgressEvent[];
  readonly nextHubUnlocked: Outpost4UnlockedEvent | null;
}

export interface MarkSector3ZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkSector3ZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface Sector3ClearanceProgressInput {
  readonly zoneId: Sector3ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}

export const Sector3ZoneIdSchema = z.enum(SECTOR3_ZONE_IDS);
export const Outpost4GateStateSchema = z.enum(OUTPOST4_GATE_STATES);
const Sector3HubIdSchema = z.enum(HUB_IDS);

const RawFloorCheckpointsSchema = z
  .object({
    bloom_gallery: z.number().int().min(1).max(SECTOR3_ZONE_MAX_FLOORS.bloom_gallery).optional(),
    triptych_monolith: z.number().int().min(1).max(SECTOR3_ZONE_MAX_FLOORS.triptych_monolith).optional(),
    polarized_prism: z.number().int().min(1).max(SECTOR3_ZONE_MAX_FLOORS.polarized_prism).optional(),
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
    bloom_gallery: RawZoneProgressSchema,
    triptych_monolith: RawZoneProgressSchema,
    polarized_prism: RawZoneProgressSchema,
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

function areAllSector3ZonesCleared(zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>): boolean {
  return SECTOR3_ZONE_IDS.every((id) => zones[id].status === 'cleared' && zones[id].bossDefeated);
}

function collectRemainingSector3ZoneIds(
  zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>,
): Sector3ZoneId[] {
  const remaining: Sector3ZoneId[] = [];
  for (const id of SECTOR3_ZONE_IDS) {
    if (zones[id].status !== 'cleared' || !zones[id].bossDefeated) {
      remaining.push(id);
    }
  }
  return remaining;
}

function buildSector3UnlockedHubs(
  existing: readonly HubId[],
  outpost3Authorized: boolean,
  outpost4Authorized: boolean,
): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_3_HUB_ID && hub !== OUTPOST_4_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost3Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
  }
  if (outpost4Authorized) {
    unlocked.add(OUTPOST_3_HUB_ID);
    unlocked.add(OUTPOST_4_HUB_ID);
  }
  return Array.from(unlocked);
}

function resolveOutpost4Gate(
  zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>,
  galleryTransitAuthorized: boolean,
  galleryTelemetrySealSigned: boolean,
): { readonly outpost4GateState: Outpost4GateState; readonly canAccessOutpost4: boolean } {
  if (!areAllSector3ZonesCleared(zones)) {
    return {
      outpost4GateState: 'locked_zones',
      canAccessOutpost4: false,
    };
  }
  if (galleryTransitAuthorized && galleryTelemetrySealSigned) {
    return {
      outpost4GateState: 'authorized_open',
      canAccessOutpost4: true,
    };
  }
  return {
    outpost4GateState: 'awaiting_exit_lore',
    canAccessOutpost4: false,
  };
}

function clampSector3FloorCheckpoint(zoneId: Sector3ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR3_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/**
 * Backward-compatible Zod schema for persisted Sector 3 zone progression and Outpost IV gating.
 * Missing or partial payloads safely default to all Sector 3 zones `'uncleared'`, Outpost III
 * unauthorized, and Outpost IV locked.
 * Legacy saves with all 3 zones cleared and `canAccessOutpost4: true` (without explicit gate flags)
 * migrate cleanly to `'authorized_open'`.
 */
export const Sector3ProgressSchema = z
  .object({
    zones: RawZonesMapSchema,
    outpost3Authorized: z.boolean().optional(),
    outpost4GateState: Outpost4GateStateSchema.optional(),
    galleryTransitAuthorized: z.boolean().optional(),
    galleryTelemetrySealSigned: z.boolean().optional(),
    canAccessOutpost4: z.boolean().optional(),
    unlockedHubs: z.array(Sector3HubIdSchema).optional(),
    floorCheckpoints: RawFloorCheckpointsSchema,
  })
  .prefault({})
  .transform((raw): Sector3ProgressState => {
    const zones: Record<Sector3ZoneId, ZoneProgress> = {
      bloom_gallery: normalizeZoneEntry(raw.zones.bloom_gallery),
      triptych_monolith: normalizeZoneEntry(raw.zones.triptych_monolith),
      polarized_prism: normalizeZoneEntry(raw.zones.polarized_prism),
    };
    const allCleared = areAllSector3ZonesCleared(zones);
    const hasAnyZoneActivity = SECTOR3_ZONE_IDS.some(
      (id) => zones[id].status !== 'uncleared' || zones[id].bossDefeated || zones[id].mapEmptied,
    );
    const legacyPreGateAuthorized =
      allCleared &&
      raw.galleryTransitAuthorized === undefined &&
      raw.galleryTelemetrySealSigned === undefined &&
      (raw.outpost4GateState === 'authorized_open' ||
        (raw.outpost4GateState === undefined && raw.canAccessOutpost4 === true));

    const galleryTransitAuthorized = legacyPreGateAuthorized ? true : (raw.galleryTransitAuthorized ?? false);
    const galleryTelemetrySealSigned = legacyPreGateAuthorized
      ? true
      : (raw.galleryTelemetrySealSigned ?? false);
    const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(
      zones,
      galleryTransitAuthorized,
      galleryTelemetrySealSigned,
    );

    const outpost3Authorized =
      raw.outpost3Authorized ??
      (canAccessOutpost4 || hasAnyZoneActivity || (raw.unlockedHubs?.includes(OUTPOST_3_HUB_ID) ?? false));

    const unlockedHubs = buildSector3UnlockedHubs(
      raw.unlockedHubs ?? [OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID],
      outpost3Authorized,
      canAccessOutpost4,
    );

    const floorCheckpoints: Partial<Record<Sector3ZoneId, number>> = {};
    for (const id of SECTOR3_ZONE_IDS) {
      const cp = raw.floorCheckpoints[id];
      if (cp !== undefined) {
        floorCheckpoints[id] = clampSector3FloorCheckpoint(id, cp);
      }
    }

    return {
      zones,
      outpost3Authorized,
      outpost4GateState,
      galleryTransitAuthorized,
      galleryTelemetrySealSigned,
      canAccessOutpost4,
      unlockedHubs,
      floorCheckpoints,
    };
  });

/**
 * Creates a fresh Sector 3 progress state with all combat zones `'uncleared'` and Outpost IV locked.
 * By default `outpost3Authorized` is `false` until Outpost III (`hub_gallery`) transit is authorized.
 */
export function createSector3ProgressState(options: CreateSector3ProgressOptions = {}): Sector3ProgressState {
  return Sector3ProgressSchema.parse({
    outpost3Authorized: options.outpost3Authorized ?? false,
  });
}

/**
 * Parses unknown persisted Sector 3 progress data (plain object or JSON string).
 * Returns `null` if non-nullish input is malformed JSON or violates schema constraints.
 */
export function parseSector3Progress(raw: unknown): Sector3ProgressState | null {
  if (raw === undefined || raw === null) {
    return createSector3ProgressState();
  }
  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return null;
    }
    if (candidate === null || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return null;
    }
  }
  const parsed = Sector3ProgressSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

/** Parses persisted Sector 3 progress data, falling back to clean initial defaults when invalid or missing. */
export function parseSector3ProgressOrDefault(raw: unknown): Sector3ProgressState {
  return parseSector3Progress(raw) ?? createSector3ProgressState();
}

/** Serializes a `Sector3ProgressState` into deterministic JSON for save persistence. */
export function serializeSector3Progress(state: Sector3ProgressState): string {
  const normalized = Sector3ProgressSchema.parse(state);
  return JSON.stringify(normalized);
}

/** Returns the fixed floor count (`3 / 4 / 5`) for a Sector 3 zone. */
export function getSector3ZoneFloorCount(zoneId: Sector3ZoneId): number {
  return SECTOR3_ZONE_MAX_FLOORS[zoneId];
}

/** Returns the static canonical configuration for a Sector 3 zone. */
export function getSector3ZoneConfig(zoneId: Sector3ZoneId): Sector3ZoneConfig {
  return SECTOR3_ZONE_CONFIGS[zoneId];
}

/** Alias of `getSector3ZoneConfig` mirroring `sector2Progress.ts`. */
export const getSector3ZoneSpec = getSector3ZoneConfig;

/**
 * Resolves the active Zone Level for a Sector 3 zone:
 * - Campaign pass (`dynamicScaling !== true`): strictly fixed canonical level (`13 | 15 | 17`).
 * - Post-15-Zones dynamic scaling (`dynamicScaling === true`): scales to `playerLevel` (clamped `>= 1`).
 */
export function resolveSector3ZoneLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  if (
    options.dynamicScaling === true &&
    options.playerLevel !== undefined &&
    Number.isFinite(options.playerLevel)
  ) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR3_FIXED_ZONE_LEVELS[zoneId];
}

/**
 * Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 3 zone:
 * `16 | 18 | 20` during the fixed canonical campaign pass.
 */
export function resolveSector3BossLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  return resolveSector3ZoneLevel(zoneId, options) + BOSS_LEVEL_DELTA;
}

/**
 * Authorizes Outpost III (`hub_gallery`) entry for Sector 3, unlocking `bloom_gallery`.
 */
export function authorizeOutpost3ForSector3(state: Sector3ProgressState): Sector3ProgressState {
  if (state.outpost3Authorized && state.unlockedHubs.includes(OUTPOST_3_HUB_ID)) {
    return state;
  }
  return {
    ...state,
    outpost3Authorized: true,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, true, state.canAccessOutpost4),
  };
}

/**
 * Sequential Sector 3 zone unlock check:
 * - `bloom_gallery` unlocks once Outpost III (`hub_gallery`) is authorized.
 * - `triptych_monolith` unlocks only after `bloom_gallery` is `'cleared'` with boss defeated.
 * - `polarized_prism` unlocks only after `triptych_monolith` (and prior zones) are `'cleared'` with boss defeated.
 */
export function isSector3ZoneUnlocked(state: Sector3ProgressState, zoneId: Sector3ZoneId): boolean {
  if (!state.outpost3Authorized) return false;
  const idx = SECTOR3_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR3_ZONE_IDS[i];
    if (prevId && (state.zones[prevId].status !== 'cleared' || !state.zones[prevId].bossDefeated)) {
      return false;
    }
  }
  return true;
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getSector3FloorCheckpoint(state: Sector3ProgressState, zoneId: Sector3ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampSector3FloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveSector3FloorCheckpoint(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  floorIndex: number,
): Sector3ProgressState {
  const clamped = clampSector3FloorCheckpoint(zoneId, floorIndex);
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
export function resetSector3FloorCheckpointOnDeath(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
): Sector3ProgressState {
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
 * Transitions a Sector 3 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markSector3ZoneInProgress(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  options: MarkSector3ZoneInProgressOptions = {},
): MarkSector3ZoneResult {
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

  const nextZones: Record<Sector3ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(
    nextZones,
    state.galleryTransitAuthorized,
    state.galleryTelemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost4GateState,
      canAccessOutpost4,
      unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 3 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost4GateState` to `'awaiting_exit_lore'` once all 3 Sector 3 zones are cleared
 * (emitting `nextHubUnlocked` for `'hub_bleach'` only if both pre-exit briefing flags are already satisfied).
 */
export function markSector3ZoneCleared(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  options: MarkSector3ZoneClearedOptions = {},
): MarkSector3ZoneResult {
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
    return markSector3ZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost4Accessible = state.canAccessOutpost4;
  const nextZones: Record<Sector3ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(
    nextZones,
    state.galleryTransitAuthorized,
    state.galleryTelemetrySealSigned,
  );
  const nextState: Sector3ProgressState = {
    ...state,
    zones: nextZones,
    outpost4GateState,
    canAccessOutpost4,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
  };

  const zoneClearedEvent: Sector3ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: Outpost4UnlockedEvent | null =
    !wasOutpost4Accessible && canAccessOutpost4
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_bleach',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: Sector3ProgressEvent[] = nextHubUnlockedEvent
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

function applyOutpost4PreExitGateFlags(
  state: Sector3ProgressState,
  grantGalleryTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost4Result {
  const nextTransit = state.galleryTransitAuthorized || grantGalleryTransit;
  const nextSeal = state.galleryTelemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(state.zones, nextTransit, nextSeal);

  if (
    nextTransit === state.galleryTransitAuthorized &&
    nextSeal === state.galleryTelemetrySealSigned &&
    outpost4GateState === state.outpost4GateState &&
    canAccessOutpost4 === state.canAccessOutpost4
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost4,
      outpost4GateState: state.outpost4GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost4;
  const nextState: Sector3ProgressState = {
    ...state,
    galleryTransitAuthorized: nextTransit,
    galleryTelemetrySealSigned: nextSeal,
    outpost4GateState,
    canAccessOutpost4,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
  };

  const nextHubUnlockedEvent: Outpost4UnlockedEvent | null =
    !wasAccessible && canAccessOutpost4
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_bleach',
          triggeredByZoneId: 'polarized_prism',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost4,
    outpost4GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Outpost III Sector 03 pre-exit briefing / transit authorization sign-off. */
export function authorizeGalleryTransit(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4Options = {},
): AuthorizeOutpost4Result {
  return applyOutpost4PreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Outpost III Optic Telemetry Seal. */
export function signGalleryTelemetrySeal(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4Options = {},
): AuthorizeOutpost4Result {
  return applyOutpost4PreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost IV authorization flags (`galleryTransitAuthorized` & `galleryTelemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost IV (`hub_bleach`)
 * and emits `nextHubUnlocked` once all 3 Sector 3 zones are cleared and both flags are true.
 */
export function authorizeOutpost4Exit(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4ExitOptions = {},
): AuthorizeOutpost4Result {
  const grantBoth =
    options.galleryTransitAuthorized === undefined && options.galleryTelemetrySealSigned === undefined;
  return applyOutpost4PreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.galleryTransitAuthorized),
    grantBoth ? true : Boolean(options.galleryTelemetrySealSigned),
    options.tick ?? 0,
  );
}

/**
 * Convenience alias for completing the Outpost III Pre-Exit Briefing & Optic Telemetry Seal
 * to authorize Outpost IV (`hub_bleach`) transit.
 */
export const completeSector3PreExitBriefing = authorizeOutpost4Exit;

/**
 * Synchronizes a Sector 3 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncSector3ZoneFromSectorClearance(
  state: Sector3ProgressState,
  input: Sector3ClearanceProgressInput,
): MarkSector3ZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markSector3ZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markSector3ZoneInProgress(state, input.zoneId, {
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

/** Aggregates Sector 3 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector3Overview(state: Sector3ProgressState): Sector3Overview {
  const zones: Sector3ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector3ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR3_ZONE_IDS) {
    const entry = state.zones[zoneId];
    const config = SECTOR3_ZONE_CONFIGS[zoneId];
    if (entry.status === 'cleared' && entry.bossDefeated) {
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
      label: config.label,
      campaignZoneNumber: config.campaignZoneNumber,
      floors: config.floors,
      fixedZoneLevel: config.fixedZoneLevel,
      bossName: config.bossName,
      fixedBossLevel: config.fixedBossLevel,
      unlocked: isSector3ZoneUnlocked(state, zoneId),
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR3_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost3Authorized: state.outpost3Authorized,
    outpost4GateState: state.outpost4GateState,
    galleryTransitAuthorized: state.galleryTransitAuthorized,
    galleryTelemetrySealSigned: state.galleryTelemetrySealSigned,
    canAccessOutpost4: state.canAccessOutpost4,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}

/**
 * Strict Sector 3 -> Outpost IV hub travel gate.
 * Requires Outpost III authorization for `hub_gallery`, and blocks Outpost IV (`hub_bleach`) and
 * later hubs until all 3 Sector 3 zones reach `'cleared'` AND both pre-exit briefing & optic
 * telemetry authorizations are completed (`'authorized_open'`).
 */
export function canTravelFromSector3ToHub(
  state: Sector3ProgressState,
  hubId: HubId | string,
): Sector3HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID || hubId === OUTPOST_2_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector3ZoneIds(state.zones);

  if (hubId === OUTPOST_3_HUB_ID) {
    if (!state.outpost3Authorized) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: 'OUTPOST3_NOT_AUTHORIZED',
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === OUTPOST_4_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost IV locked until Sector 3 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost4GateState === 'awaiting_exit_lore' || !state.canAccessOutpost4) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 3 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost4GateState === 'awaiting_exit_lore' || !state.canAccessOutpost4) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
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
// Sector 3 One-Way Descent, Checkpoints, Death Reset & 120-Step Boss Summon
// ---------------------------------------------------------------------------

export interface Sector3ZoneRunState {
  progress: Sector3ProgressState;
  activeZoneId: Sector3ZoneId | null;
  descent: SectorFloorDescentState | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossId: Sector3ZoneBossId | null;
  bossName: string | null;
  dynamicScaling: boolean;
  playerLevel: number;
}

export interface CreateSector3ZoneRunOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector3ZoneOptions {
  readonly zoneId: Sector3ZoneId;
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

export interface DeploySector3ZoneResult {
  readonly ok: boolean;
  readonly reason: 'outpost3_locked' | 'zone_locked' | null;
  readonly zoneId: Sector3ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector3ProgressState;
}

export interface DefeatSector3BossResult {
  readonly ok: boolean;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly progressResult: MarkSector3ZoneResult | null;
  readonly progress: Sector3ProgressState;
}

export interface ExtractSector3ZoneResult {
  readonly ok: boolean;
  readonly zoneId: Sector3ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: Sector3ProgressState;
}

export interface Sector3PlayerDeathResult {
  readonly ok: boolean;
  readonly zoneId: Sector3ZoneId | null;
  readonly resetFloor: number;
  readonly progress: Sector3ProgressState;
}

/** Creates an idle Sector 3 zone run controller anchored to Outpost III progress. */
export function createSector3ZoneRunState(
  initialProgress: Sector3ProgressState = createSector3ProgressState({ outpost3Authorized: true }),
  options: CreateSector3ZoneRunOptions = {},
): Sector3ZoneRunState {
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : 13;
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
 * Deploys into a Sector 3 zone enforcing Outpost III authorization, sequential zone unlock,
 * fixed `3 / 4 / 5` floors, canonical fixed Zone Level (`13 / 15 / 17`), saved extraction
 * checkpoint resume, and 120-step final-floor Boss summon telegraph.
 */
export function deploySector3Zone(
  runState: Sector3ZoneRunState,
  options: DeploySector3ZoneOptions,
): DeploySector3ZoneResult {
  const { zoneId } = options;
  const config = SECTOR3_ZONE_CONFIGS[zoneId];
  const dynamicScaling = options.dynamicScaling ?? runState.dynamicScaling;
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : runState.playerLevel;
  const zoneLevel = resolveSector3ZoneLevel(zoneId, { dynamicScaling, playerLevel });
  const bossLevel = resolveSector3BossLevel(zoneId, { dynamicScaling, playerLevel });

  if (!isSector3ZoneUnlocked(runState.progress, zoneId)) {
    return {
      ok: false,
      reason: runState.progress.outpost3Authorized ? 'zone_locked' : 'outpost3_locked',
      zoneId,
      currentFloor: 0,
      totalFloors: config.floors,
      zoneLevel,
      bossLevel,
      bossId: config.bossId,
      bossName: config.bossName,
      descent: null,
      progress: runState.progress,
    };
  }

  const initialFloor =
    options.floorIndex !== undefined
      ? clampSector3FloorCheckpoint(zoneId, options.floorIndex)
      : getSector3FloorCheckpoint(runState.progress, zoneId);

  const marked = markSector3ZoneInProgress(runState.progress, zoneId);
  runState.progress = marked.state;
  runState.activeZoneId = zoneId;
  runState.dynamicScaling = dynamicScaling;
  runState.playerLevel = playerLevel;
  runState.zoneLevel = zoneLevel;
  runState.bossLevel = bossLevel;
  runState.bossId = config.bossId;
  runState.bossName = config.bossName;
  runState.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors: config.floors,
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
    bossId: config.bossId,
    bossName: config.bossName,
    descent: runState.descent,
    progress: runState.progress,
  };
}

/** Records a hostile defeat on the active Sector 3 floor (opening Descent Gate or starting 120-step boss telegraph). */
export function onSector3HostileDefeated(
  runState: Sector3ZoneRunState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return onFloorHostileDefeated(runState.descent, hostileId, playerPos, walkableTiles);
}

/** Advances the active Sector 3 floor descent by `steps` deterministic 1/60 s simulation steps. */
export function stepSector3ZoneRun(
  runState: Sector3ZoneRunState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return stepSectorFloorDescent(runState.descent, steps);
}

/** Advances one-way through the open Descent Gate to the next sequential floor, sealing the previous floor. */
export function descendSector3Floor(
  runState: Sector3ZoneRunState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return descendToNextFloor(runState.descent, nextFloorHostiles, options);
}

/** Enforces strict one-way descent in Sector 3 by rejecting backtracking to sealed floors. */
export function attemptSector3Backtrack(
  runState: Sector3ZoneRunState,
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

/** Resolves final-floor local boss defeat, opening the extraction gate and marking the Sector 3 zone cleared. */
export function defeatSector3FinalFloorBoss(
  runState: Sector3ZoneRunState,
  options: OnLocalBossDefeatedOptions = {},
): DefeatSector3BossResult {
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

  const progressResult = markSector3ZoneCleared(runState.progress, runState.activeZoneId, {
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

/** Extracts from the active Sector 3 zone, saving the current floor checkpoint for resume on next entry. */
export function extractSector3Zone(runState: Sector3ZoneRunState): ExtractSector3ZoneResult {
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

  runState.progress = saveSector3FloorCheckpoint(runState.progress, zoneId, descent.currentFloor);
  const savedFloor = getSector3FloorCheckpoint(runState.progress, zoneId);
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

/** Handles player death in Sector 3 by resetting the active zone's floor checkpoint back to Floor `1`. */
export function onSector3PlayerDeath(runState: Sector3ZoneRunState): Sector3PlayerDeathResult {
  const zoneId = runState.activeZoneId;
  if (!zoneId) {
    return {
      ok: false,
      zoneId: null,
      resetFloor: 1,
      progress: runState.progress,
    };
  }

  runState.progress = resetSector3FloorCheckpointOnDeath(runState.progress, zoneId);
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
