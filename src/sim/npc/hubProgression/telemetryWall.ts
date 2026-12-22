/** The telemetry wall: cleared Zones, rare kills, fastest extraction. */
import { z } from 'zod';
import type { SaveData } from '../../sim';
import {
  LEGACY_WING_TO_ZONE,
  SECTOR_01_TOTAL_WINGS,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_WING_IDS,
  SECTOR_01_ZONE_IDS,
  type Sector01WingId,
  type Sector01ZoneId,
} from './zones.data';

export const HubTelemetryWallSchema = z.object({
  wingsCleared: z.number().int().min(0).max(SECTOR_01_TOTAL_WINGS),
  totalWings: z.literal(SECTOR_01_TOTAL_WINGS).default(SECTOR_01_TOTAL_WINGS),
  zonesCleared: z.number().int().min(0).max(SECTOR_01_TOTAL_ZONES).optional(),
  totalZones: z.literal(SECTOR_01_TOTAL_ZONES).optional(),
  raresNeutralized: z.number().int().min(0),
  bossDefeated: z.boolean(),
  fastestExtractionTicks: z.number().int().min(0).nullable(),
  clearedWingIds: z.array(z.enum(SECTOR_01_WING_IDS)).max(SECTOR_01_TOTAL_WINGS).optional(),
  clearedZoneIds: z.array(z.enum(SECTOR_01_ZONE_IDS)).max(SECTOR_01_TOTAL_ZONES).optional(),
  wingProgressLabel: z.string().min(1).optional(),
  zoneProgressLabel: z.string().min(1).optional(),
  rareTallyLabel: z.string().min(1).optional(),
  bossPlaqueTitle: z.string().min(1).optional(),
  fastestExtractionLabel: z.string().min(1).optional(),
});

export type HubTelemetryWall = z.infer<typeof HubTelemetryWallSchema>;

export interface TelemetryWallInput {
  readonly save?: Pick<SaveData, 'run'>;
  readonly wingsCleared?: number;
  readonly zonesCleared?: number;
  readonly clearedWingIds?: readonly Sector01WingId[];
  readonly clearedZoneIds?: readonly Sector01ZoneId[];
  readonly clearedZones?: readonly string[];
  readonly raresNeutralized?: number;
  readonly bossDefeated?: boolean;
  readonly fastestExtractionTicks?: number | null;
  readonly extractionTicksHistory?: readonly number[];
}

export function formatTicksAsShiftDuration(ticks: number): string {
  const clampedTicks = Math.max(0, Math.floor(ticks));
  const totalCentiseconds = Math.floor((clampedTicks * 100) / 60);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centiseconds).padStart(2, '0');
  return `${mm}:${ss}.${cc}`;
}

function normalizeClearedZones(
  input: TelemetryWallInput,
  resolvedWingIds: readonly Sector01WingId[],
  fallbackWingCount: number,
): {
  zonesCleared: number;
  clearedZoneIds: readonly Sector01ZoneId[];
} {
  const explicitZoneList = input.clearedZoneIds ?? input.clearedZones;
  if (explicitZoneList !== undefined) {
    const validSet = new Set<Sector01ZoneId>();
    for (const id of explicitZoneList) {
      if ((SECTOR_01_ZONE_IDS as readonly string[]).includes(id)) {
        validSet.add(id as Sector01ZoneId);
      }
    }
    const ordered = SECTOR_01_ZONE_IDS.filter((id) => validSet.has(id));
    const requestedCount =
      input.zonesCleared !== undefined && Number.isFinite(input.zonesCleared)
        ? Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(input.zonesCleared)))
        : 0;
    const count = Math.max(ordered.length, requestedCount);
    const resolvedSet = new Set<Sector01ZoneId>(ordered);
    for (const id of SECTOR_01_ZONE_IDS) {
      if (resolvedSet.size >= count) break;
      resolvedSet.add(id);
    }
    const resolved = SECTOR_01_ZONE_IDS.filter((id) => resolvedSet.has(id));
    return {
      zonesCleared: resolved.length,
      clearedZoneIds: Object.freeze(resolved),
    };
  }

  if (input.zonesCleared !== undefined) {
    const finiteCount = Number.isFinite(input.zonesCleared) ? Math.floor(input.zonesCleared) : 0;
    const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, finiteCount));
    return {
      zonesCleared: clamped,
      clearedZoneIds: Object.freeze(SECTOR_01_ZONE_IDS.slice(0, clamped)),
    };
  }

  if (input.clearedWingIds !== undefined) {
    const mappedSet = new Set<Sector01ZoneId>();
    for (const wid of resolvedWingIds) {
      mappedSet.add(LEGACY_WING_TO_ZONE[wid]);
    }
    const resolved = SECTOR_01_ZONE_IDS.filter((id) => mappedSet.has(id));
    return {
      zonesCleared: resolved.length,
      clearedZoneIds: Object.freeze(resolved),
    };
  }

  const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, fallbackWingCount));
  return {
    zonesCleared: clamped,
    clearedZoneIds: Object.freeze(SECTOR_01_ZONE_IDS.slice(0, clamped)),
  };
}

