/**
 * Pure headless Sector 3 (`SECTOR III — GALLERY & OPTIC`) Zone Progression,
 * Canonical Fixed Levels (Lv 13 / 15 / 17), Fixed 3 / 4 / 5 Floor Counts,
 * Floor Checkpoints and Outpost IV (`hub_bleach`)
 * Pre-Exit Briefing & Optic Telemetry Gate (`src/sim/systems/sector3Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sector2Progress.ts` conventions for Sector III (`hub_gallery`):
 * `bloom_gallery` (3 floors, Lv 13) -> `triptych_monolith` (4 floors, Lv 15) -> `polarized_prism` (5 floors, Lv 17).
 *
 * A run through a Zone lives in `flow/sector3/`.
 * Driven by the shared parameterized engine in `sectorProgress/`.
 */

import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import { BOSS_LEVEL_DELTA } from '../enemies';
import { GALLERY_ZONE_NAMES } from '../level';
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
import { OUTPOST_3_HUB_ID, OUTPOST_4_HUB_ID, OUTPOST_GATE_STATES } from './sectorProgress/zones.data';

export const SECTOR3_ID = 3 as const;
export const SECTOR3_CODE = 'III' as const;
export const SECTOR3_NAME = 'SECTOR III — GALLERY & OPTIC' as const;

export const SECTOR3_ZONE_IDS = SECTOR_CATALOG[3].zoneTilesets;
export type Sector3ZoneId = (typeof SECTOR3_ZONE_IDS)[number];

export const OUTPOST4_GATE_STATES = OUTPOST_GATE_STATES;
export type Outpost4GateState = OutpostGateState;
export const Outpost4GateStateSchema = OutpostGateStateSchema;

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

export const SECTOR3_ZONE_LABELS: Readonly<Record<Sector3ZoneId, string>> = GALLERY_ZONE_NAMES;

export type Sector3ZoneBossId = 'ultraviolet_choreographer' | 'three_panel_warden' | 'ruby_chevron_prime';

export type Sector3ZoneConfig = ZoneOverviewSpec<Sector3ZoneId, 7 | 8 | 9, Sector3ZoneBossId>;

