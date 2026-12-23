import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import {
  createOutpostServicesState,
  getOutpost2HubHudState,
  type OutpostServicesState,
} from '../../economy/outpostServices';
import { assignSector2PackAffixes, resolveFoundryArchetypeForSpecies } from '../../enemies/sector2Roster';
import { speciesById } from '../../enemies/tilesets';
import { entityIndex } from '../../entityIndex';
import { HUB_FOUNDRY } from '../../level/hubs/hub_foundry';
import type { Sim } from '../../sim';
import {
  type Act2FoundryHazardState,
  calibrateOutpost2HeatShield,
  createAct2FoundryHazardState,
  createOutpost2HubState,
  getAct2HazardHudState,
  OUTPOST2_RESTOCK_TIERS,
  type Outpost2HubState,
  Outpost2HubStateSchema,
  parseOutpost2HubStateOrDefault,
  purchaseOutpost2Consumable,
  repairAtOutpost2Station,
  resetAct2HazardExposure,
  stepAct2FoundryHazards,
  transitionAct2Zone,
  upgradeOutpost2RestockTier,
} from '../../systems/act2FoundryHazards';
import { rollEnemySpawnLevel } from '../../systems/enemyLevelScaling';
import { sector2Travel } from '../../systems/flow/sectorTravel';
import { alignHeatSink } from '../../systems/foundry/cooling';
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
import { Clock, Health } from '../../traits';
import type {
  Act2AffixIdContract,
  Act2EnemyKindContract,
  Act2HazardStepSummaryContract,
  Outpost2HubStateContract,
  Outpost2ServiceHudStateContract,
  Sector2EntityMetadataContract,
  Sector2HazardHudStateContract,
  Sector2ProgressionOps,
  Sector2ZoneIdContract,
  SectorHudSummary,
  SectorModule,
  StrictProgressParseResult,
  ZoneModule,
} from '../contracts';
import { getSectorStepHandler } from '../registry';

declare module '../../sim' {
  interface Sim {
    act2Hazards?: Act2FoundryHazardState;
  }
}

interface SimWithSector2Progress extends Sim {
  sector2Progress?: Sector2ProgressState;
  act2Hazards?: Act2FoundryHazardState;
  outpostServices?: OutpostServicesState;
  player?: { get(trait: unknown): unknown } | null;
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
    sectorId: SECTOR_CATALOG[2].sectorId,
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
  sectorId: SECTOR_CATALOG[2].sectorId,
  tilesetId: zoneId,
  targetLevel: SECTOR2_FIXED_ZONE_LEVELS[zoneId],
  displayName: SECTOR2_ZONE_LABELS[zoneId],
}));

const CAMPAIGN_TO_ACT2_AFFIX: Readonly<Record<string, Act2AffixIdContract>> = {
  volatile_core: 'volatile',
  vampiric_siphon: 'vampiric',
  shield_projector: 'shielded',
  phase_flicker: 'phased',
  reactive_plating: 'ferrofluid_surge',
  kinetic_suppressor: 'ferrofluid_surge',
  overclocked_servos: 'ferrofluid_surge',
  thermal_slag: 'thermal_crucible',
  coolant_leak: 'thermal_crucible',
  arc_capacitor: 'thermal_crucible',
  split_volley: 'thermal_crucible',
  signal_jammer: 'thermal_crucible',
};

