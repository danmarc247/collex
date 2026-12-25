/**
 * Pure headless Sector 2 Zone Progression, Canonical Fixed Levels (Lv 7 / 9 / 11),
 * Fixed 3 / 4 / 5 Floor Counts, Floor Checkpoints,
 * and Outpost III (`hub_gallery`) Pre-Exit Lore Gate (`src/sim/systems/sector2Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sectorProgress.ts` conventions for Sector II (`hub_foundry`):
 * `sodium_lightbox` (3 floors, Lv 7) -> `ferrofluid_forge` (4 floors, Lv 9) -> `amber_dew` (5 floors, Lv 11).
 *
 * A run through a Zone lives in `flow/sector2/`.
 * Driven by the shared parameterized engine in `sectorProgress/`.
 */

import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import { BOSS_LEVEL_DELTA } from '../enemies';
import type { HubId } from '../level/hubs/types';
import {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
} from './sectorProgress';
import { createSectorProgressEngine } from './sectorProgress/engine';
import { buildSectorOverviewCore } from './sectorProgress/overview';
import { OutpostGateStateSchema } from './sectorProgress/schema';
import type {
  GateSnapshot,
  HubTravelCheckResultOf,
  LevelResolveOptions,
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResultOf,
  NextHubUnlockedEventOf,
  OutpostGateState,
  ProgressEventOf,
  ZoneClearanceProgressInput,
  ZoneClearedEventOf,
  ZoneOverviewEntryOf,
  ZoneOverviewSpec,
} from './sectorProgress/types';
import { resolveBossLevelFor, resolveZoneLevelFor } from './sectorProgress/zoneRules';
import { OUTPOST_3_HUB_ID, OUTPOST_GATE_STATES } from './sectorProgress/zones.data';

export const SECTOR2_ZONE_IDS = SECTOR_CATALOG[2].zoneTilesets;
export type Sector2ZoneId = (typeof SECTOR2_ZONE_IDS)[number];

export const OUTPOST3_GATE_STATES = OUTPOST_GATE_STATES;
export type Outpost3GateState = OutpostGateState;
export const Outpost3GateStateSchema = OutpostGateStateSchema;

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

export type Sector2ZoneSpec = ZoneOverviewSpec<Sector2ZoneId, 4 | 5 | 6, Sector2ZoneBossId>;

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

export type Sector2LevelResolveOptions = LevelResolveOptions;

export interface Sector2ProgressState {
  readonly zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>;
  readonly outpost3GateState: Outpost3GateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector2ZoneId, number>>;
}

export type Sector2ZoneClearedEvent = ZoneClearedEventOf<Sector2ZoneId>;
export type Outpost3UnlockedEvent = NextHubUnlockedEventOf<'hub_gallery', Sector2ZoneId>;
export type Sector2ProgressEvent = ProgressEventOf<'hub_gallery', Sector2ZoneId>;
export type MarkSector2ZoneResult = MarkZoneResultOf<Sector2ProgressState, 'hub_gallery', Sector2ZoneId>;
export type Sector2ZoneOverviewEntry = ZoneOverviewEntryOf<Sector2ZoneId, 4 | 5 | 6>;
export type Sector2HubTravelCheckResult = HubTravelCheckResultOf<Sector2ZoneId>;
export type MarkSector2ZoneInProgressOptions = MarkZoneInProgressOptions;
export type MarkSector2ZoneClearedOptions = MarkZoneClearedOptions;
export type Sector2ClearanceProgressInput = ZoneClearanceProgressInput<Sector2ZoneId>;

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