export const SECTOR3_ZONE_CONFIGS: Readonly<Record<Sector3ZoneId, Sector3ZoneConfig>> = Object.freeze({
  bloom_gallery: Object.freeze({
    zoneId: 'bloom_gallery',
    label: SECTOR3_ZONE_LABELS.bloom_gallery,
    campaignZoneNumber: 7,
    floors: SECTOR3_ZONE_MAX_FLOORS.bloom_gallery,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.bloom_gallery,
    bossId: 'ultraviolet_choreographer',
    bossName: 'ULTRAVIOLET REGULATOR',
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

export type Sector3LevelResolveOptions = LevelResolveOptions;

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

export type Sector3ZoneClearedEvent = ZoneClearedEventOf<Sector3ZoneId>;
export type Outpost4UnlockedEvent = NextHubUnlockedEventOf<'hub_bleach', Sector3ZoneId>;
export type Sector3ProgressEvent = ProgressEventOf<'hub_bleach', Sector3ZoneId>;
export type MarkSector3ZoneResult = MarkZoneResultOf<Sector3ProgressState, 'hub_bleach', Sector3ZoneId>;
export type Sector3ZoneOverviewEntry = ZoneOverviewEntryOf<Sector3ZoneId, 7 | 8 | 9>;
export type Sector3HubTravelCheckResult = HubTravelCheckResultOf<Sector3ZoneId>;
export type MarkSector3ZoneInProgressOptions = MarkZoneInProgressOptions;
export type MarkSector3ZoneClearedOptions = MarkZoneClearedOptions;
export type Sector3ClearanceProgressInput = ZoneClearanceProgressInput<Sector3ZoneId>;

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

const sector3Engine = createSectorProgressEngine<Sector3ZoneId, 'hub_bleach', Sector3ProgressState>({
  sectorLabel: 'Sector 3',
  nextOutpostLabel: 'Outpost IV',
  zoneIds: SECTOR3_ZONE_IDS,
  maxFloors: SECTOR3_ZONE_MAX_FLOORS,
  finalZoneId: 'polarized_prism',
  baseHubs: [OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID],
  entryHub: {
    hubId: OUTPOST_3_HUB_ID,
    deniedReason: 'OUTPOST3_NOT_AUTHORIZED',
  },
  nextHubId: 'hub_bleach',
  laterHubIds: ['hub_collapse'],
  awaitingExitLorePrompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
  requireBossDefeatedForClearance: true,
  acceptJsonString: true,
  fields: {
    gateState: 'outpost4GateState',
    transitAuthorized: 'galleryTransitAuthorized',
    telemetrySealSigned: 'galleryTelemetrySealSigned',
    canAccessNextHub: 'canAccessOutpost4',
    entryAuthorized: 'outpost3Authorized',
  },
  readGate: (state): GateSnapshot => ({
    gateState: state.outpost4GateState,
    transitAuthorized: state.galleryTransitAuthorized,
    telemetrySealSigned: state.galleryTelemetrySealSigned,
    canAccessNextHub: state.canAccessOutpost4,
    entryAuthorized: state.outpost3Authorized,
  }),
  buildState: (zones, gate, unlockedHubs, floorCheckpoints): Sector3ProgressState => ({
    zones,
    outpost3Authorized: gate.entryAuthorized,
    outpost4GateState: gate.gateState,
    galleryTransitAuthorized: gate.transitAuthorized,
    galleryTelemetrySealSigned: gate.telemetrySealSigned,
    canAccessOutpost4: gate.canAccessNextHub,
    unlockedHubs,
    floorCheckpoints,
  }),
});

export const Sector3ProgressSchema = sector3Engine.schema;

/**
 * Creates a fresh Sector 3 progress state with all combat zones `'uncleared'` and Outpost IV locked.
 * By default `outpost3Authorized` is `false` until Outpost III (`hub_gallery`) transit is authorized.
 */
export function createSector3ProgressState(options: CreateSector3ProgressOptions = {}): Sector3ProgressState {
  return sector3Engine.createState({
    outpost3Authorized: options.outpost3Authorized ?? false,
  });
}

/**
 * Parses unknown persisted Sector 3 progress data (plain object or JSON string).
 * Returns `null` if non-nullish input is malformed JSON or violates schema constraints.
 */
export const parseSector3Progress = sector3Engine.parse;

/** Parses persisted Sector 3 progress data, falling back to clean initial defaults when invalid or missing. */
export const parseSector3ProgressOrDefault = sector3Engine.parseOrDefault;

export const getSector3FloorCheckpoint = sector3Engine.getFloorCheckpoint;
export const saveSector3FloorCheckpoint = sector3Engine.saveFloorCheckpoint;
export const resetSector3FloorCheckpointOnDeath = sector3Engine.resetFloorCheckpointOnDeath;

export const markSector3ZoneInProgress = sector3Engine.markZoneInProgress;
export const markSector3ZoneCleared = sector3Engine.markZoneCleared;
export const syncSector3ZoneFromSectorClearance = sector3Engine.syncZoneFromSectorClearance;

export const canTravelFromSector3ToHub = sector3Engine.canTravelToHub;
export const isSector3ZoneUnlocked = sector3Engine.isZoneUnlocked;

/** Authorizes Outpost III (`hub_gallery`) entry for Sector 3, unlocking `bloom_gallery`. */
export const authorizeOutpost3ForSector3 = sector3Engine.authorizeEntryHub;

/** Returns the static canonical configuration for a Sector 3 zone. */
export function getSector3ZoneConfig(zoneId: Sector3ZoneId): Sector3ZoneConfig {
  return SECTOR3_ZONE_CONFIGS[zoneId];
}

/** Alias of `getSector3ZoneConfig` mirroring `sector2Progress.ts`. */
export const getSector3ZoneSpec = getSector3ZoneConfig;

/** Resolves the active Zone Level for a Sector 3 zone (`13 | 15 | 17`, or `playerLevel` under dynamic scaling). */
export function resolveSector3ZoneLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  return resolveZoneLevelFor(SECTOR3_FIXED_ZONE_LEVELS, zoneId, options);
}

/** Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 3 zone. */
export function resolveSector3BossLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  return resolveBossLevelFor(SECTOR3_FIXED_ZONE_LEVELS, zoneId, options);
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
  const result = sector3Engine.applyPreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.galleryTransitAuthorized),
    grantBoth ? true : Boolean(options.galleryTelemetrySealSigned),
    options.tick ?? 0,
  );
  return {
    state: result.state,
    changed: result.changed,
    authorized: result.authorized,
    outpost4GateState: result.gateState,
    events: result.events,
    nextHubUnlocked: result.nextHubUnlocked,
  };
}

/**
 * Convenience alias for completing the Outpost III Pre-Exit Briefing & Optic Telemetry Seal
 * to authorize Outpost IV (`hub_bleach`) transit.
 */
export const completeSector3PreExitBriefing = authorizeOutpost4Exit;

/** Aggregates Sector 3 zone clearance labels, levels, floor counts, statuses, and remaining zone IDs. */
export function getSector3Overview(state: Sector3ProgressState): Sector3Overview {
  const core = buildSectorOverviewCore(sector3Engine.config, SECTOR3_ZONE_CONFIGS, state);
  return {
    ...core,
    outpost3Authorized: state.outpost3Authorized,
    outpost4GateState: state.outpost4GateState,
    galleryTransitAuthorized: state.galleryTransitAuthorized,
    galleryTelemetrySealSigned: state.galleryTelemetrySealSigned,
    canAccessOutpost4: state.canAccessOutpost4,
  };
}

export {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
};
