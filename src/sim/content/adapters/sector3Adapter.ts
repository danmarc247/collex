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
import { HUB_GALLERY } from '../../level/hubs/hub_gallery';
import type { Sim } from '../../sim';
import { rollEnemySpawnLevel } from '../../systems/enemyLevelScaling';
import {
  createPolarizedPrismState,
  type LaserPrismSystemState,
  stepLaserPrismSystem,
} from '../../systems/laserPrism';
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
import { Health, IsPlayer, Position } from '../../traits';
import {
  createHubGalleryState,
  type HubGalleryState,
  stepHubGalleryState,
  syncHubGalleryPortalsWithProgress,
} from '../../zones/hubGallery';
import {
  type BloomGalleryLayout,
  createTriptychMonolithState,
  generateBloomGalleryLayout,
  stepTriptychMonolithState,
  type TriptychMonolithZoneState,
} from '../../zones/opticZones';
import type {
  Sector3ProgressionOps,
  SectorHudSummary,
  SectorModule,
  StrictProgressParseResult,
  ZoneModule,
} from '../contracts';
import { getSectorStepHandler } from '../registry';

export interface Sector3ZoneRuntimeState {
  readonly levelKey: string;
  readonly activeZoneId: 'hub_gallery' | Sector3ZoneId;
  hubGallery: HubGalleryState | null;
  bloomLayout: BloomGalleryLayout | null;
  triptych: TriptychMonolithZoneState | null;
  laserPrism: LaserPrismSystemState | null;
}

interface SimWithSector3Progress extends Sim {
  sector3Progress?: Sector3ProgressState;
  sector3ZoneRuntime?: Sector3ZoneRuntimeState;
}

export function readSector3ZoneRuntime(sim: Sim): Sector3ZoneRuntimeState | undefined {
  return (sim as SimWithSector3Progress).sector3ZoneRuntime;
}

function resolveActiveSector3ZoneId(sim: Sim): 'hub_gallery' | Sector3ZoneId | null {
  const tilesetId = sim.level?.tilesetId;
  if (tilesetId === 'bloom_gallery' || tilesetId === 'triptych_monolith' || tilesetId === 'polarized_prism') {
    return tilesetId;
  }
  if (tilesetId === 'hub_gallery') {
    return 'hub_gallery';
  }
  return null;
}

function stepSector3ZoneRuntime(sim: Sim): void {
  const zoneId = resolveActiveSector3ZoneId(sim);
  const simS3 = sim as SimWithSector3Progress;
  if (!zoneId) {
    simS3.sector3ZoneRuntime = undefined;
    return;
  }

  const seed = sim.level.seed | 0;
  const levelKey = `${zoneId}:${seed}`;
  let runtime = simS3.sector3ZoneRuntime;

  if (!runtime || runtime.levelKey !== levelKey) {
    const progress = readSector3ProgressFromSim(sim) ?? createSector3ProgressState();
    runtime = {
      levelKey,
      activeZoneId: zoneId,
      hubGallery: zoneId === 'hub_gallery' ? createHubGalleryState(seed, progress) : null,
      bloomLayout: zoneId === 'bloom_gallery' ? generateBloomGalleryLayout(seed) : null,
      triptych: zoneId === 'triptych_monolith' ? createTriptychMonolithState(seed) : null,
      laserPrism: zoneId === 'polarized_prism' ? createPolarizedPrismState(seed) : null,
    };
    simS3.sector3ZoneRuntime = runtime;
  }

  if (runtime.activeZoneId === 'hub_gallery' && runtime.hubGallery) {
    const progress = readSector3ProgressFromSim(sim) ?? createSector3ProgressState();
    const synced = syncHubGalleryPortalsWithProgress(runtime.hubGallery, progress);
    runtime.hubGallery = stepHubGalleryState(synced, 1);
    return;
  }

  if (runtime.activeZoneId === 'triptych_monolith' && runtime.triptych) {
    runtime.triptych = stepTriptychMonolithState(runtime.triptych, 1).state;
    return;
  }

  if (runtime.activeZoneId === 'polarized_prism' && runtime.laserPrism) {
    const playerEntity = sim.world.queryFirst(IsPlayer, Position, Health);
    const targets = [];
    if (playerEntity) {
      const pos = playerEntity.get(Position);
      const hp = playerEntity.get(Health);
      if (pos && hp) {
        targets.push({ id: 'player', position: { x: pos.x, z: pos.z }, radius: 0.45, hp: hp.hp });
      }
    }
    const res = stepLaserPrismSystem(runtime.laserPrism, targets, 1);
    runtime.laserPrism = res.state;
    const dmg = res.targetResults.player?.damageTaken ?? 0;
    if (playerEntity && dmg > 0) {
      const hp = playerEntity.get(Health);
      if (hp) {
        playerEntity.set(Health, { ...hp, hp: Math.max(0, hp.hp - dmg) });
      }
    }
  }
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
        enemyId: sp.entity,
        characterLevel: Math.max(1, sp.level),
        role,
      }).level;
    });
    const affixAssignments = assignSector3PackAffixes(
      zoneId,
      spawns.map((sp, i) => ({
        id: sp.entity,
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
    stepSector3ZoneRuntime(sim);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector3HudSummary(sim);
  },
};
