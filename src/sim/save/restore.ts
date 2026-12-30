/** Canonical staged pipeline for restoring persisted save state into a live simulation. */
import type { Sector2ProgressContract, Sector2ProgressionOps } from '../content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../content/registry';
import type { Sector3ProgressContract } from '../content/sector3Contracts';
import { type OutpostServicesState, unlockOutpostsForSector } from '../economy';
import {
  applyPaidEnemies,
  applySkillLoadoutSave as applySkillLoadoutSlots,
  applyZoneFields,
  createSectorProgressState,
  ensureSector1State,
  initHubStorage,
  initProvingTrials,
  initRarityPacing,
  initSector1Record,
  liveSector1Restorers,
  liveSector2Restorers,
  liveSector3Restorers,
  type PrologueState,
  recordFinaleBossDefeated,
  restoreComboHint,
  type SectorProgressState,
  type SimInternal,
  type SkillLoadoutSaveSlots,
  sectorProgressFromSave,
  setActiveChassisProfile,
  setSector1Progress,
} from '../systems';
import type { ExtendedSaveData, ResolvedSaveData } from '../systems/saveBridges/types';
import type { Sim } from '../world/sim';
import { Clock, Run } from '../world/traits';
import {
  type ResolvePrologueOptions,
  resolveChassisProfile,
  resolveFinaleBossDefeated,
  resolveOutpostServices,
  resolvePrologueState,
  resolveSector2Progress,
  resolveSector3Progress,
} from './defaults';
import { canonicalSave, dedupeSaveIds, restoreSectorRecords } from './sectorRecords';

export interface RestoreSaveOptions {
  /** When true, repairs legacy saves stuck with an open prologue past level 1 or after clearing a sector. */
  readonly repairLegacyPrologue?: boolean;
  /** Used only when `save` is absent on initial sim creation; defaults to `true`. */
  readonly skipPrologue?: boolean;
}

export interface RestoreSavePreEnterResult {
  readonly canonical: ExtendedSaveData | null;
  readonly sector1Progress: SectorProgressState;
  readonly sector2Progress: Sector2ProgressContract;
  readonly sector3Progress: Sector3ProgressContract;
  readonly prologue: PrologueState;
  readonly finaleBossDefeated: boolean;
  readonly hasSavedOutpostServices: boolean;
}

export interface RestoreSavePostEnterResult {
  readonly skillLoadout: SkillLoadoutSaveSlots;
}

export interface RestoreSaveResult {
  readonly sector1Progress: SectorProgressState;
  readonly sector2Progress: Sector2ProgressContract;
  readonly sector3Progress: Sector3ProgressContract;
  readonly prologue: PrologueState;
  readonly skillLoadout: SkillLoadoutSaveSlots;
  readonly finaleBossDefeated: boolean;
}

/** Restores persisted `sectorProgress` / `sector1Progress`, floor checkpoints, `outpost2GateState`, and deduped lore/beats into a live `Sim`. */
export function applySector1Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): SectorProgressState {
  const canonical = save ? canonicalSave(save) : null;
  const s1 = ensureSector1State(sim);
  const restorer = liveSector1Restorers.get(sim.world);
  let next: SectorProgressState;
  if (canonical && restorer) {
    next = restorer(canonical);
  } else {
    next = canonical
      ? sectorProgressFromSave(canonical.sectorProgress ?? canonical.sector1Progress)
      : createSectorProgressState();
    setSector1Progress(sim, s1, next);
  }
  s1.unlockedLoreIds = dedupeSaveIds(canonical?.unlockedLoreIds);
  s1.seenBeatIds = dedupeSaveIds(canonical?.seenBeatIds);
  s1.dirty = false;
  return next;
}

/** Restores persisted `prologue` onboarding state into a live `Sim` (defaults to completed for older saves). */
export function applyPrologueSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  opts?: ResolvePrologueOptions,
): PrologueState {
  const next = resolvePrologueState(save, opts);
  (sim as Sim & { prologue?: PrologueState }).prologue = next;
  return next;
}

