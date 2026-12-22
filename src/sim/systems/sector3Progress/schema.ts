/** Reads and writes saved progress, fills in missing parts and migrates old saves. */

import { z } from 'zod';
import {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZoneClearanceStatusSchema,
  type ZoneProgress,
} from '../sectorProgress';
import { clampSector3FloorCheckpoint } from './checkpoints';
import { areAllSector3ZonesCleared, buildSector3UnlockedHubs, resolveOutpost4Gate } from './gate';
import type { CreateSector3ProgressOptions, Sector3ProgressState } from './types';
import {
  OUTPOST_3_HUB_ID,
  OUTPOST4_GATE_STATES,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_MAX_FLOORS,
  type Sector3ZoneId,
} from './zones.data';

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
