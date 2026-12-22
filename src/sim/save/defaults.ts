/** Fills every optional field of a save with a safe default. */
import type {
  Sector2ProgressContract,
  Sector2ProgressionOps,
  Sector3ProgressContract,
} from '../content/contracts';
import { ensureDefaultSectorsRegistered, getSectorOps, listSectorModules } from '../content/registry';
import { createOutpostServicesState, parseOutpostServicesState } from '../economy/outpostServices';
import type { StashState } from '../economy/stash';
import type { InventoryState } from '../items';
import {
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  type ResolvedSavedItem,
  type SavedItem,
} from '../items/itemSchema';
import { createRarityPacingState } from '../items/rarityPacing';
import { createWeaponRackState } from '../items/weaponRack';
import { aggregateTelemetryWall } from '../npc/hubProgression';
import { type ChassisProfileId, DEFAULT_CHASSIS_PROFILE_ID } from '../systems/chassisProfiles';
import { createHubBountiesState } from '../systems/hubBounties';
import { createPrologueState, type PrologueState } from '../systems/prologueOnboarding';
import type { SkillLoadoutSaveSlots } from '../systems/skills';
import { cloneRecords, isPlainRecord, type SectorRecords } from './records';
import { parseRegisteredSectorOrDefault } from './schemas/sectors';
import { createDefaultLoadouts, createDefaultStash } from './schemas/storage';
import { createDefaultSectorProgressSave } from './sector1Progress';
import type { ExtendedSaveData, ResolvedInventoryState, ResolvedSaveData, SectorProgressSave } from './types';

/** Hydrates optional `locked` and `grantedSkills` fields on a saved item and any socketed gems. */
export function resolveItemDefaults(item: SavedItem): ResolvedSavedItem {
  return {
    ...structuredClone(item),
    sockets: item.sockets
      ? {
          lens: item.sockets.lens ? resolveItemDefaults(item.sockets.lens) : null,
          cue: item.sockets.cue ? resolveItemDefaults(item.sockets.cue) : null,
        }
      : null,
    locked: item.locked ?? DEFAULT_ITEM_LOCKED,
    grantedSkills: [...(item.grantedSkills ?? DEFAULT_ITEM_GRANTED_SKILLS)],
  };
}

function resolveInventory(inv: InventoryState): ResolvedInventoryState {
  return {
    ...(inv.sovereignCatalysts ? { sovereignCatalysts: inv.sovereignCatalysts } : {}),
    ...(inv.recovery?.length ? { recovery: inv.recovery.map((it) => resolveItemDefaults(it)) } : {}),
    items: inv.items.map((it) => resolveItemDefaults(it)),
    equipped: {
      weapon: inv.equipped.weapon ? resolveItemDefaults(inv.equipped.weapon) : null,
      head: inv.equipped.head ? resolveItemDefaults(inv.equipped.head) : null,
      chest: inv.equipped.chest ? resolveItemDefaults(inv.equipped.chest) : null,
      gloves: inv.equipped.gloves ? resolveItemDefaults(inv.equipped.gloves) : null,
      boots: inv.equipped.boots ? resolveItemDefaults(inv.equipped.boots) : null,
      lanyard: inv.equipped.lanyard ? resolveItemDefaults(inv.equipped.lanyard) : null,
    },
    stims: inv.stims,
    currencies: { ...inv.currencies },
    nextId: inv.nextId,
  };
}

function resolveStash(stash: StashState | undefined): StashState {
  return stash
    ? {
        activeTab: stash.activeTab,
        tabs: stash.tabs.map((tab) => tab.map((slot) => (slot ? resolveItemDefaults(slot) : null))),
      }
    : createDefaultStash();
}

function copySector1Progress(p: SectorProgressSave): SectorProgressSave {
  return {
    clearedZones: [...p.clearedZones],
    floorCheckpoints: { ...p.floorCheckpoints },
    outpost2GateState: p.outpost2GateState,
    krollTransitAuthorized: p.krollTransitAuthorized,
    telemetrySealSigned: p.telemetrySealSigned,
  };
}

