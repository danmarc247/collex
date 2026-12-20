/**
 * Pure headless Sector 1 Zone Clearance Overview, Outpost II Hub Gate,
 * and Final Map Lock Invariant (`src/sim/systems/sectorProgress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Tracks clearance (`'uncleared' | 'in_progress' | 'cleared'`) and boss defeat state
 * for every Sector 1 combat zone (`corroded_noir`, `subdeck_media`, `cyanotype_vault`).
 */

import { z } from 'zod';
import type { HubId } from '../level/hubs/types';

export const HUB_IDS = [
  'projection_sanctuary',
  'hub_foundry',
  'hub_gallery',
  'hub_bleach',
  'hub_collapse',
] as const satisfies readonly HubId[];

export const OUTPOST_1_HUB_ID: HubId = 'projection_sanctuary';
export const OUTPOST_2_HUB_ID: HubId = 'hub_foundry';

export const SECTOR1_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneId = (typeof SECTOR1_ZONE_IDS)[number];

export const ZONE_CLEARANCE_STATUSES = ['uncleared', 'in_progress', 'cleared'] as const;
export type ZoneClearanceStatus = (typeof ZONE_CLEARANCE_STATUSES)[number];

export const OUTPOST2_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost2GateState = (typeof OUTPOST2_GATE_STATES)[number];

export const AWAITING_EXIT_LORE_PROMPT =
  'Complete Vesper Kroll transit authorization & Outpost-04 telemetry seal before departing to Outpost II.';

export const SECTOR1_ZONE_MAX_FLOORS: Readonly<Record<Sector1ZoneId, number>> = Object.freeze({
  corroded_noir: 3,
  subdeck_media: 4,
  cyanotype_vault: 5,
});

export const SECTOR1_ZONE_LABELS: Readonly<Record<Sector1ZoneId, string>> = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
});

export interface ZoneProgress {
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface SectorProgressState {
  readonly zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>;
  readonly outpost2GateState: Outpost2GateState;
  readonly krollTransitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessOutpost2: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector1ZoneId, number>>;
}

export interface ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector1ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface NextHubUnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_foundry';
  readonly triggeredByZoneId: Sector1ZoneId;
  readonly tick: number;
}

export type SectorProgressEvent = ZoneClearedEvent | NextHubUnlockedEvent;

export interface MarkZoneResult {
  readonly state: SectorProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly SectorProgressEvent[];
  readonly nextHubUnlocked: NextHubUnlockedEvent | null;
}

