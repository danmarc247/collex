/** Fills every optional field of a save with a safe default. Pure — requires no Koota world. */
import type {
  Outpost2HubStateContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
} from '../content/contracts';
import {
  ensureDefaultSectorsRegistered,
  getSectorModule,
  getSectorOps,
  listSectorModules,
} from '../content/registry';
import type { Sector3ProgressContract } from '../content/sector3Contracts';
import {
  createOutpostServicesState,
  type OutpostServicesState,
  parseOutpostServicesState,
  type StashState,
} from '../economy';
import {
  createRarityPacingState,
  createWeaponRackState,
  type InventoryState,
  type ResolvedSavedItem,
  type SavedItem,
  withItemDefaults,
} from '../items';
import { aggregateTelemetryWall } from '../npc/hubProgression';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  createDefaultSectorProgressSave,
  createHubBountiesState,
  createPrologueState,
  DEFAULT_CHASSIS_PROFILE_ID,
  type PrologueState,
  type SkillLoadoutSaveSlots,
} from '../systems';
import type {
  ExtendedSaveData,
  ResolvedInventoryState,
  ResolvedSaveData,
  SectorProgressSave,
} from '../systems/saveBridges/types';
import { cloneRecords, isPlainRecord, type SectorRecords } from './records';
import { parseRegisteredSectorOrDefault } from './schemas/sectors';
import { createDefaultLoadouts, createDefaultStash } from './schemas/storage';
import { canonicalSave, dedupeSaveIds } from './sectorRecords';

export interface ResolvePrologueOptions {
  /** When true, repairs legacy saves stuck with an open prologue past level 1 or after clearing a sector. */
  readonly repairLegacyPrologue?: boolean;
  /** Used only when `save` is absent (fresh campaign start); defaults to `true`. */
  readonly skipPrologue?: boolean;
  /** Live or saved run counters for the legacy prologue repair check. */
  readonly run?: { readonly level: number; readonly sectorsCleared: number };
}

/** Hydrates optional `locked` and `grantedSkills` fields on a saved item and any socketed gems. */
export function resolveItemDefaults(item: SavedItem): ResolvedSavedItem {
  return withItemDefaults(structuredClone(item));
}