function normalizeClearedWings(
  input: TelemetryWallInput,
  fallbackZoneCount?: number,
): {
  wingsCleared: number;
  clearedWingIds: readonly Sector01WingId[];
} {
  if (input.clearedWingIds !== undefined) {
    const validSet = new Set<Sector01WingId>();
    for (const id of input.clearedWingIds) {
      if ((SECTOR_01_WING_IDS as readonly string[]).includes(id)) {
        validSet.add(id);
      }
    }
    const ordered = SECTOR_01_WING_IDS.filter((id) => validSet.has(id));
    const count = Math.max(
      ordered.length,
      Math.min(SECTOR_01_TOTAL_WINGS, Math.floor(input.wingsCleared ?? 0)),
    );
    const resolvedSet = new Set<Sector01WingId>(ordered);
    for (const id of SECTOR_01_WING_IDS) {
      if (resolvedSet.size >= count) break;
      resolvedSet.add(id);
    }
    const resolved = SECTOR_01_WING_IDS.filter((id) => resolvedSet.has(id));
    return {
      wingsCleared: resolved.length,
      clearedWingIds: Object.freeze(resolved),
    };
  }

  const rawCount = input.wingsCleared ?? fallbackZoneCount ?? input.save?.run.sectorsCleared ?? 0;
  const finiteCount = Number.isFinite(rawCount) ? Math.floor(rawCount) : 0;
  const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_WINGS, finiteCount));
  return {
    wingsCleared: clamped,
    clearedWingIds: Object.freeze(SECTOR_01_WING_IDS.slice(0, clamped)),
  };
}

function resolveFastestTicks(
  explicit: number | null | undefined,
  history: readonly number[] | undefined,
): number | null {
  const candidates: number[] = [];
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit >= 0) {
    candidates.push(Math.floor(explicit));
  }
  if (history) {
    for (const entry of history) {
      if (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0) {
        candidates.push(Math.floor(entry));
      }
    }
  }
  if (candidates.length === 0) return null;
  return Math.min(...candidates);
}

/**
 * Aggregates Sector 01 progression counters and saved state into a validated,
 * deeply frozen Telemetry & Trophy Wall snapshot.
 */
