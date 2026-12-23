import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import type { Act3EnemyKind } from '../../enemies/act3GalleryRoster';
import {
  assignSector3PackAffixes,
  resolveGalleryArchetypeForSpecies,
  resolveSector3NameplateEnergy,
  SECTOR3_ZONE_BOSS_PROFILES,
  type Sector3ResolvedNameplateEnergy,
  type Sector3ZoneBossId,
  type Sector3ZoneBossProfile,
  type Sector3ZoneId,
} from '../../enemies/sector3Roster';
import { speciesById } from '../../enemies/tilesets';
import { entityIndex } from '../../entityIndex';
import { HUB_GALLERY } from '../../level/hubs/hub_gallery';
import type { Sim } from '../../sim';
import { rollEnemySpawnLevel } from '../../systems/enemyLevelScaling';
import { sector3Travel } from '../../systems/flow/sectorTravel';
import { stepSector3Behaviours } from '../../systems/sector3Behaviours';
import {
  authorizeGalleryTransit,
  authorizeOutpost3ForSector3,
  authorizeOutpost4Exit,
  canTravelFromSector3ToHub,
  createSector3ProgressState,
  getSector3FloorCheckpoint,
  getSector3Overview,
  getSector3ZoneSpec,
  isSector3ZoneUnlocked,
  markSector3ZoneInProgress,
  OUTPOST_4_HUB_ID,
  parseSector3ProgressOrDefault,
  resetSector3FloorCheckpointOnDeath,
  resolveSector3BossLevel,
  resolveSector3ZoneLevel,
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_NAME,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LABELS,
  Sector3ProgressSchema,
  type Sector3ProgressState,
  saveSector3FloorCheckpoint,
  signGalleryTelemetrySeal,
  syncSector3ZoneFromSectorClearance,
} from '../../systems/sector3Progress';
import { stepGalleryRuntime } from '../../zones/galleryRuntime';
import type {
  Sector3ProgressionOps,
  SectorHudSummary,
  SectorModule,
  StrictProgressParseResult,
  ZoneModule,
} from '../contracts';
import { getSectorStepHandler } from '../registry';

interface SimWithSector3Progress extends Sim {
  sector3Progress?: Sector3ProgressState;
}

export {
  readGalleryRuntime as readSector3ZoneRuntime,
  type Sector3ZoneRuntimeState,
} from '../../zones/galleryRuntime';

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
    sectorId: SECTOR_CATALOG[3].sectorId,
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
  sectorId: SECTOR_CATALOG[3].sectorId,
  tilesetId: zoneId,
  targetLevel: SECTOR3_FIXED_ZONE_LEVELS[zoneId],
  displayName: SECTOR3_ZONE_LABELS[zoneId],
}));

export interface Sector3EntityMetadata {
  readonly entity: number;
  readonly zoneId: Sector3ZoneId;
  readonly archetypeId: Act3EnemyKind | Sector3ZoneBossId;
  readonly isBoss: boolean;
  readonly bossId?: Sector3ZoneBossId;
  readonly affixes: readonly string[];
  readonly spawnLevel: number;
  readonly nameplateEnergy?: Sector3ResolvedNameplateEnergy;
}

export interface Sector3AdapterOps extends Sector3ProgressionOps {
  resolveGalleryArchetype(kind: string, speciesId?: string, elite?: boolean): Act3EnemyKind;
  getZoneBossProfile(zoneId: Sector3ZoneId): Sector3ZoneBossProfile;
  buildSpawnMetadata(
    zoneId: Sector3ZoneId,
    spawns: readonly {
      readonly entity: number;
      readonly kind: string;
      readonly species?: string;
      readonly x: number;
      readonly z: number;
      readonly elite: boolean;
      readonly level: number;
    }[],
    seed: number,
  ): Sector3EntityMetadata[];
  buildBossMetadata(zoneId: Sector3ZoneId, entity: number, spawnLevel: number): Sector3EntityMetadata;
}

function resolveGalleryArchetypeHelper(kind: string, speciesId?: string, elite = false): Act3EnemyKind {
  const species = speciesId ? speciesById(speciesId) : undefined;
  if (species) {
    return resolveGalleryArchetypeForSpecies(species);
  }
  switch (kind) {
    case 'runner':
      return 'optic_stalker';
    case 'drone':
      return 'prism_caster';
    case 'heretic':
      return 'refractive_sentinel';
    case 'enforcer':
      return 'monolith_warden';
    default:
      return elite ? 'monolith_warden' : 'refractive_sentinel';
  }
}