function resolveInventory(inv: InventoryState): ResolvedInventoryState {
  return {
    ...(inv.sovereignCatalysts ? { sovereignCatalysts: inv.sovereignCatalysts } : {}),
    ...(inv.recovery?.length ? { recovery: inv.recovery.map((it) => resolveItemDefaults(it)) } : {}),
    ...(inv.workshop ? { workshop: structuredClone(inv.workshop) } : {}),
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
    ...(inv.stimCooldown ? { stimCooldown: inv.stimCooldown } : {}),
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

/** Resolves compact Sector 1 progress from a canonicalized save, falling back to clean defaults. */
export function resolveSector1ProgressSave(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): SectorProgressSave {
  const raw = save?.sectorProgress ?? save?.sector1Progress;
  return raw ? copySector1Progress(raw) : createDefaultSectorProgressSave();
}

/** Resolves Sector 2 progress from a canonicalized save, falling back to clean defaults. */
export function resolveSector2Progress(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector2ProgressContract {
  return parseRegisteredSectorOrDefault<Sector2ProgressContract>(
    'sector2',
    save?.sector2Progress ?? save?.sectorProgressById?.sector2,
  );
}

/** Resolves Sector 3 progress from a canonicalized save, falling back to clean defaults. */
export function resolveSector3Progress(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector3ProgressContract {
  return parseRegisteredSectorOrDefault<Sector3ProgressContract>(
    'sector3',
    save?.sector3Progress ?? save?.sectorProgressById?.sector3,
  );
}

/** Resolves persisted Prologue onboarding state, optionally repairing stuck legacy saves. */
export function resolvePrologueState(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  opts?: ResolvePrologueOptions,
): PrologueState {
  const runCounters = opts?.run ?? save?.run;
  // A save past level 1 with an open prologue left the corridor through a bug fixed on 21 Dec 2026.
  const prologueLeftBehind =
    opts?.repairLegacyPrologue === true &&
    save?.prologue?.prologueCompleted === false &&
    runCounters !== undefined &&
    (runCounters.level > 1 || runCounters.sectorsCleared > 0);
  if (prologueLeftBehind) {
    return createPrologueState({ skipPrologue: true, firstHubBriefingComplete: false });
  }
  if (save?.prologue) {
    return { ...save.prologue };
  }
  return createPrologueState({ skipPrologue: save ? true : (opts?.skipPrologue ?? true) });
}

/** Resolves the persisted Chassis Profile id, defaulting cleanly on absent or unknown ids. */
export function resolveChassisProfile(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): ChassisProfileId {
  const candidate = save?.chassisProfile;
  if (candidate && Object.hasOwn(CHASSIS_PROFILES, candidate)) {
    return candidate;
  }
  return DEFAULT_CHASSIS_PROFILE_ID;
}

/** Resolves persisted 4-slot skill bindings without live world validation. */
export function resolveSkillLoadoutSlots(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): SkillLoadoutSaveSlots {
  return save?.skillLoadout
    ? [save.skillLoadout[0], save.skillLoadout[1], save.skillLoadout[2], save.skillLoadout[3]]
    : [null, null, null, null];
}

/** Resolves whether the finale boss has been defeated from either the top-level flag or Sector V progress. */
export function resolveFinaleBossDefeated(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  parsedSector5?: unknown,
): boolean {
  if (!save) return false;
  if (save.finaleBossDefeated) return true;
  const rawS5 =
    parsedSector5 ??
    save.sectorProgressById?.sector5 ??
    (save as unknown as Record<string, unknown>).sector5Progress;
  if (rawS5 === undefined) return false;
  if (isPlainRecord(rawS5) && rawS5.finaleBossDefeated === true) return true;
  ensureDefaultSectorsRegistered();
  const parsed = getSectorModule('sector5')?.parseProgress(rawS5);
  return isPlainRecord(parsed) && parsed.finaleBossDefeated === true;
}

/** Resolves persisted Outpost Services state with deterministic seed fallback. */
export function resolveOutpostServices(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  seed: number,
): OutpostServicesState {
  return save?.outpostServices
    ? parseOutpostServicesState(save.outpostServices, seed)
    : createOutpostServicesState(seed, 1);
}

/** Resolves persisted Outpost II hub state from either the named field or Sector II transient state. */
export function resolveOutpost2Hub(
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Outpost2HubStateContract {
  ensureDefaultSectorsRegistered();
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!s2Ops) {
    throw new Error("Sector ops 'sector2' are not registered.");
  }
  const rawOutpost2Hub = save?.outpost2Hub ?? save?.sectorTransientStateById?.sector2?.outpost2Hub;
  return rawOutpost2Hub
    ? s2Ops.parseOutpost2HubStateOrDefault(rawOutpost2Hub)
    : s2Ops.createOutpost2HubState();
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
  save = canonicalSave(save);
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
  const sectorProgress = resolveSector1ProgressSave(save);
  const sector1Progress = copySector1Progress(sectorProgress);
  const sector2Progress = resolveSector2Progress(save);
  const sector3Progress = resolveSector3Progress(save);
  const sectorProgressById = resolveProgressById(save, sectorProgress, sector2Progress, sector3Progress);
  const prologue = resolvePrologueState(save);
  const seenBeatIds = dedupeSaveIds(save.seenBeatIds);
  const unlockedLoreIds = dedupeSaveIds(save.unlockedLoreIds);
  const chassisProfile = resolveChassisProfile(save);
  const skillLoadout = resolveSkillLoadoutSlots(save);
  const finaleBossDefeated = resolveFinaleBossDefeated(save, sectorProgressById.sector5);
  const outpostServices = resolveOutpostServices(save, save.seed);
  const outpost2Hub = resolveOutpost2Hub(save);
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
    provingTrials: [...(save.provingTrials ?? [])],
    // Absent without an open Zone run: there is no default to fill in.
    ...(save.comboHintSeen ? { comboHintSeen: true } : {}),
    ...(save.paidEnemies ? { paidEnemies: structuredClone(save.paidEnemies) } : {}),
    ...(save.zoneRuns ? { zoneRuns: structuredClone(save.zoneRuns) } : {}),
    ...(save.resume ? { resume: { ...save.resume } } : {}),
  };
}
