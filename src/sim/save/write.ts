/** Writes a character file: owned things, the counters of the run and the progress in every Sector. */

import type { TraitRecord } from 'koota';
import { ensureDefaultSectorsRegistered } from '../content/registry';
import type { OutpostServicesState } from '../economy';
import {
  comboHintSeen,
  getActiveChassisProfile,
  inventoryWithRecovery,
  type PrologueState,
  sector1RecordToSave,
  serializeSkillLoadout,
  xpForLevel,
  zoneFieldsToSave,
} from '../systems';
import type { ExtendedSaveData, SaveExtras } from '../systems/saveBridges/types';
import type { SaveData, Sim } from '../world/sim';
import { Clock, Inventory, Run } from '../world/traits';
import { writeSectorRecords } from './legacySectors';
import { MAX_LEVEL, SAVE_VERSION } from './schema';

/** Progress that a simulation carries until its Sector is played. */
type SimWithProgress = Sim & {
  prologue?: PrologueState;
  finaleBossDefeated?: boolean;
  outpostServices?: OutpostServicesState;
};

/** The counters of the run, with level and XP kept inside what `SaveSchema` accepts. */
function runToSave(run: TraitRecord<typeof Run>): SaveData['run'] {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(run.level)));
  const xp =
    level >= MAX_LEVEL ? 0 : run.xp < xpForLevel(level) ? Math.max(0, run.xp) : xpForLevel(level) - 1;
  return {
    kills: run.kills,
    deaths: run.deaths,
    sectorsCleared: run.sectorsCleared,
    outpost: run.outpost,
    compliance: run.compliance,
    friction: run.friction,
    fellFor: run.fellFor,
    level,
    xp,
  };
}

/** Fields the caller hands over replace those of the simulation. */
function applyExtras(base: ExtendedSaveData, extras: SaveExtras): void {
  if (extras.stash !== undefined) base.stash = structuredClone(extras.stash);
  if (extras.loadouts !== undefined) base.loadouts = structuredClone(extras.loadouts);
  if (extras.weaponRack !== undefined) base.weaponRack = structuredClone(extras.weaponRack);
  if (extras.hubBounties !== undefined) base.hubBounties = structuredClone(extras.hubBounties);
  if (extras.telemetryWall !== undefined) base.telemetryWall = structuredClone(extras.telemetryWall);
  if (extras.rarityPacing !== undefined) base.rarityPacing = structuredClone(extras.rarityPacing);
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
  const loaded = sim as SimWithProgress;
  const base: ExtendedSaveData = {
    v: SAVE_VERSION,
    seed: clock.seed,
    inventory: structuredClone(inventoryWithRecovery(sim, inv)),
    run: runToSave(run),
    chassisProfile: getActiveChassisProfile(sim),
    skillLoadout: serializeSkillLoadout(sim),
  };
  if (comboHintSeen(sim)) base.comboHintSeen = true;
  Object.assign(base, zoneFieldsToSave(sim));
  if (sim.stash) base.stash = structuredClone(sim.stash);
  if (sim.loadouts) base.loadouts = structuredClone(sim.loadouts);
  if (sim.weaponRack) base.weaponRack = structuredClone(sim.weaponRack);
  if (sim.hubBounties) base.hubBounties = structuredClone(sim.hubBounties);
  const telemetryWall = sector1RecordToSave(sim);
  if (telemetryWall) base.telemetryWall = telemetryWall;
  if (sim.provingTrials?.length) base.provingTrials = [...sim.provingTrials];
  if (sim.rarityPacing) base.rarityPacing = structuredClone(sim.rarityPacing);
  const finaleDefeated = extras?.finaleBossDefeated ?? (loaded.finaleBossDefeated || undefined);
  if (finaleDefeated !== undefined) base.finaleBossDefeated = finaleDefeated;
  const prologue = extras?.prologue ?? loaded.prologue;
  if (prologue !== undefined) base.prologue = { ...prologue };
  const services = extras?.outpostServices ?? loaded.outpostServices;
  if (services !== undefined) base.outpostServices = structuredClone(services);

  writeSectorRecords(base, sim, extras);
  if (extras) applyExtras(base, extras);
  return base;
}
