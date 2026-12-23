import { createWorld } from 'koota';
import type { SceneId } from './actions';
import type {
  Sector2EntityMetadataContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
  Sector3ProgressContract,
} from './content/contracts';
import { disposeSimPhases } from './phases';
import './content/registerBuiltInSectors';
import { ensureDefaultSectorsRegistered, getSectorOps, listSectorModules } from './content/registry';
import {
  createOutpostServicesState,
  type OutpostServicesState,
  parseOutpostServicesState,
  restock,
  restockContext,
  unlockOutpostsForSector,
} from './economy';
import { starterInventory } from './items';
import { buildLevel } from './level';
import { buildNav } from './nav';
import { createShiftIntro } from './npc/shiftIntro';
import { createRng, deriveSeed } from './rng';
import type { ExtendedSaveData } from './save';
import type { Sim, SimOptions } from './sim';
import { applyPaidEnemies } from './systems/campaignXp';
import {
  CHASSIS_PROFILE_IDS,
  type ChassisProfileId,
  DEFAULT_CHASSIS_PROFILE_ID,
  setActiveChassisProfile,
} from './systems/chassisProfiles';
import {
  enterLevel,
  hubSector,
  legacyOutpost,
  levelSeed,
  recordFinaleBossDefeated,
  refreshStats,
  restockLevel,
  resumePrologue,
} from './systems/flow';
import { ensureSector1State } from './systems/flowState';
import { initHubStorage } from './systems/hubStorage';
import { must, newPlayerScratch, type SimInternal } from './systems/internal';
import { createPrologueState, type PrologueState } from './systems/prologueOnboarding';
import { createProvingBay, resolveProvingBayCenter } from './systems/provingBay';
import { initRarityPacing } from './systems/rarityProgress';
import { xpForLevel } from './systems/rating';
import { type EquippedItemsMap, getSkillLoadout, syncGrantedSkills } from './systems/skills';
import { Clock, Health, Inventory, PaintGrid, Run, VendorStock } from './traits';

declare module './sim' {
  interface SimOptions {
    /** When false (new campaign run), starts in the Prologue onboarding sequence. Default true. */
    skipPrologue?: boolean;
  }
  interface Sim {
    prologue?: PrologueState;
    sector1Progress?: unknown;
    sector2Progress?: Sector2ProgressContract;
    sector3Progress?: Sector3ProgressContract;
    sectorProgressById?: Record<string, unknown>;
    outpostServices?: OutpostServicesState;
    sector2EntityMeta?: Record<number, Sector2EntityMetadataContract>;
  }
}

export type { SimInternal } from './systems/internal';

import { applyZoneFields } from './systems/zoneSave';

/**
 * Depth of the level a game starts in. Stacks start on floor 1 or deeper. The hub's depth is its
 * sector: the one asked for, else the one the (restored) run has reached. Others have none.
 */
function startDepth(scene: SceneId, depth: number | undefined, run: { outpost: number }): number {
  if (scene === 'stacks') return Math.max(1, depth ?? 1);
  if (scene === 'hub') return depth === undefined ? hubSector(run) : Math.abs(depth | 0);
  return 0;
}

function resolveInitialChassisProfile(save: ExtendedSaveData | undefined): ChassisProfileId {
  const candidate = save?.chassisProfile;
  if (candidate && CHASSIS_PROFILE_IDS.includes(candidate)) {
    return candidate;
  }
  return DEFAULT_CHASSIS_PROFILE_ID;
}

/**
 * Builds a simulation: world traits, the level of the start scene, the player at its start, enemies
 * (asleep) and breakable props. A save restores inventory and run counters. Default scene 'hub'.
 * Call destroySim when done: koota allows only 16 worlds at a time.
 */