function resolveFoundryArchetypeHelper(
  kind: string,
  speciesId?: string,
  elite = false,
): Act2EnemyKindContract {
  const species = speciesId ? speciesById(speciesId) : undefined;
  if (species) {
    return resolveFoundryArchetypeForSpecies(species);
  }
  switch (kind) {
    case 'runner':
      return 'ferrofluid_hound';
    case 'drone':
      return 'sodium_arc_drone';
    case 'heretic':
      return 'foundry_smelter';
    case 'enforcer':
      return 'slag_brute';
    default:
      return elite ? 'slag_brute' : 'foundry_smelter';
  }
}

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
  resolveFoundryArchetype: resolveFoundryArchetypeHelper,
  buildSpawnMetadata(
    zoneId: Sector2ZoneIdContract,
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
  ): Sector2EntityMetadataContract[] {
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
    const affixAssignments = assignSector2PackAffixes(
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
      if (sp.kind === 'understudy') {
        const bossId = getSector2ZoneSpec(zoneId).bossId;
        return {
          entity: sp.entity,
          zoneId,
          bossId,
          archetypeId: bossId,
          isBoss: true,
          isCapstone: false,
          affixes: [],
          act2Affixes: [],
          spawnLevel: sp.level,
        };
      }
      const affixes = affixAssignments[i]?.affixes ?? [];
      const act2Affixes: Act2AffixIdContract[] = [];
      for (const a of affixes) {
        const mapped = CAMPAIGN_TO_ACT2_AFFIX[a];
        if (mapped && !act2Affixes.includes(mapped)) {
          act2Affixes.push(mapped);
        }
      }
      return {
        entity: sp.entity,
        zoneId,
        archetypeId: resolveFoundryArchetypeHelper(sp.kind, sp.species, sp.elite),
        isBoss: false,
        isCapstone: false,
        affixes,
        act2Affixes,
        spawnLevel: rolledLevels[i] ?? sp.level,
      };
    });
  },
  buildBossMetadata(
    zoneId: Sector2ZoneIdContract,
    entity: number,
    spawnLevel: number,
  ): Sector2EntityMetadataContract {
    const spec = getSector2ZoneSpec(zoneId);
    const isCapstone = zoneId === 'amber_dew';
    const bossId = isCapstone ? 'cobalt_leviathan' : spec.bossId;
    return {
      entity,
      zoneId,
      archetypeId: bossId,
      isBoss: true,
      isCapstone,
      bossId,
      affixes: [],
      act2Affixes: [],
      spawnLevel,
    };
  },
  getAct2HazardHudState(sim: Sim): Sector2HazardHudStateContract | null {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) return null;
    return getAct2HazardHudState(haz);
  },
  getOutpost2HubHudState(sim: Sim): Outpost2ServiceHudStateContract {
    const s = sim as SimWithSector2Progress;
    const clockSeed = sim.world.get(Clock)?.seed ?? 1;
    const services = s.outpostServices ?? createOutpostServicesState(clockSeed, 1);
    const progress = s.sector2Progress ?? createSector2ProgressState();
    const hub = s.act2Hazards?.hub;
    const restockTier = hub?.restockTier ?? 1;
    let repairDeficit = 0;
    const pe = s.player;
    if (pe && typeof pe.get === 'function') {
      const h = pe.get(Health) as { hp: number; max: number } | undefined;
      if (h) repairDeficit += Math.max(0, h.max - h.hp);
    }
    if (hub?.heatShield.active) {
      repairDeficit += Math.max(0, hub.heatShield.maxShieldCharge - hub.heatShield.shieldCharge);
    }
    if (s.act2Hazards && s.act2Hazards.thermalMeter > 0) {
      repairDeficit += Math.ceil(s.act2Hazards.thermalMeter / 10);
    }
    const clampedDeficit = Math.ceil(repairDeficit);
    const discount = OUTPOST2_RESTOCK_TIERS[restockTier].repairDiscountPct / 100;
    const repairCostScrip =
      clampedDeficit > 0 ? Math.max(1, Math.round(clampedDeficit * 1.5 * (1 - discount))) : 0;

    return getOutpost2HubHudState(services, {
      restockTier,
      repairCostScrip,
      unlockedConsumableIds: hub?.unlockedConsumableIds,
      consumableInventory: hub?.consumableInventory,
      zoneClearances: {
        sodium_lightbox: progress.zones.sodium_lightbox.status,
        ferrofluid_forge: progress.zones.ferrofluid_forge.status,
        amber_dew: progress.zones.amber_dew.status,
      },
      capstoneDefeated: progress.zones.amber_dew.bossDefeated,
    });
  },
  createOutpost2HubState(): Outpost2HubStateContract {
    return createOutpost2HubState();
  },
  parseOutpost2HubStateOrDefault(raw: unknown): Outpost2HubStateContract {
    return parseOutpost2HubStateOrDefault(raw);
  },
  parseOutpost2HubStateStrict(raw: unknown): StrictProgressParseResult<Outpost2HubStateContract> {
    const parsed = Outpost2HubStateSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        success: false,
        issues: parsed.error.issues.map((issue) => ({ message: issue.message, path: issue.path })),
      };
    }
    return { success: true, data: parsed.data };
  },
  createAct2HazardState(opts): Act2FoundryHazardState {
    return createAct2FoundryHazardState({
      zoneId: opts.zoneId,
      seed: opts.seed,
      hub: opts.hub as Outpost2HubState | undefined,
    });
  },
  stepAct2Hazards(sim, input): Act2HazardStepSummaryContract | null {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) return null;
    const res = stepAct2FoundryHazards(haz, input);
    return {
      zoneId: res.zoneId,
      burnBuildup: res.burnBuildup,
      damageTaken: res.damageTaken,
      events: res.events,
    };
  },
  resetAct2HazardExposure(sim): void {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (haz) {
      resetAct2HazardExposure(haz);
    }
  },
  transitionAct2Zone(sim, zoneId, seed): void {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (haz) {
      transitionAct2Zone(haz, zoneId, seed);
      alignHeatSink(haz, sim.nav, sim.level.start);
    }
  },
  upgradeOutpost2RestockTier(sim, credits) {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) {
      return { ok: false, remainingCredits: credits, restockTier: 1 };
    }
    const res = upgradeOutpost2RestockTier(haz.hub, credits);
    return {
      ok: res.ok,
      remainingCredits: res.remainingCredits,
      restockTier: haz.hub.restockTier,
    };
  },
  purchaseOutpost2Consumable(sim, itemId, credits) {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) {
      return { ok: false, remainingCredits: credits, isStim: false };
    }
    const res = purchaseOutpost2Consumable(haz.hub, itemId, credits);
    const itemDef = res.ok
      ? OUTPOST2_RESTOCK_TIERS[haz.hub.restockTier].unlockedConsumables.find((c) => c.id === itemId)
      : undefined;
    return {
      ok: res.ok,
      remainingCredits: res.remainingCredits,
      isStim: itemDef?.category === 'stim',
    };
  },
  repairAtOutpost2Station(sim, repairDeficit, credits) {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) {
      return { ok: false, remainingCredits: credits };
    }
    const res = repairAtOutpost2Station(haz.hub, repairDeficit, credits);
    return { ok: res.ok, remainingCredits: res.remainingCredits };
  },
  calibrateOutpost2HeatShield(sim, tier, credits) {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) {
      return { ok: false, remainingCredits: credits };
    }
    const res = calibrateOutpost2HeatShield(haz.hub, tier, credits);
    return { ok: res.ok, remainingCredits: res.remainingCredits };
  },
};

