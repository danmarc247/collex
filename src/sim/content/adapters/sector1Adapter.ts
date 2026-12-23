import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import { PROJECTION_SANCTUARY } from '../../level/hubs/projection_sanctuary';
import {
  buildPrologueCorridorLevel,
  createPrologueGuaranteedWhiteDrop,
  PROLOGUE_DEFAULT_SEED,
  PROLOGUE_ZONE_ID,
  prologueDropPoint,
} from '../../level/prologueCorridor';
import type { Sim } from '../../sim';
import { sector1Travel } from '../../systems/flow/sectorTravel';
import {
  canTravelToHub,
  createSectorProgressState,
  OUTPOST_2_HUB_ID,
  type Outpost2GateState,
  parseSectorProgressOrDefault,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  type Sector1ZoneId,
  SectorProgressSchema,
  type SectorProgressState,
} from '../../systems/sectorProgress';
import type { SectorHudSummary, SectorModule, ZoneModule } from '../contracts';
import { getSectorStepHandler } from '../registry';

interface SimWithSector1Progress extends Sim {
  sector1Progress?: SectorProgressState;
}

interface CompactSector1SaveLike {
  clearedZones?: unknown;
  floorCheckpoints?: unknown;
  outpost2GateState?: unknown;
  krollTransitAuthorized?: unknown;
  telemetrySealSigned?: unknown;
}

const SECTOR1_TARGET_LEVELS: Readonly<Record<Sector1ZoneId, number>> = {
  corroded_noir: 1,
  subdeck_media: 3,
  cyanotype_vault: 5,
};

function parseCompactOrFullSector1Progress(raw: unknown): SectorProgressState {
  if (raw === undefined || raw === null) {
    return createSectorProgressState();
  }
  if (typeof raw === 'object' && !Array.isArray(raw) && !('zones' in raw) && 'clearedZones' in raw) {
    const compact = raw as CompactSector1SaveLike;
    const clearedList = Array.isArray(compact.clearedZones)
      ? compact.clearedZones.filter((z): z is string => typeof z === 'string')
      : [];
    const clearedSet = new Set(clearedList);
    const zones: Record<
      string,
      { status: 'cleared' | 'uncleared'; bossDefeated: boolean; mapEmptied: boolean }
    > = {};
    for (const zoneId of SECTOR1_ZONE_IDS) {
      const cleared = clearedSet.has(zoneId);
      zones[zoneId] = {
        status: cleared ? 'cleared' : 'uncleared',
        bossDefeated: cleared,
        mapEmptied: cleared,
      };
    }
    const allCleared = SECTOR1_ZONE_IDS.every((id) => clearedSet.has(id));
    const legacyAuthorized =
      allCleared &&
      compact.outpost2GateState === 'authorized_open' &&
      compact.krollTransitAuthorized === undefined &&
      compact.telemetrySealSigned === undefined;
    const parsed = SectorProgressSchema.safeParse({
      zones,
      outpost2GateState: compact.outpost2GateState as Outpost2GateState | undefined,
      krollTransitAuthorized: legacyAuthorized ? true : compact.krollTransitAuthorized,
      telemetrySealSigned: legacyAuthorized ? true : compact.telemetrySealSigned,
      floorCheckpoints: compact.floorCheckpoints ?? {},
    });
    return parsed.success ? parsed.data : createSectorProgressState();
  }
  return parseSectorProgressOrDefault(raw);
}

function readSector1ProgressFromSim(sim: Sim): SectorProgressState | undefined {
  return (sim as SimWithSector1Progress).sector1Progress;
}

function writeSector1ProgressToSim(sim: Sim, progress: SectorProgressState): void {
  (sim as SimWithSector1Progress).sector1Progress = progress;
}

function buildSector1HudSummary(sim: Sim): SectorHudSummary {
  const state = readSector1ProgressFromSim(sim) ?? createSectorProgressState();
  const clearedZones: string[] = [];
  let bossDefeatedCount = 0;
  const zoneParts: string[] = [];

  for (const zoneId of SECTOR1_ZONE_IDS) {
    const entry = state.zones[zoneId];
    if (entry.status === 'cleared') clearedZones.push(zoneId);
    if (entry.bossDefeated) bossDefeatedCount += 1;
    zoneParts.push(`${entry.status}:${entry.bossDefeated ? 1 : 0}`);
  }

  return {
    sectorId: SECTOR_CATALOG[1].sectorId,
    displayName: 'SECTOR I — PROJECTION SANCTUARY',
    clearanceKey: `${zoneParts.join(',')}|${state.outpost2GateState}|${state.canAccessOutpost2 ? 1 : 0}`,
    clearedZones,
    bossDefeatedCount,
    totalZones: SECTOR1_ZONE_IDS.length,
    nextGateUnlocked: state.canAccessOutpost2,
  };
}

const SECTOR1_ZONES: readonly ZoneModule[] = [
  {
    id: PROLOGUE_ZONE_ID,
    sectorId: SECTOR_CATALOG[1].sectorId,
    tilesetId: SECTOR_CATALOG[1].zoneTilesets[0],
    targetLevel: 1,
    isPrologue: true,
    defaultSeed: PROLOGUE_DEFAULT_SEED,
    buildLevel: buildPrologueCorridorLevel,
    createGuaranteedDrop: createPrologueGuaranteedWhiteDrop,
    guaranteedDropPoint: prologueDropPoint,
  },
  ...SECTOR1_ZONE_IDS.map<ZoneModule>((zoneId) => ({
    id: zoneId,
    sectorId: SECTOR_CATALOG[1].sectorId,
    tilesetId: zoneId,
    targetLevel: SECTOR1_TARGET_LEVELS[zoneId],
    displayName: SECTOR1_ZONE_LABELS[zoneId],
  })),
];

export const sector1Adapter: SectorModule<SectorProgressState> = {
  id: SECTOR_CATALOG[1].sectorId,
  order: SECTOR_CATALOG[1].id,
  travel: sector1Travel,
  displayName: 'SECTOR I — PROJECTION SANCTUARY',
  hub: {
    id: SECTOR_CATALOG[1].hubTileset,
    sectorId: SECTOR_CATALOG[1].sectorId,
    displayName: PROJECTION_SANCTUARY.label,
    hubIndex: SECTOR_CATALOG[1].id,
    nextSectorGate: {
      targetHubId: OUTPOST_2_HUB_ID,
      isUnlocked(sim: Sim): boolean {
        return canTravelToHub(
          readSector1ProgressFromSim(sim) ?? createSectorProgressState(),
          OUTPOST_2_HUB_ID,
        ).allowed;
      },
    },
  },
  zones: SECTOR1_ZONES,
  bossArchetypeId: 'ochre_sovereign',
  legacySaveKey: 'sectorProgress',
  createInitialProgress(): SectorProgressState {
    return createSectorProgressState();
  },
  parseProgress(raw: unknown): SectorProgressState {
    return parseCompactOrFullSector1Progress(raw);
  },
  readFromSim(sim: Sim): SectorProgressState | undefined {
    return readSector1ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: SectorProgressState): void {
    writeSector1ProgressToSim(sim, progress);
  },
  onStep(sim: Sim): void {
    getSectorStepHandler('sector1')?.(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector1HudSummary(sim);
  },
};
