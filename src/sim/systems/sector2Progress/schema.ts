/** Reads saved progress, fills in missing parts and migrates old saves. */

import { z } from 'zod';
import {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZoneClearanceStatusSchema,
  type ZoneProgress,
} from '../sectorProgress';
import { clampSector2FloorCheckpoint } from './checkpoints';
import { areAllSector2ZonesCleared, buildSector2UnlockedHubs, resolveOutpost3Gate } from './gate';
import type { Sector2ProgressState } from './types';
import {
  OUTPOST3_GATE_STATES,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_MAX_FLOORS,
  type Sector2ZoneId,
} from './zones.data';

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
