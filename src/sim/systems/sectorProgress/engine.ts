/** Factory that binds a SectorProgressConfig into a full sector progression engine. */
import type { z } from 'zod';
import type { HubId } from '../../level/hubs/types';
import { getFloorCheckpointFor, resetFloorCheckpointOnDeathFor, saveFloorCheckpointFor } from './checkpoints';
import { markZoneClearedFor, markZoneInProgressFor, syncZoneFromSectorClearanceFor } from './clearance';
import { applyPreExitGateFlagsFor, authorizeEntryHubFor } from './exitAuthorization';
import {
  createSectorProgressSchema,
  parseSectorProgressOrDefaultWith,
  parseSectorProgressWith,
} from './schema';
import { canTravelToHubFor } from './travel';
import type {
  AuthorizeExitResultCore,
  GateSnapshot,
  HubTravelCheckResultOf,
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResultOf,
  OutpostGateState,
  SectorProgressConfig,
  SectorProgressStateBase,
  ZoneClearanceProgressInput,
  ZoneProgress,
} from './types';
import { isZoneUnlockedFor } from './zoneRules';

export type { GateSnapshot, OutpostGateState, SectorProgressConfig, SectorProgressStateBase, ZoneProgress };

export interface SectorProgressEngine<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
> {
  readonly config: SectorProgressConfig<Z, H, S>;
  readonly schema: z.ZodType<S>;
  createState(initialRaw?: Record<string, unknown>): S;
  parse(raw: unknown): S | null;
  parseOrDefault(raw: unknown): S;
  getFloorCheckpoint(state: S, zoneId: Z): number;
  saveFloorCheckpoint(state: S, zoneId: Z, floorIndex: number): S;
  resetFloorCheckpointOnDeath(state: S, zoneId: Z): S;
  markZoneInProgress(state: S, zoneId: Z, options?: MarkZoneInProgressOptions): MarkZoneResultOf<S, H, Z>;
  markZoneCleared(state: S, zoneId: Z, options?: MarkZoneClearedOptions): MarkZoneResultOf<S, H, Z>;
  syncZoneFromSectorClearance(state: S, input: ZoneClearanceProgressInput<Z>): MarkZoneResultOf<S, H, Z>;
  canTravelToHub(state: S, hubId: HubId | string): HubTravelCheckResultOf<Z>;
  isZoneUnlocked(state: S, zoneId: Z): boolean;
  authorizeEntryHub(state: S): S;
  applyPreExitGateFlags(
    state: S,
    grantTransit: boolean,
    grantSeal: boolean,
    tick?: number,
  ): AuthorizeExitResultCore<S, H, Z>;
}

/** Creates a bound progression engine for a single sector's zone, hub, and gate configuration. */
export function createSectorProgressEngine<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(config: SectorProgressConfig<Z, H, S>): SectorProgressEngine<Z, H, S> {
  const schema = createSectorProgressSchema(config);
  const acceptJsonString = config.acceptJsonString ?? false;
  const createState = (initialRaw: Record<string, unknown> = {}): S => schema.parse(initialRaw);

  return {
    config,
    schema,
    createState,
    parse: (raw) => parseSectorProgressWith(schema, createState, raw, acceptJsonString),
    parseOrDefault: (raw) => parseSectorProgressOrDefaultWith(schema, createState, raw, acceptJsonString),
    getFloorCheckpoint: (state, zoneId) => getFloorCheckpointFor(config.maxFloors, state, zoneId),
    saveFloorCheckpoint: (state, zoneId, floorIndex) =>
      saveFloorCheckpointFor(config.maxFloors, state, zoneId, floorIndex),
    resetFloorCheckpointOnDeath: (state, zoneId) => resetFloorCheckpointOnDeathFor(state, zoneId),
    markZoneInProgress: (state, zoneId, options) => markZoneInProgressFor(config, state, zoneId, options),
    markZoneCleared: (state, zoneId, options) => markZoneClearedFor(config, state, zoneId, options),
    syncZoneFromSectorClearance: (state, input) => syncZoneFromSectorClearanceFor(config, state, input),
    canTravelToHub: (state, hubId) => canTravelToHubFor(config, state, hubId),
    isZoneUnlocked: (state, zoneId) => isZoneUnlockedFor(config, state, zoneId),
    authorizeEntryHub: (state) => authorizeEntryHubFor(config, state),
    applyPreExitGateFlags: (state, grantTransit, grantSeal, tick) =>
      applyPreExitGateFlagsFor(config, state, grantTransit, grantSeal, tick),
  };
}