/** Restores persisted `sector2Progress` state into a live `Sim` (defaults to fresh Sector 2 progress for older saves). */
export function applySector2Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector2ProgressContract {
  ensureDefaultSectorsRegistered();
  const canonical = save ? canonicalSave(save) : null;
  const restorer = liveSector2Restorers.get(sim.world);
  if (restorer) {
    const restored = restorer(canonical ?? ({} as ExtendedSaveData));
    (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = restored;
    return restored;
  }
  const next = resolveSector2Progress(canonical);
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
  return next;
}

/** Restores persisted `sector3Progress` state into a live `Sim` (defaults to fresh Sector 3 progress for older saves). */
export function applySector3Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector3ProgressContract {
  ensureDefaultSectorsRegistered();
  const canonical = save ? canonicalSave(save) : null;
  const restorer = liveSector3Restorers.get(sim.world);
  if (restorer) {
    const restored = restorer(canonical ?? ({} as ExtendedSaveData));
    (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = restored;
    return restored;
  }
  const next = resolveSector3Progress(canonical);
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
  return next;
}

/** Restores persisted `finaleBossDefeated` state into a live `Sim`, combining the top-level flag with Sector V progress. */
export function applyFinaleProgressSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  parsedSector5?: unknown,
): boolean {
  const defeated = resolveFinaleBossDefeated(save, parsedSector5);
  if (defeated) {
    recordFinaleBossDefeated(sim);
  } else {
    (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = false;
  }
  return defeated;
}

/** Restores persisted `skillLoadout` bindings into a live `Sim`, re-validating against gear and chassis unlocks. */
export function applySkillLoadoutSave(
  sim: Sim,
  saveOrSlots: ExtendedSaveData | ResolvedSaveData | readonly (string | null)[] | null | undefined,
): SkillLoadoutSaveSlots {
  if (Array.isArray(saveOrSlots)) {
    return applySkillLoadoutSlots(sim, saveOrSlots);
  }
  const save = saveOrSlots as ExtendedSaveData | ResolvedSaveData | null | undefined;
  return applySkillLoadoutSlots(sim, save?.skillLoadout);
}

/**
 * Stage 1 (pre-`enterLevel`): canonicalizes save data and restores paid enemies, hub storage
 * (stash, loadouts, weaponRack, hubBounties), rarity pacing, sector progress/records/transients,
 * finale boss status, prologue state, and outpost services (with fallback unlock).
 */
export function restoreSavePreEnter(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  opts?: RestoreSaveOptions,
): RestoreSavePreEnterResult {
  ensureDefaultSectorsRegistered();
  const canonical = save ? canonicalSave(save) : null;

  applyPaidEnemies(sim, canonical?.paidEnemies);
  initHubStorage(sim as SimInternal, canonical ?? undefined);

  // `initRarityPacing` is a no-op when `rarityPacing` is absent; clear first so null/older saves reset cleanly.
  sim.rarityPacing = undefined;
  initRarityPacing(sim as SimInternal, canonical ?? undefined);
  initProvingTrials(sim, canonical?.provingTrials);

  // Reset Sector II transient hub state when absent so `applySave(sim, null)` clears stale upgrades/exposure.
  if (!canonical?.sectorTransientStateById?.sector2) {
    const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
    if (s2Ops) {
      getSectorModule('sector2')?.restoreTransientState?.(sim, {
        outpost2Hub: s2Ops.createOutpost2HubState(),
      });
    }
  }

  // Clear stale finale flag before `restoreSectorRecords` so `sector5.writeToSim` cannot carry over a prior true.
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = false;
  const sector1Progress = applySector1Save(sim, canonical);
  const sector2Progress = applySector2Save(sim, canonical);
  const sector3Progress = applySector3Save(sim, canonical);
  restoreSectorRecords(sim, canonical, {
    sector1: sector1Progress,
    sector2: sector2Progress,
    sector3: sector3Progress,
  });

  const finaleBossDefeated = applyFinaleProgressSave(sim, canonical, sim.sectorProgressById?.sector5);

  const runState = sim.world.get(Run);
  const prologue = applyPrologueSave(sim, canonical, {
    repairLegacyPrologue: opts?.repairLegacyPrologue,
    skipPrologue: opts?.skipPrologue,
    run: runState,
  });

  const clockSeed = sim.world.get(Clock)?.seed ?? canonical?.seed ?? 1;
  const outpostServices = resolveOutpostServices(canonical, clockSeed);
  const hasSavedOutpostServices = Boolean(canonical?.outpostServices);
  if (!hasSavedOutpostServices && runState) {
    const { scene, depth, outpost } = runState;
    if (
      scene === 'foundry' ||
      (scene === 'hub' && depth >= 1) ||
      outpost >= 1 ||
      sector1Progress.outpost2GateState === 'authorized_open'
    ) {
      const unlockedSector = Math.min(5, Math.max(2, scene === 'hub' ? depth + 1 : 2, outpost + 1)) as
        | 1
        | 2
        | 3
        | 4
        | 5;
      unlockOutpostsForSector(outpostServices, unlockedSector);
    }
  }
  (sim as Sim & { outpostServices?: OutpostServicesState }).outpostServices = outpostServices;

  return {
    canonical,
    sector1Progress,
    sector2Progress,
    sector3Progress,
    prologue,
    finaleBossDefeated,
    hasSavedOutpostServices,
  };
}

/**
 * Stage 2 (post-`enterLevel`): restores chassis profile (before skill validation), skill loadout,
 * campaign zone runs + resume checkpoint (after sector progress), and Sector I telemetry wall
 * record (after zone runs).
 */
export function restoreSavePostEnter(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): RestoreSavePostEnterResult {
  setActiveChassisProfile(sim, resolveChassisProfile(save));
  const skillLoadout = applySkillLoadoutSave(sim, save);
  restoreComboHint(sim, save?.comboHintSeen);
  applyZoneFields(sim, save);
  initSector1Record(sim, save?.telemetryWall);
  return { skillLoadout };
}

/** Runs the full canonical two-stage save restore pipeline in order. */
export function restoreSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
  opts?: RestoreSaveOptions,
): RestoreSaveResult {
  const pre = restoreSavePreEnter(sim, save, opts);
  const post = restoreSavePostEnter(sim, pre.canonical);
  const restored = sim as Sim & {
    sector1Progress?: SectorProgressState;
    sector2Progress?: Sector2ProgressContract;
    sector3Progress?: Sector3ProgressContract;
  };
  return {
    sector1Progress: restored.sector1Progress ?? pre.sector1Progress,
    sector2Progress: restored.sector2Progress ?? pre.sector2Progress,
    sector3Progress: restored.sector3Progress ?? pre.sector3Progress,
    prologue: pre.prologue,
    skillLoadout: post.skillLoadout,
    finaleBossDefeated: pre.finaleBossDefeated,
  };
}

/** Restores persisted progression extensions (`sector1Progress`, `sector2Progress`, `sector3Progress`, `sectorProgressById`, `prologue`, `skillLoadout`, `finaleBossDefeated`) into a live `Sim`. */
export function applySave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): RestoreSaveResult {
  return restoreSave(sim, save, { repairLegacyPrologue: false });
}
