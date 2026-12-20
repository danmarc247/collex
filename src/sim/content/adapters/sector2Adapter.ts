import { HUB_FOUNDRY } from '../../level/hubs/hub_foundry';
import type { Sim } from '../../sim';
import {
  authorizeFoundryTransit,
  authorizeOutpost3Exit,
  canTravelFromSector2ToHub,
  createSector2ProgressState,
  getSector2FloorCheckpoint,
  getSector2Overview,
  getSector2ZoneSpec,
  isSector2ZoneUnlocked,
  markSector2ZoneInProgress,
  OUTPOST_3_HUB_ID,
  parseSector2ProgressOrDefault,
  resetSector2FloorCheckpointOnDeath,
  resolveSector2BossLevel,
  resolveSector2ZoneLevel,
  SECTOR2_FIXED_ZONE_LEVELS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LABELS,
  Sector2ProgressSchema,
  type Sector2ProgressState,
  saveSector2FloorCheckpoint,
  signFoundryTelemetrySeal,
  syncSector2ZoneFromSectorClearance,
} from '../../systems/sector2Progress';
import type {
  Sector2ProgressionOps,
  SectorHudSummary,
  SectorModule,
  StrictProgressParseResult,
  ZoneModule,
} from '../contracts';
import { getSectorStepHandler } from '../registry';

interface SimWithSector2Progress extends Sim {
  sector2Progress?: Sector2ProgressState;
}

function readSector2ProgressFromSim(sim: Sim): Sector2ProgressState | undefined {
  return (sim as SimWithSector2Progress).sector2Progress;
}

function writeSector2ProgressToSim(sim: Sim, progress: Sector2ProgressState): void {
  (sim as SimWithSector2Progress).sector2Progress = progress;
}

function buildSector2HudSummary(sim: Sim): SectorHudSummary {
  const state = readSector2ProgressFromSim(sim) ?? createSector2ProgressState();
  const clearedZones: string[] = [];
  let bossDefeatedCount = 0;
  const zoneParts: string[] = [];

  for (const zoneId of SECTOR2_ZONE_IDS) {
    const entry = state.zones[zoneId];
    if (entry.status === 'cleared') clearedZones.push(zoneId);
    if (entry.bossDefeated) bossDefeatedCount += 1;
    zoneParts.push(`${entry.status}:${entry.bossDefeated ? 1 : 0}`);
  }

  return {
    sectorId: 'sector2',
    displayName: 'SECTOR II — SODIUM FOUNDRY',
    clearanceKey: `${zoneParts.join(',')}|${state.outpost3GateState}|${state.canAccessOutpost3 ? 1 : 0}`,
    clearedZones,
    bossDefeatedCount,
    totalZones: SECTOR2_ZONE_IDS.length,
    nextGateUnlocked: state.canAccessOutpost3,
  };
}

const SECTOR2_ZONES: readonly ZoneModule[] = SECTOR2_ZONE_IDS.map<ZoneModule>((zoneId) => ({
  id: zoneId,
  sectorId: 'sector2',
  tilesetId: zoneId,
  targetLevel: SECTOR2_FIXED_ZONE_LEVELS[zoneId],
  displayName: SECTOR2_ZONE_LABELS[zoneId],
}));

export const sector2ProgressionOps: Sector2ProgressionOps = {
  outpost3HubId: OUTPOST_3_HUB_ID,
  createProgressState: createSector2ProgressState,
  parseProgressOrDefault: parseSector2ProgressOrDefault,
  getOverview: getSector2Overview,
  getZoneSpec: getSector2ZoneSpec,
  resolveZoneLevel: resolveSector2ZoneLevel,
  resolveBossLevel: resolveSector2BossLevel,
  isZoneUnlocked: isSector2ZoneUnlocked,
  getFloorCheckpoint: getSector2FloorCheckpoint,
  saveFloorCheckpoint: saveSector2FloorCheckpoint,
  resetFloorCheckpointOnDeath: resetSector2FloorCheckpointOnDeath,
  markZoneInProgress: markSector2ZoneInProgress,
  syncZoneFromSectorClearance: syncSector2ZoneFromSectorClearance,
  authorizeFoundryTransit,
  signFoundryTelemetrySeal,
  authorizeOutpost3Exit,
  canTravelToHub: canTravelFromSector2ToHub,
};

export const sector2Adapter: SectorModule<Sector2ProgressState> = {
  id: 'sector2',
  order: 2,
  displayName: 'SECTOR II — SODIUM FOUNDRY',
  hub: {
    id: HUB_FOUNDRY.id,
    sectorId: 'sector2',
    displayName: HUB_FOUNDRY.label,
    hubIndex: HUB_FOUNDRY.sector,
    nextSectorGate: {
      targetHubId: OUTPOST_3_HUB_ID,
      isUnlocked(sim: Sim): boolean {
        return (readSector2ProgressFromSim(sim) ?? createSector2ProgressState()).canAccessOutpost3;
      },
    },
  },
  zones: SECTOR2_ZONES,
  bossArchetypeId: 'cobalt_leviathan',
  legacySaveKey: 'sector2Progress',
  createInitialProgress(): Sector2ProgressState {
    return createSector2ProgressState();
  },
  parseProgress(raw: unknown): Sector2ProgressState {
    return parseSector2ProgressOrDefault(raw);
  },
  parseProgressStrict(raw: unknown): StrictProgressParseResult<Sector2ProgressState> {
    const parsed = Sector2ProgressSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        success: false,
        issues: parsed.error.issues.map((issue) => ({ message: issue.message, path: issue.path })),
      };
    }
    return { success: true, data: parsed.data };
  },
  readFromSim(sim: Sim): Sector2ProgressState | undefined {
    return readSector2ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: Sector2ProgressState): void {
    writeSector2ProgressToSim(sim, progress);
  },
  onStep(sim: Sim): void {
    getSectorStepHandler('sector2')?.(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector2HudSummary(sim);
  },
};
