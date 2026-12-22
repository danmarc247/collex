/** Writes a character file: owned things, the counters of the run and the progress in every Sector. */

import type { TraitRecord } from 'koota';
import type {
  Outpost2HubStateContract,
  Sector2ProgressContract,
  Sector3ProgressContract,
} from '../content/contracts';
import { ensureDefaultSectorsRegistered, listSectorModules } from '../content/registry';
import type { OutpostServicesState } from '../economy/outpostServices';
import type { SaveData, Sim } from '../sim';
import { getActiveChassisProfile } from '../systems/chassisProfiles';
import type { PrologueState } from '../systems/prologueOnboarding';
import { xpForLevel } from '../systems/rating';
import { inventoryWithRecovery } from '../systems/recovery';
import type { SectorProgressState } from '../systems/sectorProgress';
import { serializeSkillLoadout } from '../systems/skills';
import { zoneFieldsToSave } from '../systems/zoneSave';
import { Clock, Inventory, Run } from '../traits';
import {
  type LiveSector1SaveSnapshot,
  liveSector1Readers,
  liveSector2Readers,
  liveSector3Readers,
} from './liveBridges';
import { cloneRecords, isPlainRecord, type SectorRecords } from './records';
import { MAX_LEVEL, SAVE_VERSION } from './schema';
import { sectorProgressToSave } from './sector1Progress';
import type { ExtendedSaveData, SaveExtras, SectorProgressSave } from './types';

/** Progress that a simulation carries until its Sector is played. */
type SimWithProgress = Sim & {
  prologue?: PrologueState;
  sector1Progress?: SectorProgressState;
  sector2Progress?: Sector2ProgressContract;
  sector3Progress?: Sector3ProgressContract;
  finaleBossDefeated?: boolean;
  outpostServices?: OutpostServicesState;
};

const dedupeIds = (ids: readonly string[]): string[] => [...new Set(ids)];

/** The counters of the run, with level and XP kept inside what `SaveSchema` accepts. */
function runToSave(run: TraitRecord<typeof Run>): SaveData['run'] {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(run.level)));
  const xp =
    level >= MAX_LEVEL ? 0 : run.xp < xpForLevel(level) ? Math.max(0, run.xp) : xpForLevel(level) - 1;
  return {
    kills: run.kills,
    deaths: run.deaths,
    sectorsCleared: run.sectorsCleared,
    bestDepth: run.bestDepth,
    outpost: run.outpost,
    compliance: run.compliance,
    friction: run.friction,
    fellFor: run.fellFor,
    level,
    xp,
  };
}

/** What a Sector keeps besides its progress, for example the services of Outpost II. */
function transientStates(sim: Sim, given: SectorRecords | undefined): SectorRecords {
  const out = cloneRecords(given);
  for (const mod of listSectorModules()) {
    if (out[mod.id] !== undefined) continue;
    const transient = mod.serializeTransientState?.(sim);
    if (isPlainRecord(transient)) out[mod.id] = structuredClone(transient);
  }
  return out;
}

/** Progress per Sector id. Sectors I to III have fields of their own. */
function progressById(sim: Sim, given: SectorRecords | undefined): SectorRecords {
  const out = cloneRecords(given);
  for (const mod of listSectorModules()) {
    if (out[mod.id] !== undefined) continue;
    if (mod.id === 'sector1' || mod.id === 'sector2' || mod.id === 'sector3') continue;
    const state = mod.readFromSim?.(sim);
    if (isPlainRecord(state)) out[mod.id] = structuredClone(state);
  }
  return out;
}

/** Fields the caller hands over replace those of the simulation. */
function applyExtras(
  base: ExtendedSaveData,
  extras: SaveExtras,
  live: LiveSector1SaveSnapshot | undefined,
  sector1: SectorProgressSave | undefined,
): void {
  if (extras.stash !== undefined) base.stash = structuredClone(extras.stash);
  if (extras.loadouts !== undefined) base.loadouts = structuredClone(extras.loadouts);
  if (extras.weaponRack !== undefined) base.weaponRack = structuredClone(extras.weaponRack);
  if (extras.hubBounties !== undefined) base.hubBounties = structuredClone(extras.hubBounties);
  if (extras.telemetryWall !== undefined) base.telemetryWall = structuredClone(extras.telemetryWall);
  if (extras.rarityPacing !== undefined) base.rarityPacing = structuredClone(extras.rarityPacing);
  if (extras.sectorProgress !== undefined) base.sectorProgress = structuredClone(extras.sectorProgress);
  if (extras.sector1Progress !== undefined) base.sector1Progress = structuredClone(extras.sector1Progress);
  if (extras.sectorProgress === undefined && extras.sector1Progress === undefined && sector1) {
    base.sectorProgress = structuredClone(sector1);
    base.sector1Progress = structuredClone(sector1);
  }
  if (extras.seenBeatIds !== undefined) base.seenBeatIds = dedupeIds(extras.seenBeatIds);
  else if (live && live.seenBeatIds.length > 0) base.seenBeatIds = dedupeIds(live.seenBeatIds);
  if (extras.unlockedLoreIds !== undefined) base.unlockedLoreIds = dedupeIds(extras.unlockedLoreIds);
  else if (live && live.unlockedLoreIds.length > 0) base.unlockedLoreIds = dedupeIds(live.unlockedLoreIds);
  if (extras.chassisProfile !== undefined) base.chassisProfile = extras.chassisProfile;
  if (extras.skillLoadout !== undefined) {
    base.skillLoadout = [
      extras.skillLoadout[0],
      extras.skillLoadout[1],
      extras.skillLoadout[2],
      extras.skillLoadout[3],
    ];
  }
}

