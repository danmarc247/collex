/**
 * Pure headless Sector 1 Zone Clearance Overview, Outpost II Hub Gate,
 * and Final Map Lock Invariant (`src/sim/systems/sectorProgress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Tracks clearance (`'uncleared' | 'in_progress' | 'cleared'`) and boss defeat state
 * for every Sector 1 combat zone (`corroded_noir`, `subdeck_media`, `cyanotype_vault`).
 *
 * Driven by the shared parameterized engine in `sectorProgress/`.
 */

import type { HubId } from '../level/hubs/types';
import { createSectorProgressEngine } from './sectorProgress/engine';
import { HubIdSchema, Outpost2GateStateSchema, ZoneClearanceStatusSchema } from './sectorProgress/schema';
import type {
  GateSnapshot,
  HubTravelCheckResultOf,
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResultOf,
  NextHubUnlockedEventOf,
  ProgressEventOf,
  ZoneClearanceProgressInput,
  ZoneClearedEventOf,
  ZoneProgress,
} from './sectorProgress/types';
import {
  AWAITING_EXIT_LORE_PROMPT,
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST2_GATE_STATES,
  type Outpost2GateState,
  SECTOR1_ZONE_CLEAR_LORE,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  SECTOR1_ZONE_MAX_FLOORS,
  type Sector1ZoneId,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
} from './sectorProgress/zones.data';

export interface SectorProgressState {
  readonly zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>;
  readonly outpost2GateState: Outpost2GateState;
  readonly krollTransitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessOutpost2: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector1ZoneId, number>>;
}

export type ZoneClearedEvent = ZoneClearedEventOf<Sector1ZoneId>;
export type NextHubUnlockedEvent = NextHubUnlockedEventOf<'hub_foundry', Sector1ZoneId>;
export type SectorProgressEvent = ProgressEventOf<'hub_foundry', Sector1ZoneId>;
export type MarkZoneResult = MarkZoneResultOf<SectorProgressState, 'hub_foundry', Sector1ZoneId>;
export type HubTravelCheckResult = HubTravelCheckResultOf<Sector1ZoneId>;
export type SectorClearanceProgressInput = ZoneClearanceProgressInput<Sector1ZoneId>;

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

const sector1Engine = createSectorProgressEngine<Sector1ZoneId, 'hub_foundry', SectorProgressState>({
  sectorLabel: 'Sector 1',
  nextOutpostLabel: 'Outpost II',
  zoneIds: SECTOR1_ZONE_IDS,
  maxFloors: SECTOR1_ZONE_MAX_FLOORS,
  finalZoneId: 'cyanotype_vault',
  baseHubs: [OUTPOST_1_HUB_ID],
  nextHubId: 'hub_foundry',
  laterHubIds: ['hub_gallery', 'hub_bleach', 'hub_collapse'],
  awaitingExitLorePrompt: AWAITING_EXIT_LORE_PROMPT,
  requireBossDefeatedForClearance: false,
  acceptJsonString: false,
  fields: {
    gateState: 'outpost2GateState',
    transitAuthorized: 'krollTransitAuthorized',
    telemetrySealSigned: 'telemetrySealSigned',
    canAccessNextHub: 'canAccessOutpost2',
  },
  readGate: (state): GateSnapshot => ({
    gateState: state.outpost2GateState,
    transitAuthorized: state.krollTransitAuthorized,
    telemetrySealSigned: state.telemetrySealSigned,
    canAccessNextHub: state.canAccessOutpost2,
    entryAuthorized: true,
  }),
  buildState: (zones, gate, unlockedHubs, floorCheckpoints): SectorProgressState => ({
    zones,
    outpost2GateState: gate.gateState,
    krollTransitAuthorized: gate.transitAuthorized,
    telemetrySealSigned: gate.telemetrySealSigned,
    canAccessOutpost2: gate.canAccessNextHub,
    unlockedHubs,
    floorCheckpoints,
  }),
});

export const SectorProgressSchema = sector1Engine.schema;

/** Creates a fresh Sector 1 progress state with all combat zones `'uncleared'` and Outpost II locked. */
export function createSectorProgressState(): SectorProgressState {
  return sector1Engine.createState();
}

/** Parses unknown persisted progress data; returns `null` if non-nullish input violates the schema. */
export const parseSectorProgress = sector1Engine.parse;

/** Parses persisted progress data, falling back to clean initial defaults when invalid or missing. */
export const parseSectorProgressOrDefault = sector1Engine.parseOrDefault;

export const getFloorCheckpoint = sector1Engine.getFloorCheckpoint;
export const saveFloorCheckpoint = sector1Engine.saveFloorCheckpoint;
export const resetFloorCheckpointOnDeath = sector1Engine.resetFloorCheckpointOnDeath;

export const markZoneInProgress = sector1Engine.markZoneInProgress;
export const markZoneCleared = sector1Engine.markZoneCleared;
export const syncZoneFromSectorClearance = sector1Engine.syncZoneFromSectorClearance;

export const canTravelToHub = sector1Engine.canTravelToHub;
export const isZoneUnlocked = sector1Engine.isZoneUnlocked;

function toAuthorizeOutpost2Result(
  state: SectorProgressState,
  grantKrollTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost2Result {
  const result = sector1Engine.applyPreExitGateFlags(state, grantKrollTransit, grantTelemetrySeal, tickInput);
  return {
    state: result.state,
    changed: result.changed,
    authorized: result.authorized,
    outpost2GateState: result.gateState,
    events: result.events,
    nextHubUnlocked: result.nextHubUnlocked,
  };
}

/** Records Vesper Kroll's Sector 01 transit authorization sign-off. */
export function authorizeKrollTransit(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return toAuthorizeOutpost2Result(state, true, false, options.tick ?? 0);
}

/** Records completion of the Final Outpost-04 Telemetry Seal. */
export function signOutpostTelemetrySeal(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return toAuthorizeOutpost2Result(state, false, true, options.tick ?? 0);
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
  return toAuthorizeOutpost2Result(
    state,
    grantBoth ? true : Boolean(options.krollTransitAuthorized),
    grantBoth ? true : Boolean(options.telemetrySealSigned),
    options.tick ?? 0,
  );
}

export type {
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  Outpost2GateState,
  Sector1ZoneId,
  ZoneClearanceStatus,
  ZoneProgress,
};
export {
  AWAITING_EXIT_LORE_PROMPT,
  HUB_IDS,
  HubIdSchema,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST2_GATE_STATES,
  Outpost2GateStateSchema,
  SECTOR1_ZONE_CLEAR_LORE,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  SECTOR1_ZONE_MAX_FLOORS,
  ZONE_CLEARANCE_STATUSES,
  ZoneClearanceStatusSchema,
};