export const sector3ProgressionOps: Sector3AdapterOps = {
  outpost4HubId: OUTPOST_4_HUB_ID,
  createProgressState: createSector3ProgressState,
  parseProgressOrDefault: parseSector3ProgressOrDefault,
  authorizeOutpost3: authorizeOutpost3ForSector3,
  getOverview: getSector3Overview,
  getZoneSpec: getSector3ZoneSpec,
  resolveZoneLevel: resolveSector3ZoneLevel,
  resolveBossLevel: resolveSector3BossLevel,
  isZoneUnlocked: isSector3ZoneUnlocked,
  getFloorCheckpoint: getSector3FloorCheckpoint,
  saveFloorCheckpoint: saveSector3FloorCheckpoint,
  resetFloorCheckpointOnDeath: resetSector3FloorCheckpointOnDeath,
  markZoneInProgress: markSector3ZoneInProgress,
  syncZoneFromSectorClearance: syncSector3ZoneFromSectorClearance,
  authorizeGalleryTransit,
  signGalleryTelemetrySeal,
  authorizeOutpost4Exit,
  canTravelToHub: canTravelFromSector3ToHub,
  resolveGalleryArchetype: resolveGalleryArchetypeHelper,
  getZoneBossProfile(zoneId: Sector3ZoneId): Sector3ZoneBossProfile {
    return SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  },
  buildSpawnMetadata(
    zoneId: Sector3ZoneId,
    spawns: readonly {
      readonly entity: number;
      readonly kind: string;
      readonly species?: string;
      readonly x: number;
      readonly z: number;
      readonly elite: boolean;
      readonly level: number;
    }[],
    seed: number,
  ): Sector3EntityMetadata[] {
    const rolledLevels = spawns.map((sp) => {
      const role = sp.elite
        ? 'elite'
        : sp.kind === 'runner' || sp.kind === 'drone'
          ? 'swarm'
          : sp.kind === 'enforcer'
            ? 'heavy'
            : 'core';
      return rollEnemySpawnLevel({
        seed,
        zoneId,
        floorIndex: 1,
        enemyId: entityIndex(sp.entity),
        characterLevel: Math.max(1, sp.level),
        role,
      }).level;
    });
    const affixAssignments = assignSector3PackAffixes(
      zoneId,
      spawns.map((sp, i) => ({
        id: entityIndex(sp.entity),
        x: sp.x,
        z: sp.z,
        unitLevel: rolledLevels[i] ?? sp.level,
        category: sp.elite ? 'rare' : 'common',
      })),
      seed,
    );
    return spawns.map((sp, i) => {
      const archetypeId = resolveGalleryArchetypeHelper(sp.kind, sp.species, sp.elite);
      const spawnLevel = rolledLevels[i] ?? sp.level;
      const tier = sp.elite
        ? 'elite'
        : sp.kind === 'enforcer'
          ? 'heavy'
          : sp.kind === 'runner' || sp.kind === 'drone'
            ? 'swarm'
            : 'core';
      return {
        entity: sp.entity,
        zoneId,
        archetypeId,
        isBoss: false,
        affixes: affixAssignments[i]?.affixes ?? [],
        spawnLevel,
        nameplateEnergy: resolveSector3NameplateEnergy(archetypeId, tier, 100 + spawnLevel * 18),
      };
    });
  },
  buildBossMetadata(zoneId: Sector3ZoneId, entity: number, spawnLevel: number): Sector3EntityMetadata {
    const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
    return {
      entity,
      zoneId,
      archetypeId: profile.bossId,
      isBoss: true,
      bossId: profile.bossId,
      affixes: [],
      spawnLevel,
    };
  },
};

export const sector3Adapter: SectorModule<Sector3ProgressState> = {
  id: SECTOR_CATALOG[3].sectorId,
  order: SECTOR_CATALOG[3].id,
  travel: sector3Travel,
  displayName: SECTOR3_NAME,
  hub: {
    id: SECTOR_CATALOG[3].hubTileset,
    sectorId: SECTOR_CATALOG[3].sectorId,
    displayName: HUB_GALLERY.label,
    hubIndex: SECTOR_CATALOG[3].id,
    nextSectorGate: {
      targetHubId: OUTPOST_4_HUB_ID,
      isUnlocked(sim: Sim): boolean {
        return canTravelFromSector3ToHub(
          readSector3ProgressFromSim(sim) ?? createSector3ProgressState(),
          OUTPOST_4_HUB_ID,
        ).allowed;
      },
    },
  },
  zones: SECTOR3_ZONES,
  bossArchetypeId: SECTOR3_ZONE_BOSS_PROFILES.polarized_prism.archetype,
  legacySaveKey: 'sector3Progress',
  createInitialProgress(): Sector3ProgressState {
    return createSector3ProgressState();
  },
  parseProgress(raw: unknown): Sector3ProgressState {
    return parseSector3ProgressOrDefault(raw);
  },
  parseProgressStrict(raw: unknown): StrictProgressParseResult<Sector3ProgressState> {
    const parsed = Sector3ProgressSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        success: false,
        issues: parsed.error.issues.map((issue) => ({ message: issue.message, path: issue.path })),
      };
    }
    return { success: true, data: parsed.data };
  },
  readFromSim(sim: Sim): Sector3ProgressState | undefined {
    return readSector3ProgressFromSim(sim);
  },
  writeToSim(sim: Sim, progress: Sector3ProgressState): void {
    writeSector3ProgressToSim(sim, progress);
  },
  onStep(sim: Sim): void {
    getSectorStepHandler('sector3')?.(sim);
    stepGalleryRuntime(sim);
    stepSector3Behaviours(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector3HudSummary(sim);
  },
};
