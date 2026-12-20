import { HUB_GALLERY } from '../../level/hubs/hub_gallery';
import type { Sim } from '../../sim';
import {
  createSector3ProgressState,
  OUTPOST_4_HUB_ID,
  parseSector3ProgressOrDefault,
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_NAME,
  SECTOR3_ZONE_IDS,
  type Sector3ProgressState,
} from '../../systems/sector3Progress';
import type { SectorHudSummary, SectorModule, ZoneModule } from '../contracts';

interface SimWithSector3Progress extends Sim {
  sector3Progress?: Sector3ProgressState;
}

function readSector3ProgressFromSim(sim: Sim): Sector3ProgressState | undefined {
  return (sim as SimWithSector3Progress).sector3Progress;
}

function writeSector3ProgressToSim(sim: Sim, progress: Sector3ProgressState): void {
  (sim as SimWithSector3Progress).sector3Progress = progress;
}

function buildSector3HudSummary(sim: Sim): SectorHudSummary {
  const state = readSector3ProgressFromSim(sim) ?? createSector3ProgressState();
  const clearedZones: string[] = [];
  let bossDefeatedCount = 0;
  const zoneParts: string[] = [];

  for (const zoneId of SECTOR3_ZONE_IDS) {
    const entry = state.zones[zoneId];
    if (entry.status === 'cleared') clearedZones.push(zoneId);
    if (entry.bossDefeated) bossDefeatedCount += 1;
    zoneParts.push(`${entry.status}:${entry.bossDefeated ? 1 : 0}`);
  }

  return {
    sectorId: 'sector3',
    displayName: SECTOR3_NAME,
    clearanceKey: `${zoneParts.join(',')}|${state.outpost4GateState}|${state.canAccessOutpost4 ? 1 : 0}`,
    clearedZones,
    bossDefeatedCount,
    totalZones: SECTOR3_ZONE_IDS.length,
    nextGateUnlocked: state.canAccessOutpost4,
  };
}

const SECTOR3_ZONES: readonly ZoneModule[] = SECTOR3_ZONE_IDS.map<ZoneModule>((zoneId) => ({
  id: zoneId,
  sectorId: 'sector3',
  tilesetId: zoneId,
  targetLevel: SECTOR3_FIXED_ZONE_LEVELS[zoneId],
}));

export const sector3Adapter: SectorModule<Sector3ProgressState> = {
  id: 'sector3',
  order: 3,
  displayName: SECTOR3_NAME,
  hub: {
    id: HUB_GALLERY.id,
    sectorId: 'sector3',
    displayName: HUB_GALLERY.label,
    hubIndex: HUB_GALLERY.sector,
    nextSectorGate: {
      targetHubId: OUTPOST_4_HUB_ID,
      isUnlocked(sim: Sim): boolean {
        return (readSector3ProgressFromSim(sim) ?? createSector3ProgressState()).canAccessOutpost4;
      },
    },
  },
  zones: SECTOR3_ZONES,
  bossArchetypeId: 'chrome_dreadnought',
  legacySaveKey: 'sector3Progress',
  createInitialProgress(): Sector3ProgressState {
    return createSector3ProgressState();
  },
  parseProgress(raw: unknown): Sector3ProgressState {
    return parseSector3ProgressOrDefault(raw);
  },
  readFromSim(sim: Sim): Sector3ProgressState | undefined {
    return readSector3ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: Sector3ProgressState): void {
    writeSector3ProgressToSim(sim, progress);
  },
  onStep(_sim: Sim): void {
    // Live Sector 3 step hook is wired into flow/step during Wave 2.
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector3HudSummary(sim);
  },
};