/** Progress per Sector id: what the save has there, else the older field of that Sector, else a fresh start. */
function resolveProgressById(
  save: ExtendedSaveData,
  sectorProgress: SectorProgressSave,
  sector2Progress: Sector2ProgressContract,
  sector3Progress: Sector3ProgressContract,
): SectorRecords {
  const sectorProgressById = cloneRecords(save.sectorProgressById);
  const saveRecord = save as unknown as Record<string, unknown>;
  for (const mod of listSectorModules()) {
    if (sectorProgressById[mod.id] !== undefined) continue;
    if (mod.id === 'sector1') {
      sectorProgressById.sector1 = structuredClone(sectorProgress) as unknown as Record<string, unknown>;
    } else if (mod.id === 'sector2') {
      sectorProgressById.sector2 = structuredClone(sector2Progress) as unknown as Record<string, unknown>;
    } else if (mod.id === 'sector3') {
      sectorProgressById.sector3 = structuredClone(sector3Progress) as unknown as Record<string, unknown>;
    } else {
      const raw = mod.legacySaveKey ? saveRecord[mod.legacySaveKey] : undefined;
      const hydrated = raw !== undefined ? mod.parseProgress(raw) : mod.createInitialProgress();
      if (isPlainRecord(hydrated)) {
        sectorProgressById[mod.id] = structuredClone(hydrated);
      }
    }
  }
  return sectorProgressById;
}

/** Hydrates all optional Section/Hub extension fields with deterministic safe defaults. */
export function resolveSaveDefaults(save: ExtendedSaveData): ResolvedSaveData {
  const inventory = resolveInventory(save.inventory);
  const stash = resolveStash(save.stash);
  const loadouts = save.loadouts ? structuredClone(save.loadouts) : createDefaultLoadouts();
  const weaponRack = save.weaponRack ? structuredClone(save.weaponRack) : createWeaponRackState();
  const hubBounties = save.hubBounties
    ? structuredClone(save.hubBounties)
    : createHubBountiesState(save.seed, 0);
  const telemetryWall = save.telemetryWall ? structuredClone(save.telemetryWall) : aggregateTelemetryWall({});
  const rarityPacing = save.rarityPacing ? structuredClone(save.rarityPacing) : createRarityPacingState();
  ensureDefaultSectorsRegistered();
  const rawSectorProgress = save.sectorProgress ?? save.sector1Progress;
  const sectorProgress = rawSectorProgress
    ? copySector1Progress(rawSectorProgress)
    : createDefaultSectorProgressSave();
  const sector1Progress = copySector1Progress(sectorProgress);
  const sector2Progress = parseRegisteredSectorOrDefault<Sector2ProgressContract>(
    'sector2',
    save.sector2Progress ?? save.sectorProgressById?.sector2,
  );
  const sector3Progress = parseRegisteredSectorOrDefault<Sector3ProgressContract>(
    'sector3',
    save.sector3Progress ?? save.sectorProgressById?.sector3,
  );
  const sectorProgressById = resolveProgressById(save, sectorProgress, sector2Progress, sector3Progress);
  const prologue: PrologueState = save.prologue
    ? { ...save.prologue }
    : createPrologueState({ skipPrologue: true });
  const seenBeatIds = save.seenBeatIds ? [...new Set(save.seenBeatIds)] : [];
  const unlockedLoreIds = save.unlockedLoreIds ? [...save.unlockedLoreIds] : [];
  const chassisProfile: ChassisProfileId = save.chassisProfile ?? DEFAULT_CHASSIS_PROFILE_ID;
  const skillLoadout: SkillLoadoutSaveSlots = save.skillLoadout
    ? [save.skillLoadout[0], save.skillLoadout[1], save.skillLoadout[2], save.skillLoadout[3]]
    : [null, null, null, null];
  const finaleBossDefeated = Boolean(save.finaleBossDefeated);
  const outpostServices = save.outpostServices
    ? parseOutpostServicesState(save.outpostServices, save.seed)
    : createOutpostServicesState(save.seed, 1);
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!s2Ops) {
    throw new Error("Sector ops 'sector2' are not registered.");
  }
  const rawOutpost2Hub = save.outpost2Hub ?? save.sectorTransientStateById?.sector2?.outpost2Hub;
  const outpost2Hub = rawOutpost2Hub
    ? s2Ops.parseOutpost2HubStateOrDefault(rawOutpost2Hub)
    : s2Ops.createOutpost2HubState();
  const sectorTransientStateById = cloneRecords(save.sectorTransientStateById);

  return {
    v: save.v,
    seed: save.seed,
    inventory,
    run: { ...save.run },
    stash,
    loadouts,
    weaponRack,
    hubBounties,
    telemetryWall,
    rarityPacing,
    sectorProgress,
    sector1Progress,
    sector2Progress,
    sector3Progress,
    sectorProgressById,
    sectorTransientStateById,
    prologue,
    seenBeatIds,
    unlockedLoreIds,
    chassisProfile,
    skillLoadout,
    finaleBossDefeated,
    outpostServices,
    outpost2Hub,
  };
}