export function createSim(opts: SimOptions): Sim {
  const seed = opts.seed | 0;
  const scene = opts.scene ?? 'hub';
  const world = createWorld();
  world.add(Clock({ seed, tick: 0 }), Run({ scene, depth: 0 }), Inventory, VendorStock, PaintGrid);
  const loot = createRng(deriveSeed(seed, 'loot'));
  const save = opts.save as ExtendedSaveData | undefined;
  const invState = save ? structuredClone(save.inventory) : starterInventory(loot);
  world.set(Inventory, invState);
  const started = must(world.get(Run));
  if (save) {
    Object.assign(started, save.run);
    // older saves counted every exit; they keep the outposts that count had opened
    started.outpost = save.run.outpost ?? legacyOutpost(save.run);
    started.xpNext = xpForLevel(started.level);
  }
  // After the save is applied: the hub's sector follows the restored progress.
  const depth = startDepth(scene, opts.depth, started);
  started.depth = depth;
  world.set(Run, started);
  const sectorsCleared = must(world.get(Run)).sectorsCleared;
  const level = buildLevel(scene, levelSeed(seed, scene, depth, sectorsCleared), depth);
  ensureDefaultSectorsRegistered();
  // A save past level 1 with an open prologue left the corridor through a bug fixed on 21 Dec 2026.
  const prologueLeftBehind =
    save?.prologue?.prologueCompleted === false && (started.level > 1 || started.sectorsCleared > 0);
  const initialPrologue: PrologueState = prologueLeftBehind
    ? createPrologueState({ skipPrologue: true, firstHubBriefingComplete: false })
    : save?.prologue
      ? { ...save.prologue }
      : createPrologueState({ skipPrologue: save ? true : (opts.skipPrologue ?? true) });
  const initialOutpostServices: OutpostServicesState = save?.outpostServices
    ? parseOutpostServicesState(save.outpostServices, seed)
    : createOutpostServicesState(seed, 1);
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  const initialAct2Hazards = s2Ops?.createAct2HazardState({
    zoneId: scene === 'foundry' ? 'sodium_lightbox' : 'hub_foundry',
    seed: level.seed,
    hub: save?.outpost2Hub ? s2Ops.parseOutpost2HubStateOrDefault(save.outpost2Hub) : undefined,
  }) as Sim['act2Hazards'];
  const sim: SimInternal = {
    world,
    level,
    nav: buildNav(level),
    nextPaintDecaySteps: opts.paintDecaySteps ?? 0,
    events: [],
    provingBay: scene === 'hub' ? createProvingBay({ seed, center: resolveProvingBayCenter(level) }) : null,
    shiftIntro: createShiftIntro({ skipIntro: save ? true : (opts.skipPrologue ?? true) }),
    prologue: initialPrologue,
    sectorProgressById: {},
    act2Hazards: initialAct2Hazards,
    outpostServices: initialOutpostServices,
    sector2EntityMeta: {},
    rng: {
      combat: createRng(deriveSeed(seed, 'combat')),
      loot,
      spawn: createRng(deriveSeed(seed, 'spawn')),
    },
    player: null,
    p: newPlayerScratch(),
    enemyExtra: new Map(),
    projExtra: new Map(),
    brokenProps: new Set(),
    guards: 0,
    levelKills: 0,
    lastKillTick: -1_000_000,
    noKillSteps: 0,
    killTicks: [],
    fragileNext: false,
    pendingHits: [],
    pendingExplosions: [],
    noPickup: new Set(),
    statsDirty: true,
    traveled: false,
  };
  applyPaidEnemies(sim, save?.paidEnemies);
  initHubStorage(sim, save);
  initRarityPacing(sim, save);
  const saveRecord = save as Record<string, unknown> | undefined;
  const savedById = save?.sectorProgressById;
  for (const mod of listSectorModules()) {
    const rawProgress =
      savedById?.[mod.id] ??
      (mod.legacySaveKey ? saveRecord?.[mod.legacySaveKey] : undefined) ??
      (mod.id === 'sector1' ? save?.sector1Progress : undefined);
    const progress = rawProgress !== undefined ? mod.parseProgress(rawProgress) : mod.createInitialProgress();
    mod.writeToSim?.(sim, progress);
    if (sim.sectorProgressById) {
      sim.sectorProgressById[mod.id] = progress;
    }
  }
  if (save) {
    if (save.finaleBossDefeated) recordFinaleBossDefeated(sim);
    const s1 = ensureSector1State(sim);
    s1.unlockedLoreIds = [...(save.unlockedLoreIds ?? [])];
    s1.seenBeatIds = [...(save.seenBeatIds ?? [])];
  }
  const s1GateState = (sim.sector1Progress as { outpost2GateState?: string } | undefined)?.outpost2GateState;
  const hasSavedOutpostServices = Boolean(save?.outpostServices);
  if (
    !hasSavedOutpostServices &&
    (scene === 'foundry' ||
      (scene === 'hub' && depth >= 1) ||
      started.outpost >= 1 ||
      s1GateState === 'authorized_open')
  ) {
    const unlockedSector = Math.min(5, Math.max(2, scene === 'hub' ? depth + 1 : 2, started.outpost + 1)) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    unlockOutpostsForSector(initialOutpostServices, unlockedSector);
  }
  enterLevel(sim, level, scene, depth, { skipOutpostUnlock: hasSavedOutpostServices });
  // Arriving at a hub hands out stims; whoever is still in the prologue has not arrived yet.
  if (!save || (save.prologue && !initialPrologue.prologueCompleted)) {
    must(world.get(Inventory)).stims = save?.inventory.stims ?? 0;
  }
  refreshStats(sim);
  syncGrantedSkills(getSkillLoadout(sim), must(world.get(Inventory)).equipped as unknown as EquippedItemsMap);
  setActiveChassisProfile(sim, resolveInitialChassisProfile(save));
  const pe = must(sim.player);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  // The hub arrival in enterLevel restocks; other start scenes stock the vendors here.
  if (scene !== 'hub') {
    restock(
      loot,
      must(world.get(VendorStock)),
      must(world.get(Inventory)),
      restockContext(must(world.get(Run)), restockLevel(sim)),
    );
  }
  if (scene === 'hub' && save?.prologue && !initialPrologue.prologueCompleted) resumePrologue(sim);
  applyZoneFields(sim, save);
  sim.traveled = false;
  return sim;
}

export function destroySim(sim: Sim): void {
  try {
    disposeSimPhases(sim.world);
  } finally {
    sim.world.destroy();
    sim.events.length = 0;
  }
}
