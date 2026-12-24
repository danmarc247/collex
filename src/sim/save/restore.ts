/** Puts the progress of a save back into a simulation. */
import type { Sector2ProgressContract } from '../content/contracts';
import { ensureDefaultSectorsRegistered } from '../content/registry';
import type { Sector3ProgressContract } from '../content/sector3Contracts';
import { type OutpostServicesState, parseOutpostServicesState } from '../economy/outpostServices';
import type { Sim } from '../sim';
import { applyPaidEnemies } from '../systems/campaignXp';
import { CHASSIS_PROFILES, setActiveChassisProfile } from '../systems/chassisProfiles';
import { createPrologueState, type PrologueState } from '../systems/prologueOnboarding';
import { createSectorProgressState, type SectorProgressState } from '../systems/sectorProgress';
import {
  applySkillLoadoutSave as applySkillLoadoutSlots,
  type SkillLoadoutSaveSlots,
} from '../systems/skills';
import { applyZoneFields } from '../systems/zoneSave';
import { Clock } from '../traits';
import { liveSector1Restorers, liveSector2Restorers, liveSector3Restorers } from './liveBridges';
import { parseRegisteredSectorOrDefault } from './schemas/sectors';
import { sectorProgressFromSave } from './sector1Progress';
import { canonicalSave, restoreSectorRecords } from './sectorRecords';
import type { ExtendedSaveData, ResolvedSaveData } from './types';

/** Restores persisted `sectorProgress` / `sector1Progress`, floor checkpoints, `outpost2GateState`, and lore into a live `Sim`. */
export function applySector1Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): SectorProgressState {
  if (!save) return createSectorProgressState();
  const restorer = liveSector1Restorers.get(sim.world);
  if (restorer) {
    return restorer(save);
  }
  return sectorProgressFromSave(save.sectorProgress ?? save.sector1Progress);
}

/** Restores persisted `prologue` onboarding state into a live `Sim` (defaults to completed for older saves). */
export function applyPrologueSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): PrologueState {
  const next: PrologueState = save?.prologue
    ? { ...save.prologue }
    : createPrologueState({ skipPrologue: true });
  (sim as Sim & { prologue?: PrologueState }).prologue = next;
  return next;
}

/** Restores persisted `sector2Progress` state into a live `Sim` (defaults to fresh Sector 2 progress for older saves). */
export function applySector2Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector2ProgressContract {
  const restorer = liveSector2Restorers.get(sim.world);
  if (restorer && save) {
    const restored = restorer(save);
    (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = restored;
    return restored;
  }
  const raw = save?.sector2Progress ?? save?.sectorProgressById?.sector2;
  const next = parseRegisteredSectorOrDefault<Sector2ProgressContract>('sector2', raw);
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
  return next;
}

/** Restores persisted `sector3Progress` state into a live `Sim` (defaults to fresh Sector 3 progress for older saves). */
export function applySector3Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector3ProgressContract {
  const restorer = liveSector3Restorers.get(sim.world);
  if (restorer && save) {
    const restored = restorer(save);
    (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = restored;
    return restored;
  }
  const raw = save?.sector3Progress ?? save?.sectorProgressById?.sector3;
  const next = parseRegisteredSectorOrDefault<Sector3ProgressContract>('sector3', raw);
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
  return next;
}

/** Restores persisted `finaleBossDefeated` state into a live `Sim` (defaults to false). */
export function applyFinaleProgressSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): boolean {
  const defeated = Boolean(save?.finaleBossDefeated);
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = defeated;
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

/** Restores persisted progression extensions (`sector1Progress`, `sector2Progress`, `sector3Progress`, `sectorProgressById`, `prologue`, `skillLoadout`, `finaleBossDefeated`) into a live `Sim`. */
export function applySave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): {
  readonly sector1Progress: SectorProgressState;
  readonly sector2Progress: Sector2ProgressContract;
  readonly sector3Progress: Sector3ProgressContract;
  readonly prologue: PrologueState;
  readonly skillLoadout: SkillLoadoutSaveSlots;
  readonly finaleBossDefeated: boolean;
} {
  ensureDefaultSectorsRegistered();
  if (save) save = canonicalSave(save);
  applyPaidEnemies(sim, save?.paidEnemies);
  if (save?.chassisProfile && Object.hasOwn(CHASSIS_PROFILES, save.chassisProfile)) {
    setActiveChassisProfile(sim, save.chassisProfile);
  }
  const sector1Progress = applySector1Save(sim, save);
  const sector2Progress = applySector2Save(sim, save);
  const sector3Progress = applySector3Save(sim, save);
  restoreSectorRecords(sim, save, {
    sector1: sector1Progress,
    sector2: sector2Progress,
    sector3: sector3Progress,
  });
  const simExt = sim as Sim & {
    outpostServices?: OutpostServicesState;
  };
  if (save?.outpostServices) {
    const clockSeed = sim.world.get(Clock)?.seed ?? save.seed;
    simExt.outpostServices = parseOutpostServicesState(save.outpostServices, clockSeed);
  }
  applyZoneFields(sim, save);
  return {
    sector1Progress,
    sector2Progress,
    sector3Progress,
    prologue: applyPrologueSave(sim, save),
    skillLoadout: applySkillLoadoutSave(sim, save),
    finaleBossDefeated: applyFinaleProgressSave(sim, save),
  };
}
