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
  readonly canAccessOutpost2: boolean;
  readonly unlockedHubs: readonly HubId[];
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
  readonly canAccessOutpost2: boolean;
  readonly summaryLabel: string;
}

export interface HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly reason: string | null;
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
export const HubIdSchema = z.enum(HUB_IDS);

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

function buildUnlockedHubs(existing: readonly HubId[], allSector1Cleared: boolean): HubId[] {
  const unlocked = new Set<HubId>([OUTPOST_1_HUB_ID]);
  for (const hub of existing) {
    if (hub !== OUTPOST_2_HUB_ID) {
      unlocked.add(hub);
    }
  }
  if (allSector1Cleared) {
    unlocked.add(OUTPOST_2_HUB_ID);
  }
  return Array.from(unlocked);
}

/**
 * Backward-compatible Zod schema for persisted Sector 1 zone progression and hub gating.
 * Missing or partial payloads safely default to all Sector 1 zones `'uncleared'` and Outpost II locked.
 */
export const SectorProgressSchema = z
  .object({
    zones: RawZonesMapSchema,
    canAccessOutpost2: z.boolean().optional(),
    unlockedHubs: z.array(HubIdSchema).optional(),
  })
  .prefault({})
  .transform((raw): SectorProgressState => {
    const zones: Record<Sector1ZoneId, ZoneProgress> = {
      corroded_noir: normalizeZoneEntry(raw.zones.corroded_noir),
      subdeck_media: normalizeZoneEntry(raw.zones.subdeck_media),
      cyanotype_vault: normalizeZoneEntry(raw.zones.cyanotype_vault),
    };
    const allCleared = areAllSector1ZonesCleared(zones);
    const unlockedHubs = buildUnlockedHubs(raw.unlockedHubs ?? [OUTPOST_1_HUB_ID], allCleared);
    return {
      zones,
      canAccessOutpost2: allCleared,
      unlockedHubs,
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

  return {
    state: {
      zones: nextZones,
      canAccessOutpost2: areAllSector1ZonesCleared(nextZones),
      unlockedHubs: buildUnlockedHubs(state.unlockedHubs, areAllSector1ZonesCleared(nextZones)),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 1 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Emits `nextHubUnlocked` (`hubId: 'hub_foundry'`) when the final Sector 1 zone transitions to `'cleared'`.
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

  const wasOutpost2Accessible = areAllSector1ZonesCleared(state.zones);
  const nextZones: Record<Sector1ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const nowOutpost2Accessible = areAllSector1ZonesCleared(nextZones);
  const nextState: SectorProgressState = {
    zones: nextZones,
    canAccessOutpost2: nowOutpost2Accessible,
    unlockedHubs: buildUnlockedHubs(state.unlockedHubs, nowOutpost2Accessible),
  };

  const zoneClearedEvent: ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: NextHubUnlockedEvent | null =
    !wasOutpost2Accessible && nowOutpost2Accessible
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
    canAccessOutpost2: allCleared,
    summaryLabel: `${clearedCount} / ${totalCount} ZONES CLEARED`,
  };
}

/**
 * Strict hub travel gate. Blocks Outpost II (`hub_foundry`) and later hubs until all Sector 1
 * zones reach `'cleared'`, returning the remaining uncleared Sector 1 zone IDs when blocked.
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