export function aggregateTelemetryWall(input: TelemetryWallInput): Readonly<HubTelemetryWall> {
  const hasExplicitZones =
    input.clearedZoneIds !== undefined ||
    input.clearedZones !== undefined ||
    input.zonesCleared !== undefined;
  const preliminaryZones = hasExplicitZones ? normalizeClearedZones(input, [], 0) : null;
  const { wingsCleared, clearedWingIds } = normalizeClearedWings(input, preliminaryZones?.zonesCleared);
  const { zonesCleared, clearedZoneIds } =
    preliminaryZones ?? normalizeClearedZones(input, clearedWingIds, wingsCleared);
  const rawRares = input.raresNeutralized ?? 0;
  const raresNeutralized = Number.isFinite(rawRares) ? Math.max(0, Math.floor(rawRares)) : 0;
  const bossDefeated = Boolean(input.bossDefeated);
  const fastestExtractionTicks = resolveFastestTicks(
    input.fastestExtractionTicks,
    input.extractionTicksHistory,
  );

  const wall = HubTelemetryWallSchema.parse({
    wingsCleared,
    totalWings: SECTOR_01_TOTAL_WINGS,
    zonesCleared,
    totalZones: SECTOR_01_TOTAL_ZONES,
    raresNeutralized,
    bossDefeated,
    fastestExtractionTicks,
    clearedWingIds: [...clearedWingIds],
    clearedZoneIds: [...clearedZoneIds],
    wingProgressLabel: `SECTOR 01 // ${wingsCleared}/${SECTOR_01_TOTAL_WINGS} WINGS CLEARED`,
    zoneProgressLabel: `SECTOR 01 // ${zonesCleared}/${SECTOR_01_TOTAL_ZONES} ZONES CLEARED`,
    rareTallyLabel: `RARES NEUTRALIZED // ${String(raresNeutralized).padStart(2, '0')}`,
    bossPlaqueTitle: bossDefeated
      ? 'SECTOR 01 PLAQUES // ALL 3 ZONE BOSSES NEUTRALIZED'
      : 'SECTOR 01 PLAQUES // SECTOR 01 BOSSES UNCLEARED',
    fastestExtractionLabel:
      fastestExtractionTicks !== null
        ? `FASTEST EXTRACTION // ${fastestExtractionTicks} TICKS (${formatTicksAsShiftDuration(fastestExtractionTicks)})`
        : 'FASTEST EXTRACTION // NO EXTRACTION LOGGED',
  });

  if (wall.clearedWingIds) {
    Object.freeze(wall.clearedWingIds);
  }
  if (wall.clearedZoneIds) {
    Object.freeze(wall.clearedZoneIds);
  }
  return Object.freeze(wall);
}

export interface ExtractionRunUpdate {
  readonly clearedWingId?: Sector01WingId;
  readonly clearedZoneId?: Sector01ZoneId;
  readonly raresNeutralizedDelta?: number;
  readonly bossDefeated?: boolean;
  readonly extractionTicks?: number | null;
}

/**
 * Deterministically merges a newly completed Sector 01 extraction run into an existing
 * Telemetry & Trophy Wall state without mutating the prior snapshot.
 */
export function recordExtractionRun(
  wall: HubTelemetryWall,
  update: ExtractionRunUpdate,
): Readonly<HubTelemetryWall> {
  const priorWings = wall.clearedWingIds ?? SECTOR_01_WING_IDS.slice(0, wall.wingsCleared);
  const nextWingIds = update.clearedWingId ? [...priorWings, update.clearedWingId] : [...priorWings];
  const priorZones =
    wall.clearedZoneIds ??
    SECTOR_01_ZONE_IDS.slice(0, wall.zonesCleared ?? Math.min(SECTOR_01_TOTAL_ZONES, wall.wingsCleared));
  const mappedFromWing = update.clearedWingId ? LEGACY_WING_TO_ZONE[update.clearedWingId] : undefined;
  const addedZone = update.clearedZoneId ?? mappedFromWing;
  const nextZoneIds = addedZone ? [...priorZones, addedZone] : [...priorZones];
  const deltaRares = Math.max(0, Math.floor(update.raresNeutralizedDelta ?? 0));

  return aggregateTelemetryWall({
    clearedWingIds: update.clearedWingId || priorWings.length > 0 ? nextWingIds : undefined,
    clearedZoneIds: nextZoneIds,
    raresNeutralized: wall.raresNeutralized + deltaRares,
    bossDefeated: wall.bossDefeated || Boolean(update.bossDefeated),
    fastestExtractionTicks: resolveFastestTicks(wall.fastestExtractionTicks, [
      ...(typeof update.extractionTicks === 'number' ? [update.extractionTicks] : []),
    ]),
  });
}
