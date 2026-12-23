import { z } from 'zod';
import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import { HUB_COLLAPSE } from '../../level/hubs/hub_collapse';
import { LATE_ZONE_NAMES } from '../../level/tuning';
import { buildWetRoomFinale } from '../../level/wetRoomFinale';
import type { Sim } from '../../sim';
import { lateTravel } from '../../systems/flow/sectorTravel';
import { stepSector5Behaviours } from '../../systems/sector5Behaviours';
import {
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
} from '../../systems/sectorProgress';
import type { SectorHudSummary, SectorModule, ZoneModule } from '../contracts';
import { getSectorStepHandler } from '../registry';

export const SECTOR5_ZONE_IDS = [...SECTOR_CATALOG[5].zoneTilesets, SECTOR_CATALOG[5].finaleTileset] as const;
export type Sector5ZoneId = (typeof SECTOR5_ZONE_IDS)[number];

export const SECTOR5_FIXED_ZONE_LEVELS: Readonly<Record<Sector5ZoneId, number>> = Object.freeze({
  splintered_web: 24,
  astrolabe_abyss: 25,
  synaptic_cortex: 26,
  wet_room_finale: 30,
});

export interface Sector5ProgressState {
  readonly zones: Readonly<Record<Sector5ZoneId, ZoneProgress>>;
  readonly finaleBossDefeated: boolean;
  readonly floorCheckpoints: Partial<Record<Sector5ZoneId, number>>;
}

interface SimWithSector5Progress extends Sim {
  sector5Progress?: Sector5ProgressState;
  finaleBossDefeated?: boolean;
}

const ZoneProgressEntrySchema = z
  .object({
    status: z.enum(ZONE_CLEARANCE_STATUSES).default('uncleared'),
    bossDefeated: z.boolean().default(false),
    mapEmptied: z.boolean().default(false),
  })
  .default({ status: 'uncleared', bossDefeated: false, mapEmptied: false });

const Sector5ProgressRawSchema = z.object({
  zones: z
    .object({
      splintered_web: ZoneProgressEntrySchema,
      astrolabe_abyss: ZoneProgressEntrySchema,
      synaptic_cortex: ZoneProgressEntrySchema,
      wet_room_finale: ZoneProgressEntrySchema,
    })
    .default({
      splintered_web: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      astrolabe_abyss: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      synaptic_cortex: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      wet_room_finale: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
    }),
  finaleBossDefeated: z.boolean().optional(),
  floorCheckpoints: z
    .object({
      splintered_web: z.number().int().min(1).optional(),
      astrolabe_abyss: z.number().int().min(1).optional(),
      synaptic_cortex: z.number().int().min(1).optional(),
      wet_room_finale: z.number().int().min(1).optional(),
    })
    .default({}),
});

function normalizeZone(raw: {
  status: ZoneClearanceStatus;
  bossDefeated: boolean;
  mapEmptied: boolean;
}): ZoneProgress {
  const cleared = raw.status === 'cleared' || (raw.bossDefeated && raw.mapEmptied);
  return {
    status: cleared ? 'cleared' : raw.status,
    bossDefeated: cleared ? true : raw.bossDefeated,
    mapEmptied: cleared ? true : raw.mapEmptied,
  };
}

export function createSector5ProgressState(): Sector5ProgressState {
  return {
    zones: {
      splintered_web: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      astrolabe_abyss: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      synaptic_cortex: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      wet_room_finale: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
    },
    finaleBossDefeated: false,
    floorCheckpoints: {},
  };
}

export function parseSector5ProgressOrDefault(raw: unknown): Sector5ProgressState {
  if (raw === undefined || raw === null) {
    return createSector5ProgressState();
  }
  const parsed = Sector5ProgressRawSchema.safeParse(raw);
  if (!parsed.success) {
    return createSector5ProgressState();
  }
  const zones: Record<Sector5ZoneId, ZoneProgress> = {
    splintered_web: normalizeZone(parsed.data.zones.splintered_web),
    astrolabe_abyss: normalizeZone(parsed.data.zones.astrolabe_abyss),
    synaptic_cortex: normalizeZone(parsed.data.zones.synaptic_cortex),
    wet_room_finale: normalizeZone(parsed.data.zones.wet_room_finale),
  };
  const finaleBossDefeated = Boolean(parsed.data.finaleBossDefeated || zones.wet_room_finale.bossDefeated);
  if (finaleBossDefeated && zones.wet_room_finale.status !== 'cleared') {
    zones.wet_room_finale = { status: 'cleared', bossDefeated: true, mapEmptied: true };
  }
  return {
    zones,
    finaleBossDefeated,
    floorCheckpoints: { ...parsed.data.floorCheckpoints },
  };
}

