/** Reads stored progress and repairs what is missing. */
import { z } from 'zod';
import { clampFloorCheckpoint } from './checkpoints';
import { areAllSector1ZonesCleared, buildUnlockedHubs, resolveOutpost2Gate } from './gate';
import type { SectorProgressState, ZoneProgress } from './types';
import {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST2_GATE_STATES,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_MAX_FLOORS,
  type Sector1ZoneId,
  ZONE_CLEARANCE_STATUSES,
} from './zones.data';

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