export const sector2Adapter: SectorModule<Sector2ProgressState> = {
  id: SECTOR_CATALOG[2].sectorId,
  order: SECTOR_CATALOG[2].id,
  travel: sector2Travel,
  displayName: 'SECTOR II — SODIUM FOUNDRY',
  hub: {
    id: SECTOR_CATALOG[2].hubTileset,
    sectorId: SECTOR_CATALOG[2].sectorId,
    displayName: HUB_FOUNDRY.label,
    hubIndex: SECTOR_CATALOG[2].id,
    nextSectorGate: {
      targetHubId: OUTPOST_3_HUB_ID,
      isUnlocked(sim: Sim): boolean {
        return canTravelFromSector2ToHub(
          readSector2ProgressFromSim(sim) ?? createSector2ProgressState(),
          OUTPOST_3_HUB_ID,
        ).allowed;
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
  onZoneEnter(sim: Sim, zoneId: string): void {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz) return;
    if (
      zoneId === 'hub_foundry' ||
      zoneId === 'sodium_lightbox' ||
      zoneId === 'ferrofluid_forge' ||
      zoneId === 'amber_dew'
    ) {
      haz.zoneId = zoneId;
    }
  },
  serializeTransientState(sim: Sim): Record<string, unknown> | undefined {
    const hub = (sim as SimWithSector2Progress).act2Hazards?.hub;
    if (!hub) return undefined;
    return { outpost2Hub: structuredClone(hub) };
  },
  restoreTransientState(sim: Sim, raw: unknown): void {
    const haz = (sim as SimWithSector2Progress).act2Hazards;
    if (!haz || typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
    const rec = raw as Record<string, unknown>;
    const rawHub = 'outpost2Hub' in rec ? rec.outpost2Hub : rec;
    if (rawHub === undefined) return;
    haz.hub = parseOutpost2HubStateOrDefault(rawHub);
    resetAct2HazardExposure(haz);
  },
  getHudSummary(sim: Sim): SectorHudSummary {
    return buildSector2HudSummary(sim);
  },
};