const sector2Engine = createSectorProgressEngine<Sector2ZoneId, 'hub_gallery', Sector2ProgressState>({
  sectorLabel: 'Sector 2',
  nextOutpostLabel: 'Outpost III',
  zoneIds: SECTOR2_ZONE_IDS,
  maxFloors: SECTOR2_ZONE_MAX_FLOORS,
  finalZoneId: 'amber_dew',
  baseHubs: [OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID],
  nextHubId: 'hub_gallery',
  laterHubIds: ['hub_bleach', 'hub_collapse'],
  awaitingExitLorePrompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
  requireBossDefeatedForClearance: false,
  acceptJsonString: false,
  fields: {
    gateState: 'outpost3GateState',
    transitAuthorized: 'foundryTransitAuthorized',
    telemetrySealSigned: 'foundryTelemetrySealSigned',
    canAccessNextHub: 'canAccessOutpost3',
  },
  readGate: (state): GateSnapshot => ({
    gateState: state.outpost3GateState,
    transitAuthorized: state.foundryTransitAuthorized,
    telemetrySealSigned: state.foundryTelemetrySealSigned,
    canAccessNextHub: state.canAccessOutpost3,
    entryAuthorized: true,
  }),
  buildState: (zones, gate, unlockedHubs, floorCheckpoints): Sector2ProgressState => ({
    zones,
    outpost3GateState: gate.gateState,
    foundryTransitAuthorized: gate.transitAuthorized,
    foundryTelemetrySealSigned: gate.telemetrySealSigned,
    canAccessOutpost3: gate.canAccessNextHub,
    unlockedHubs,
    floorCheckpoints,
  }),
});

export const Sector2ProgressSchema = sector2Engine.schema;

/** Creates a fresh Sector 2 progress state with all combat zones `'uncleared'` and Outpost III locked. */
export function createSector2ProgressState(): Sector2ProgressState {
  return sector2Engine.createState();
}

/** Parses unknown persisted Sector 2 progress data; returns `null` if non-nullish input violates schema. */
export const parseSector2Progress = sector2Engine.parse;

/** Parses persisted Sector 2 progress data, falling back to clean initial defaults when invalid or missing. */
export const parseSector2ProgressOrDefault = sector2Engine.parseOrDefault;

export const getSector2FloorCheckpoint = sector2Engine.getFloorCheckpoint;
export const saveSector2FloorCheckpoint = sector2Engine.saveFloorCheckpoint;
export const resetSector2FloorCheckpointOnDeath = sector2Engine.resetFloorCheckpointOnDeath;

export const markSector2ZoneInProgress = sector2Engine.markZoneInProgress;
export const markSector2ZoneCleared = sector2Engine.markZoneCleared;
export const syncSector2ZoneFromSectorClearance = sector2Engine.syncZoneFromSectorClearance;

export const canTravelFromSector2ToHub = sector2Engine.canTravelToHub;
export const isSector2ZoneUnlocked = sector2Engine.isZoneUnlocked;

/** Returns the static canonical specification for a Sector 2 zone. */
export function getSector2ZoneSpec(zoneId: Sector2ZoneId): Sector2ZoneSpec {
  return SECTOR2_ZONE_SPECS[zoneId];
}

/** Resolves the active Zone Level for a Sector 2 zone (`7 | 9 | 11`, or `playerLevel` under dynamic scaling). */
export function resolveSector2ZoneLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  return resolveZoneLevelFor(SECTOR2_FIXED_ZONE_LEVELS, zoneId, options);
}

/** Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 2 zone. */
export function resolveSector2BossLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  return resolveBossLevelFor(SECTOR2_FIXED_ZONE_LEVELS, zoneId, options);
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
  const result = sector2Engine.applyPreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.foundryTransitAuthorized),
    grantBoth ? true : Boolean(options.foundryTelemetrySealSigned),
    options.tick ?? 0,
  );
  return {
    state: result.state,
    changed: result.changed,
    authorized: result.authorized,
    outpost3GateState: result.gateState,
    events: result.events,
    nextHubUnlocked: result.nextHubUnlocked,
  };
}

/** Aggregates Sector 2 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector2Overview(state: Sector2ProgressState): Sector2Overview {
  const core = buildSectorOverviewCore(sector2Engine.config, SECTOR2_ZONE_SPECS, state);
  return {
    ...core,
    outpost3GateState: state.outpost3GateState,
    foundryTransitAuthorized: state.foundryTransitAuthorized,
    foundryTelemetrySealSigned: state.foundryTelemetrySealSigned,
    canAccessOutpost3: state.canAccessOutpost3,
  };
}

export {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
};