function readSector5ProgressFromSim(sim: Sim): Sector5ProgressState | undefined {
  const s = sim as SimWithSector5Progress;
  if (s.sector5Progress) {
    return s.sector5Progress;
  }
  if (s.finaleBossDefeated === true) {
    const base = createSector5ProgressState();
    return {
      ...base,
      zones: {
        ...base.zones,
        wet_room_finale: { status: 'cleared', bossDefeated: true, mapEmptied: true },
      },
      finaleBossDefeated: true,
    };
  }
  return undefined;
}

function writeSector5ProgressToSim(sim: Sim, progress: Sector5ProgressState): void {
  const s = sim as SimWithSector5Progress;
  s.sector5Progress = progress;
  // Progress of a Zone never takes back a finale that was won.
  s.finaleBossDefeated = s.finaleBossDefeated === true || progress.finaleBossDefeated;
}

function buildSector5HudSummary(sim: Sim): SectorHudSummary {
  const state = readSector5ProgressFromSim(sim) ?? createSector5ProgressState();
  const clearedZones: string[] = [];
  let bossDefeatedCount = 0;
  const zoneParts: string[] = [];

  for (const zoneId of SECTOR5_ZONE_IDS) {
    const entry = state.zones[zoneId];
    if (entry.status === 'cleared') clearedZones.push(zoneId);
    if (entry.bossDefeated) bossDefeatedCount += 1;
    zoneParts.push(`${entry.status}:${entry.bossDefeated ? 1 : 0}`);
  }

  return {
    sectorId: SECTOR_CATALOG[5].sectorId,
    displayName: 'SECTOR V — COLLAPSE SANCTUARY',
    clearanceKey: `${zoneParts.join(',')}|${state.finaleBossDefeated ? 1 : 0}`,
    clearedZones,
    bossDefeatedCount,
    totalZones: SECTOR5_ZONE_IDS.length,
    nextGateUnlocked: state.finaleBossDefeated,
  };
}

const SECTOR5_ZONES: readonly ZoneModule[] = SECTOR5_ZONE_IDS.map<ZoneModule>((zoneId) => ({
  id: zoneId,
  sectorId: SECTOR_CATALOG[5].sectorId,
  tilesetId: zoneId,
  targetLevel: SECTOR5_FIXED_ZONE_LEVELS[zoneId],
  displayName: LATE_ZONE_NAMES[zoneId],
  ...(zoneId === 'wet_room_finale' ? { isBossArena: true, buildLevel: buildWetRoomFinale } : {}),
}));

export const sector5Adapter: SectorModule<Sector5ProgressState> = {
  id: SECTOR_CATALOG[5].sectorId,
  order: SECTOR_CATALOG[5].id,
  travel: lateTravel(SECTOR_CATALOG[5].sectorId),
  displayName: 'SECTOR V — COLLAPSE SANCTUARY',
  hub: {
    id: SECTOR_CATALOG[5].hubTileset,
    sectorId: SECTOR_CATALOG[5].sectorId,
    displayName: HUB_COLLAPSE.label,
    hubIndex: SECTOR_CATALOG[5].id,
  },
  zones: SECTOR5_ZONES,
  bossArchetypeId: 'masked_wraith',
  legacySaveKey: 'sector5Progress',
  createInitialProgress(): Sector5ProgressState {
    return createSector5ProgressState();
  },
  parseProgress(raw: unknown): Sector5ProgressState {
    return parseSector5ProgressOrDefault(raw);
  },
  readFromSim(sim: Sim): Sector5ProgressState | undefined {
    return readSector5ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: Sector5ProgressState): void {
    writeSector5ProgressToSim(sim, progress);
  },
  onStep(sim: Sim): void {
    getSectorStepHandler('sector5')?.(sim);
    getSectorStepHandler('sector5:zones')?.(sim);
    stepSector5Behaviours(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector5HudSummary(sim);
  },
};
