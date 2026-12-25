/** Parameterized Zod schemas and parsers for persisted sector progress states. */
import { z } from 'zod';
import type { HubId } from '../../level/hubs/types';
import { clampFloorCheckpointFor } from './checkpoints';
import { areAllZonesCleared, buildUnlockedHubs, resolveOutpostGate } from './gate';
import type { OutpostGateState, SectorProgressConfig, SectorProgressStateBase, ZoneProgress } from './types';
import { HUB_IDS, OUTPOST_GATE_STATES, ZONE_CLEARANCE_STATUSES } from './zones.data';

export const ZoneClearanceStatusSchema = z.enum(ZONE_CLEARANCE_STATUSES);
export const OutpostGateStateSchema = z.enum(OUTPOST_GATE_STATES);
export const Outpost2GateStateSchema = OutpostGateStateSchema;
export const HubIdSchema = z.enum(HUB_IDS);

const RawZoneProgressSchema = z
  .object({
    status: ZoneClearanceStatusSchema.default('uncleared'),
    bossDefeated: z.boolean().default(false),
    mapEmptied: z.boolean().optional(),
  })
  .prefault({});

type RawZoneEntry = z.infer<typeof RawZoneProgressSchema>;

function normalizeZoneEntry(raw: RawZoneEntry): ZoneProgress {
  const mapEmptied = raw.mapEmptied ?? raw.status === 'cleared';
  return {
    status: raw.status,
    bossDefeated: raw.bossDefeated,
    mapEmptied,
  };
}

/**
 * Builds a backward-compatible Zod schema for persisted sector zone progression and hub gating.
 * Missing or partial payloads safely default to all zones `'uncleared'` and next hub locked.
 * Legacy saves with all zones cleared and `canAccessNextHub: true` (without explicit gate flags)
 * migrate cleanly to `'authorized_open'`.
 */
export function createSectorProgressSchema<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(config: SectorProgressConfig<Z, H, S>): z.ZodType<S> {
  const checkpointsShape: Record<string, z.ZodType> = {};
  const zonesShape: Record<string, z.ZodType> = {};
  for (const id of config.zoneIds) {
    checkpointsShape[id] = z.number().int().min(1).max(config.maxFloors[id]).optional();
    zonesShape[id] = RawZoneProgressSchema;
  }

  const rawShape: Record<string, z.ZodType> = {
    zones: z.object(zonesShape).prefault({}),
    [config.fields.gateState]: OutpostGateStateSchema.optional(),
    [config.fields.transitAuthorized]: z.boolean().optional(),
    [config.fields.telemetrySealSigned]: z.boolean().optional(),
    [config.fields.canAccessNextHub]: z.boolean().optional(),
    unlockedHubs: z.array(HubIdSchema).optional(),
    floorCheckpoints: z.object(checkpointsShape).prefault({}),
  };
  if (config.fields.entryAuthorized) {
    rawShape[config.fields.entryAuthorized] = z.boolean().optional();
  }

  return z
    .object(rawShape)
    .prefault({})
    .transform((raw): S => {
      const rawZones = raw.zones as Record<Z, RawZoneEntry>;
      const rawCheckpoints = raw.floorCheckpoints as Partial<Record<Z, number>>;
      const zones = {} as Record<Z, ZoneProgress>;
      for (const id of config.zoneIds) {
        zones[id] = normalizeZoneEntry(rawZones[id]);
      }

      const allCleared = areAllZonesCleared(config, zones);
      const rawGateState = raw[config.fields.gateState] as OutpostGateState | undefined;
      const rawTransit = raw[config.fields.transitAuthorized] as boolean | undefined;
      const rawSeal = raw[config.fields.telemetrySealSigned] as boolean | undefined;
      const rawCanAccess = raw[config.fields.canAccessNextHub] as boolean | undefined;
      const rawEntry = config.fields.entryAuthorized
        ? (raw[config.fields.entryAuthorized] as boolean | undefined)
        : undefined;
      const rawUnlockedHubs = raw.unlockedHubs as HubId[] | undefined;

      const legacyPreGateAuthorized =
        allCleared &&
        rawTransit === undefined &&
        rawSeal === undefined &&
        (rawGateState === 'authorized_open' || (rawGateState === undefined && rawCanAccess === true));

      const transitAuthorized = legacyPreGateAuthorized ? true : (rawTransit ?? false);
      const telemetrySealSigned = legacyPreGateAuthorized ? true : (rawSeal ?? false);
      const { gateState, canAccessNextHub } = resolveOutpostGate(
        config,
        zones,
        transitAuthorized,
        telemetrySealSigned,
      );

      let entryAuthorized = true;
      if (config.entryHub) {
        const hasAnyZoneActivity = config.zoneIds.some(
          (id) => zones[id].status !== 'uncleared' || zones[id].bossDefeated || zones[id].mapEmptied,
        );
        entryAuthorized =
          rawEntry ??
          (canAccessNextHub ||
            hasAnyZoneActivity ||
            (rawUnlockedHubs?.includes(config.entryHub.hubId) ?? false));
      }

      const unlockedHubs = buildUnlockedHubs(
        config,
        rawUnlockedHubs ?? config.baseHubs,
        entryAuthorized,
        canAccessNextHub,
      );

      const floorCheckpoints: Partial<Record<Z, number>> = {};
      for (const id of config.zoneIds) {
        const cp = rawCheckpoints[id];
        if (cp !== undefined) {
          floorCheckpoints[id] = clampFloorCheckpointFor(config.maxFloors, id, cp);
        }
      }

      return config.buildState(
        zones,
        {
          gateState,
          transitAuthorized,
          telemetrySealSigned,
          canAccessNextHub,
          entryAuthorized,
        },
        unlockedHubs,
        floorCheckpoints,
      );
    });
}

/** Parses unknown persisted progress data; returns `null` if non-nullish input violates the schema. */
export function parseSectorProgressWith<S>(
  schema: z.ZodType<S>,
  createDefault: () => S,
  raw: unknown,
  acceptJsonString = false,
): S | null {
  if (raw === undefined || raw === null) {
    return createDefault();
  }
  let candidate: unknown = raw;
  if (acceptJsonString && typeof raw === 'string') {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return null;
    }
    if (candidate === null || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return null;
    }
  }
  const parsed = schema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

/** Parses persisted progress data, falling back to clean initial defaults when invalid or missing. */
export function parseSectorProgressOrDefaultWith<S>(
  schema: z.ZodType<S>,
  createDefault: () => S,
  raw: unknown,
  acceptJsonString = false,
): S {
  return parseSectorProgressWith(schema, createDefault, raw, acceptJsonString) ?? createDefault();
}