export interface Sector1ZoneOverviewEntry {
  readonly zoneId: Sector1ZoneId;
  readonly label: string;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector1Overview {
  readonly zones: readonly Sector1ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly allCleared: boolean;
  readonly outpost2GateState: Outpost2GateState;
  readonly krollTransitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessOutpost2: boolean;
  readonly summaryLabel: string;
}

export interface HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost2Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost2ExitOptions {
  readonly krollTransitAuthorized?: boolean;
  readonly telemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost2Result {
  readonly state: SectorProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost2GateState: Outpost2GateState;
  readonly events: readonly SectorProgressEvent[];
  readonly nextHubUnlocked: NextHubUnlockedEvent | null;
}

export interface MarkZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface SectorClearanceProgressInput {
  readonly zoneId: Sector1ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}

export const Sector1ZoneIdSchema = z.enum(SECTOR1_ZONE_IDS);
export const ZoneClearanceStatusSchema = z.enum(ZONE_CLEARANCE_STATUSES);
export const Outpost2GateStateSchema = z.enum(OUTPOST2_GATE_STATES);
export const HubIdSchema = z.enum(HUB_IDS);

const RawFloorCheckpointsSchema = z
  .object({
    corroded_noir: z.number().int().min(1).max(SECTOR1_ZONE_MAX_FLOORS.corroded_noir).optional(),
    subdeck_media: z.number().int().min(1).max(SECTOR1_ZONE_MAX_FLOORS.subdeck_media).optional(),
    cyanotype_vault: z.number().int().min(1).max(SECTOR1_ZONE_MAX_FLOORS.cyanotype_vault).optional(),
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
    corroded_noir: RawZoneProgressSchema,
    subdeck_media: RawZoneProgressSchema,
    cyanotype_vault: RawZoneProgressSchema,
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

function areAllSector1ZonesCleared(zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>): boolean {
  return SECTOR1_ZONE_IDS.every((id) => zones[id].status === 'cleared');
}

function collectRemainingSector1ZoneIds(
  zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>,
): Sector1ZoneId[] {
  const remaining: Sector1ZoneId[] = [];
  for (const id of SECTOR1_ZONE_IDS) {
    if (zones[id].status !== 'cleared') {
      remaining.push(id);
    }
  }
  return remaining;
}

function buildUnlockedHubs(existing: readonly HubId[], outpost2Authorized: boolean): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_2_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (outpost2Authorized) {
    unlocked.add(OUTPOST_2_HUB_ID);
  }
  return Array.from(unlocked);
}

function resolveOutpost2Gate(
  zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>,
  krollTransitAuthorized: boolean,
  telemetrySealSigned: boolean,
): { readonly outpost2GateState: Outpost2GateState; readonly canAccessOutpost2: boolean } {
  if (!areAllSector1ZonesCleared(zones)) {
    return {
      outpost2GateState: 'locked_zones',
      canAccessOutpost2: false,
    };
  }
  if (krollTransitAuthorized && telemetrySealSigned) {
    return {
      outpost2GateState: 'authorized_open',
      canAccessOutpost2: true,
    };
  }
  return {
    outpost2GateState: 'awaiting_exit_lore',
    canAccessOutpost2: false,
  };
}

function clampFloorCheckpoint(zoneId: Sector1ZoneId, floorIndex: number): number {
  const maxFloors = SECTOR1_ZONE_MAX_FLOORS[zoneId];
  if (!Number.isFinite(floorIndex)) {
    return 1;
  }
  return Math.max(1, Math.min(maxFloors, Math.floor(floorIndex)));
}

/**
 * Backward-compatible Zod schema for persisted Sector 1 zone progression and hub gating.
 * Missing or partial payloads safely default to all Sector 1 zones `'uncleared'` and Outpost II locked.
 * Legacy saves with all 3 zones cleared and `canAccessOutpost2: true` (without explicit gate flags)
 * migrate cleanly to `'authorized_open'` so returning players are never softlocked.
 */
export const SectorProgressSchema = z
  .object({
    zones: RawZonesMapSchema,
    outpost2GateState: Outpost2GateStateSchema.optional(),
    krollTransitAuthorized: z.boolean().optional(),
    telemetrySealSigned: z.boolean().optional(),
    canAccessOutpost2: z.boolean().optional(),
    unlockedHubs: z.array(HubIdSchema).optional(),
    floorCheckpoints: RawFloorCheckpointsSchema,
  })
  .prefault({})
  .transform((raw): SectorProgressState => {
    const zones: Record<Sector1ZoneId, ZoneProgress> = {
      corroded_noir: normalizeZoneEntry(raw.zones.corroded_noir),
      subdeck_media: normalizeZoneEntry(raw.zones.subdeck_media),
      cyanotype_vault: normalizeZoneEntry(raw.zones.cyanotype_vault),
    };
    const allCleared = areAllSector1ZonesCleared(zones);
    const legacyPreGateAuthorized =
      allCleared &&
      raw.krollTransitAuthorized === undefined &&
      raw.telemetrySealSigned === undefined &&
      (raw.outpost2GateState === 'authorized_open' ||
        (raw.outpost2GateState === undefined && raw.canAccessOutpost2 === true));

    const krollTransitAuthorized = legacyPreGateAuthorized ? true : (raw.krollTransitAuthorized ?? false);
    const telemetrySealSigned = legacyPreGateAuthorized ? true : (raw.telemetrySealSigned ?? false);
    const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(
      zones,
      krollTransitAuthorized,
      telemetrySealSigned,
    );
    const unlockedHubs = buildUnlockedHubs(raw.unlockedHubs ?? [OUTPOST_1_HUB_ID], canAccessOutpost2);

    const floorCheckpoints: Partial<Record<Sector1ZoneId, number>> = {};
    for (const id of SECTOR1_ZONE_IDS) {
      const cp = raw.floorCheckpoints[id];
      if (cp !== undefined) {
        floorCheckpoints[id] = clampFloorCheckpoint(id, cp);
      }
    }

    return {
      zones,
      outpost2GateState,
      krollTransitAuthorized,
      telemetrySealSigned,
      canAccessOutpost2,
      unlockedHubs,
      floorCheckpoints,
    };
  });

/** Creates a fresh Sector 1 progress state with all combat zones `'uncleared'` and Outpost II locked. */
export function createSectorProgressState(): SectorProgressState {
  return SectorProgressSchema.parse({});
}

/** Parses unknown persisted progress data; returns `null` if non-nullish input violates the schema. */
export function parseSectorProgress(raw: unknown): SectorProgressState | null {
  if (raw === undefined || raw === null) {
    return createSectorProgressState();
  }
  const parsed = SectorProgressSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Parses persisted progress data, falling back to clean initial defaults when invalid or missing. */
export function parseSectorProgressOrDefault(raw: unknown): SectorProgressState {
  return parseSectorProgress(raw) ?? createSectorProgressState();
}

/**
 * Sequential Sector 1 zone unlock check:
 * - `corroded_noir` is unlocked initially.
 * - `subdeck_media` unlocks only after `corroded_noir` is `'cleared'`.
 * - `cyanotype_vault` unlocks only after `subdeck_media` (and prior zones) are `'cleared'`.
 */
export function isZoneUnlocked(state: SectorProgressState, zoneId: Sector1ZoneId): boolean {
  const idx = SECTOR1_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR1_ZONE_IDS[i];
    if (prevId && state.zones[prevId].status !== 'cleared') {
      return false;
    }
  }
  return true;
}

/** Returns the saved extraction floor checkpoint for `zoneId` (defaults to Floor `1`). */
export function getFloorCheckpoint(state: SectorProgressState, zoneId: Sector1ZoneId): number {
  const saved = state.floorCheckpoints[zoneId];
  return saved === undefined ? 1 : clampFloorCheckpoint(zoneId, saved);
}

/**
 * Saves the player's current floor (`1..N`) on extraction so the next run in `zoneId`
 * resumes at that floor.
 */
export function saveFloorCheckpoint(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  floorIndex: number,
): SectorProgressState {
  const clamped = clampFloorCheckpoint(zoneId, floorIndex);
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
export function resetFloorCheckpointOnDeath(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
): SectorProgressState {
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
 * Transitions a Sector 1 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markZoneInProgress(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  options: MarkZoneInProgressOptions = {},
): MarkZoneResult {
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

  const nextZones: Record<Sector1ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(
    nextZones,
    state.krollTransitAuthorized,
    state.telemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost2GateState,
      canAccessOutpost2,
      unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 1 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost2GateState` to `'awaiting_exit_lore'` once all 3 Sector 1 zones are cleared
 * (emitting `nextHubUnlocked` only if both pre-exit lore flags are already satisfied).
 */
export function markZoneCleared(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  options: MarkZoneClearedOptions = {},
): MarkZoneResult {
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
    return markZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost2Accessible = state.canAccessOutpost2;
  const nextZones: Record<Sector1ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(
    nextZones,
    state.krollTransitAuthorized,
    state.telemetrySealSigned,
  );
  const nextState: SectorProgressState = {
    ...state,
    zones: nextZones,
    outpost2GateState,
    canAccessOutpost2,
    unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
  };

  const zoneClearedEvent: ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: NextHubUnlockedEvent | null =
    !wasOutpost2Accessible && canAccessOutpost2
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_foundry',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: SectorProgressEvent[] = nextHubUnlockedEvent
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

function applyPreExitGateFlags(
  state: SectorProgressState,
  grantKrollTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost2Result {
  const nextKroll = state.krollTransitAuthorized || grantKrollTransit;
  const nextSeal = state.telemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(state.zones, nextKroll, nextSeal);

  if (
    nextKroll === state.krollTransitAuthorized &&
    nextSeal === state.telemetrySealSigned &&
    outpost2GateState === state.outpost2GateState &&
    canAccessOutpost2 === state.canAccessOutpost2
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost2,
      outpost2GateState: state.outpost2GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost2;
  const nextState: SectorProgressState = {
    ...state,
    krollTransitAuthorized: nextKroll,
    telemetrySealSigned: nextSeal,
    outpost2GateState,
    canAccessOutpost2,
    unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
  };

  const nextHubUnlockedEvent: NextHubUnlockedEvent | null =
    !wasAccessible && canAccessOutpost2
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_foundry',
          triggeredByZoneId: 'cyanotype_vault',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost2,
    outpost2GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Vesper Kroll's Sector 01 transit authorization sign-off. */
export function authorizeKrollTransit(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return applyPreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Final Outpost-04 Telemetry Seal. */
export function signOutpostTelemetrySeal(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return applyPreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost II authorization flags (`krollTransitAuthorized` & `telemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost II and emits
 * `nextHubUnlocked` once all 3 Sector 1 zones are cleared and both flags are true.
 */
export function authorizeOutpost2Exit(
  state: SectorProgressState,
  options: AuthorizeOutpost2ExitOptions = {},
): AuthorizeOutpost2Result {
  const grantBoth = options.krollTransitAuthorized === undefined && options.telemetrySealSigned === undefined;
  return applyPreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.krollTransitAuthorized),
    grantBoth ? true : Boolean(options.telemetrySealSigned),
    options.tick ?? 0,
  );
}

/**
 * Synchronizes a Sector 1 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncZoneFromSectorClearance(
  state: SectorProgressState,
  input: SectorClearanceProgressInput,
): MarkZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markZoneInProgress(state, input.zoneId, {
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

/** Aggregates Sector 1 zone clearance labels, statuses, counts, and remaining zone IDs. */
export function getSector1Overview(state: SectorProgressState): Sector1Overview {
  const zones: Sector1ZoneOverviewEntry[] = [];
  const remainingZoneIds: Sector1ZoneId[] = [];
  let clearedCount = 0;
  let inProgressCount = 0;
  let unclearedCount = 0;

  for (const zoneId of SECTOR1_ZONE_IDS) {
    const entry = state.zones[zoneId];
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
      label: SECTOR1_ZONE_LABELS[zoneId],
      status: entry.status,
      bossDefeated: entry.bossDefeated,
      mapEmptied: entry.mapEmptied,
    });
  }

  const totalCount = SECTOR1_ZONE_IDS.length;
  const allCleared = clearedCount === totalCount;

  return {
    zones,
    clearedCount,
    inProgressCount,
    unclearedCount,
    totalCount,
    remainingZoneIds,
    allCleared,
    outpost2GateState: state.outpost2GateState,
    krollTransitAuthorized: state.krollTransitAuthorized,
    telemetrySealSigned: state.telemetrySealSigned,
    canAccessOutpost2: state.canAccessOutpost2,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}

/**
 * Strict hub travel gate. Blocks Outpost II (`hub_foundry`) and later hubs until all Sector 1
 * zones reach `'cleared'` AND both pre-exit lore authorizations are completed (`'authorized_open'`).
 */
export function canTravelToHub(state: SectorProgressState, hubId: HubId | string): HubTravelCheckResult {
  if (hubId === OUTPOST_1_HUB_ID) {
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  const remainingZoneIds = collectRemainingSector1ZoneIds(state.zones);

  if (hubId === OUTPOST_2_HUB_ID) {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Outpost II locked until Sector 1 zones clear: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost2GateState === 'awaiting_exit_lore' || !state.canAccessOutpost2) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: AWAITING_EXIT_LORE_PROMPT,
      };
    }
    return {
      allowed: true,
      hubId,
      remainingZoneIds: [],
      reason: null,
    };
  }

  if (hubId === 'hub_gallery' || hubId === 'hub_bleach' || hubId === 'hub_collapse') {
    if (remainingZoneIds.length > 0) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds,
        reason: `Sector 1 incomplete; remaining zones: ${remainingZoneIds.join(', ')}`,
      };
    }
    if (state.outpost2GateState === 'awaiting_exit_lore' || !state.canAccessOutpost2) {
      return {
        allowed: false,
        hubId,
        remainingZoneIds: [],
        reason: 'AWAITING_EXIT_LORE',
        prompt: AWAITING_EXIT_LORE_PROMPT,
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

/**
 * Pure read-only final-map lock invariant predicate.
 * Remains `false` until every sector in `requiredSectors` is present in `completedSectors`.
 */
export function isFinalSectorUnlocked(
  completedSectors: Iterable<string>,
  requiredSectors: Iterable<string>,
): boolean {
  const required = Array.from(requiredSectors);
  if (required.length === 0) {
    return false;
  }
  const completed = new Set(completedSectors);
  return required.every((sectorId) => completed.has(sectorId));
}