/** Owned things and run counters, as plain JSON. */
export function toSave(sim: Sim): SaveData;
export function toSave(sim: Sim, extras: SaveExtras): ExtendedSaveData;
export function toSave(sim: Sim, extras?: SaveExtras): ExtendedSaveData {
  const clock = sim.world.get(Clock);
  const inv = sim.world.get(Inventory);
  const run = sim.world.get(Run);
  if (!clock || !inv || !run) throw new Error('simulation has no world traits');
  ensureDefaultSectorsRegistered();
  const live1 = liveSector1Readers.get(sim.world)?.();
  const live2 = liveSector2Readers.get(sim.world)?.();
  const live3 = liveSector3Readers.get(sim.world)?.();
  const loaded = sim as SimWithProgress;
  const base: ExtendedSaveData = {
    v: SAVE_VERSION,
    seed: clock.seed,
    inventory: structuredClone(inventoryWithRecovery(sim, inv)),
    run: runToSave(run),
    chassisProfile: getActiveChassisProfile(sim),
    skillLoadout: serializeSkillLoadout(sim),
  };
  Object.assign(base, zoneFieldsToSave(sim));
  if (sim.stash) base.stash = structuredClone(sim.stash);
  if (sim.loadouts) base.loadouts = structuredClone(sim.loadouts);
  if (sim.hubBounties) base.hubBounties = structuredClone(sim.hubBounties);
  if (sim.rarityPacing) base.rarityPacing = structuredClone(sim.rarityPacing);
  const finaleDefeated = extras?.finaleBossDefeated ?? (loaded.finaleBossDefeated || undefined);
  if (finaleDefeated !== undefined) base.finaleBossDefeated = finaleDefeated;
  const prologue = extras?.prologue ?? loaded.prologue;
  if (prologue !== undefined) base.prologue = { ...prologue };
  // A Sector that is not played keeps the progress that the save brought.
  const sector2 = extras?.sector2Progress ?? (live2?.dirty ? live2.sector2Progress : loaded.sector2Progress);
  if (sector2 !== undefined) base.sector2Progress = structuredClone(sector2);
  const sector3 = extras?.sector3Progress ?? (live3?.dirty ? live3.sector3Progress : loaded.sector3Progress);
  if (sector3 !== undefined) base.sector3Progress = structuredClone(sector3);
  const services = extras?.outpostServices ?? loaded.outpostServices;
  if (services !== undefined) base.outpostServices = structuredClone(services);

  const transient = transientStates(sim, extras?.sectorTransientStateById);
  if (Object.keys(transient).length > 0) base.sectorTransientStateById = transient;
  const outpost2Hub =
    extras?.outpost2Hub ?? (transient.sector2?.outpost2Hub as Outpost2HubStateContract | undefined);
  if (outpost2Hub !== undefined) base.outpost2Hub = structuredClone(outpost2Hub);
  const byId = progressById(sim, extras?.sectorProgressById);
  if (Object.keys(byId).length > 0) base.sectorProgressById = byId;

  const sector1 = live1?.dirty
    ? live1.sectorProgress
    : loaded.sector1Progress && sectorProgressToSave(loaded.sector1Progress);
  if (extras) {
    applyExtras(base, extras, live1, sector1);
    return base;
  }
  if (sector1) {
    base.sectorProgress = structuredClone(sector1);
    base.sector1Progress = structuredClone(sector1);
  }
  if (live1 && live1.unlockedLoreIds.length > 0) base.unlockedLoreIds = dedupeIds(live1.unlockedLoreIds);
  if (live1 && live1.seenBeatIds.length > 0) base.seenBeatIds = dedupeIds(live1.seenBeatIds);
  return base;
}
