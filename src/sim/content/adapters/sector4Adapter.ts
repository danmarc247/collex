import { z } from 'zod';
import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import { HUB_BLEACH } from '../../level/hubs/hub_bleach';
import type { HubId } from '../../level/hubs/types';
import { LATE_ZONE_NAMES } from '../../level/tuning';
import type { Sim } from '../../sim';
import { lateTravel } from '../../systems/flow/sectorTravel';
import { stepSector4Behaviours } from '../../systems/sector4Behaviours';
import {
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
} from '../../systems/sectorProgress';
import type { SectorHudSummary, SectorModule, ZoneModule } from '../contracts';
import { getSectorStepHandler } from '../registry';

export const SECTOR4_ZONE_IDS = SECTOR_CATALOG[4].zoneTilesets;
export type Sector4ZoneId = (typeof SECTOR4_ZONE_IDS)[number];

export const SECTOR4_FIXED_ZONE_LEVELS: Readonly<Record<Sector4ZoneId, number>> = Object.freeze({
  white_void: 19,
  schematic_vellum: 21,
  frost_monolith: 23,
});

export interface Sector4ProgressState {
  readonly zones: Readonly<Record<Sector4ZoneId, ZoneProgress>>;
  readonly canAccessOutpost5: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector4ZoneId, number>>;
}

interface SimWithSector4Progress extends Sim {
  sector4Progress?: Sector4ProgressState;
}

const ZoneProgressEntrySchema = z
  .object({
    status: z.enum(ZONE_CLEARANCE_STATUSES).default('uncleared'),
    bossDefeated: z.boolean().default(false),
    mapEmptied: z.boolean().default(false),
  })
  .default({ status: 'uncleared', bossDefeated: false, mapEmptied: false });

const Sector4ProgressRawSchema = z.object({
  zones: z
    .object({
      white_void: ZoneProgressEntrySchema,
      schematic_vellum: ZoneProgressEntrySchema,
      frost_monolith: ZoneProgressEntrySchema,
    })
    .default({
      white_void: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      schematic_vellum: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      frost_monolith: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
    }),
  canAccessOutpost5: z.boolean().optional(),
  floorCheckpoints: z
    .object({
      white_void: z.number().int().min(1).optional(),
      schematic_vellum: z.number().int().min(1).optional(),
      frost_monolith: z.number().int().min(1).optional(),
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

export function createSector4ProgressState(): Sector4ProgressState {
  return {
    zones: {
      white_void: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      schematic_vellum: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      frost_monolith: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
    },
    canAccessOutpost5: false,
    unlockedHubs: ['projection_sanctuary', 'hub_foundry', 'hub_gallery', 'hub_bleach'],
    floorCheckpoints: {},
  };
}

export function parseSector4ProgressOrDefault(raw: unknown): Sector4ProgressState {
  if (raw === undefined || raw === null) {
    return createSector4ProgressState();
  }
  const parsed = Sector4ProgressRawSchema.safeParse(raw);
  if (!parsed.success) {
    return createSector4ProgressState();
  }
  const zones: Record<Sector4ZoneId, ZoneProgress> = {
    white_void: normalizeZone(parsed.data.zones.white_void),
    schematic_vellum: normalizeZone(parsed.data.zones.schematic_vellum),
    frost_monolith: normalizeZone(parsed.data.zones.frost_monolith),
  };
  const allCleared = SECTOR4_ZONE_IDS.every((id) => zones[id].status === 'cleared');
  const canAccessOutpost5 = parsed.data.canAccessOutpost5 ?? allCleared;
  const unlockedHubs: HubId[] = canAccessOutpost5
    ? ['projection_sanctuary', 'hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse']
    : ['projection_sanctuary', 'hub_foundry', 'hub_gallery', 'hub_bleach'];
  return {
    zones,
    canAccessOutpost5,
    unlockedHubs,
    floorCheckpoints: { ...parsed.data.floorCheckpoints },
  };
}

function readSector4ProgressFromSim(sim: Sim): Sector4ProgressState | undefined {
  return (sim as SimWithSector4Progress).sector4Progress;
}

function writeSector4ProgressToSim(sim: Sim, progress: Sector4ProgressState): void {
  (sim as SimWithSector4Progress).sector4Progress = progress;
}

function buildSector4HudSummary(sim: Sim): SectorHudSummary {
  const state = readSector4ProgressFromSim(sim) ?? createSector4ProgressState();
  const clearedZones: string[] = [];
  let bossDefeatedCount = 0;
  const zoneParts: string[] = [];

  for (const zoneId of SECTOR4_ZONE_IDS) {
    const entry = state.zones[zoneId];
    if (entry.status === 'cleared') clearedZones.push(zoneId);
    if (entry.bossDefeated) bossDefeatedCount += 1;
    zoneParts.push(`${entry.status}:${entry.bossDefeated ? 1 : 0}`);
  }

  return {
    sectorId: SECTOR_CATALOG[4].sectorId,
    displayName: 'SECTOR IV — BLEACHED SANCTUARY',
    clearanceKey: `${zoneParts.join(',')}|${state.canAccessOutpost5 ? 1 : 0}`,
    clearedZones,
    bossDefeatedCount,
    totalZones: SECTOR4_ZONE_IDS.length,
    nextGateUnlocked: state.canAccessOutpost5,
  };
}

const SECTOR4_ZONES: readonly ZoneModule[] = SECTOR4_ZONE_IDS.map<ZoneModule>((zoneId) => ({
  id: zoneId,
  sectorId: SECTOR_CATALOG[4].sectorId,
  tilesetId: zoneId,
  targetLevel: SECTOR4_FIXED_ZONE_LEVELS[zoneId],
  displayName: LATE_ZONE_NAMES[zoneId],
}));

export const sector4Adapter: SectorModule<Sector4ProgressState> = {
  id: SECTOR_CATALOG[4].sectorId,
  order: SECTOR_CATALOG[4].id,
  travel: lateTravel(SECTOR_CATALOG[4].sectorId),
  displayName: 'SECTOR IV — BLEACHED SANCTUARY',
  hub: {
    id: SECTOR_CATALOG[4].hubTileset,
    sectorId: SECTOR_CATALOG[4].sectorId,
    displayName: HUB_BLEACH.label,
    hubIndex: SECTOR_CATALOG[4].id,
    nextSectorGate: {
      targetHubId: SECTOR_CATALOG[5].hubTileset,
      isUnlocked(sim: Sim): boolean {
        return (readSector4ProgressFromSim(sim) ?? createSector4ProgressState()).canAccessOutpost5;
      },
    },
  },
  zones: SECTOR4_ZONES,
  bossArchetypeId: 'ink_colossus',
  legacySaveKey: 'sector4Progress',
  createInitialProgress(): Sector4ProgressState {
    return createSector4ProgressState();
  },
  parseProgress(raw: unknown): Sector4ProgressState {
    return parseSector4ProgressOrDefault(raw);
  },
  readFromSim(sim: Sim): Sector4ProgressState | undefined {
    return readSector4ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: Sector4ProgressState): void {
    writeSector4ProgressToSim(sim, progress);
  },
  onStep(sim: Sim): void {
    getSectorStepHandler('sector4')?.(sim);
    stepSector4Behaviours(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector4HudSummary(sim);
  },
};
