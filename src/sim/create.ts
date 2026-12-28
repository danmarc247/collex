import { createWorld } from 'koota';
import type {
  Sector2EntityMetadataContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
} from './content/contracts';
import type { Sector3ProgressContract } from './content/sector3Contracts';
import type { SceneId } from './world/actions';
import { disposeSimPhases } from './world/phases';
import './sectors/registerBuiltInSectors';
import {
  ensureDefaultSectorsRegistered,
  getSectorModule,
  getSectorOps,
  getZoneModule,
} from './content/registry';
import { createRng, deriveSeed } from './core';
import { type OutpostServicesState, restock, restockContext } from './economy';
import { starterInventory } from './items';
import { buildLevel, PROLOGUE_ZONE_ID } from './level';
import { type ExtendedSaveData, restoreSavePostEnter, restoreSavePreEnter } from './save';
import {
  createProvingBay,
  deployPrologueZone0,
  deployRegisteredZone,
  enterFinale,
  enterLevel,
  FINALE_ARENA,
  hubSector,
  legacyOutpost,
  levelSeed,
  must,
  newPlayerScratch,
  type PrologueState,
  refreshStats,
  resolveProvingBayCenter,
  restockLevel,
  resumePrologue,
  type SimInternal,
  xpForLevel,
} from './systems';
import { buildNav } from './world/nav';
import { createShiftIntro } from './world/shiftIntro';
import type { Sim, SimOptions } from './world/sim';
import { Clock, Health, Inventory, PaintGrid, Run, VendorStock } from './world/traits';

declare module './world/sim' {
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

export type { SimInternal } from './systems';

/**
 * Depth of the level a game starts in. The Stacks have one floor, number 1. The hub's depth is its
 * sector: the one asked for, else the one the (restored) run has reached. Others have none.
 */
function startDepth(scene: SceneId, depth: number | undefined, run: { outpost: number }): number {
  if (scene === 'stacks') return 1;
  if (scene === 'hub') return depth === undefined ? hubSector(run) : Math.abs(depth | 0);
  return 0;
}

function isDirectZoneDeploy(zoneId: string | undefined): zoneId is string {
  if (!zoneId) return false;
  if (zoneId === PROLOGUE_ZONE_ID || zoneId === FINALE_ARENA.zoneId) return true;
  const zone = getZoneModule(zoneId);
  return Boolean(zone && !zone.isPrologue && !zone.isBossArena);
}

function deployInitialZone(sim: SimInternal, zoneId: string, depth: number | undefined, seed: number): void {
  if (zoneId === PROLOGUE_ZONE_ID) {
    deployPrologueZone0(sim, seed);
    return;
  }
  if (zoneId === FINALE_ARENA.zoneId) {
    enterFinale(sim, { freeRoam: false, chapterTold: false, sovereignRisen: false });
    return;
  }
  const floorIndex = depth !== undefined && Number.isFinite(depth) && depth >= 1 ? Math.floor(depth) : 1;
  const zone = getZoneModule(zoneId);
  if (zone && (zone.sectorId === 'sector4' || zone.sectorId === 'sector5')) {
    getSectorModule(zone.sectorId)?.travel?.checkpoint(sim, { zoneId, floor: floorIndex });
  }
  deployRegisteredZone(sim, zoneId, { ignoreZoneLocks: true, floorIndex });
}

/**
 * Builds a simulation: world traits, the level of the start scene, the player at its start, enemies
 * (asleep) and breakable props. A save restores inventory and run counters. Default scene 'hub'.
 * Call destroySim when done: koota allows only 16 worlds at a time.
 */
export function createSim(opts: SimOptions): Sim {
  ensureDefaultSectorsRegistered();
  const seed = opts.seed | 0;
  const deployZoneId = isDirectZoneDeploy(opts.zoneId) ? opts.zoneId : undefined;
  const scene = deployZoneId ? 'hub' : (opts.scene ?? 'hub');
  const world = createWorld();
  world.add(Clock({ seed, tick: 0 }), Run({ scene, depth: 0 }), Inventory, VendorStock, PaintGrid);
  const loot = createRng(deriveSeed(seed, 'loot'));
  const rawSave = opts.save as ExtendedSaveData | undefined;
  const invState = rawSave ? structuredClone(rawSave.inventory) : starterInventory(loot);
  world.set(Inventory, invState);
  const started = must(world.get(Run));
  if (rawSave) {
    const { bestDepth: _dropped, ...counters } = rawSave.run;
    Object.assign(started, counters);
    // older saves counted every exit; they keep the outposts that count had opened
    started.outpost = rawSave.run.outpost ?? legacyOutpost(rawSave.run);
    started.xpNext = xpForLevel(started.level);
  }
  // After the save is applied: the hub's sector follows the restored progress.
  const depth = startDepth(scene, deployZoneId ? 0 : opts.depth, started);
  started.depth = depth;
  world.set(Run, started);
  const sectorsCleared = must(world.get(Run)).sectorsCleared;
  const level = buildLevel(scene, levelSeed(seed, scene, depth, sectorsCleared), depth);
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  const initialAct2Hazards = s2Ops?.createAct2HazardState({
    zoneId: scene === 'foundry' ? 'sodium_lightbox' : 'hub_foundry',
    seed: level.seed,
  }) as Sim['act2Hazards'];
  const sim: SimInternal = {
    world,
    level,
    nav: buildNav(level),
    nextPaintDecaySteps: opts.paintDecaySteps ?? 0,
    events: [],
    provingBay: scene === 'hub' ? createProvingBay({ seed, center: resolveProvingBayCenter(level) }) : null,
    shiftIntro: createShiftIntro({ skipIntro: rawSave ? true : (opts.skipPrologue ?? true) }),
    sectorProgressById: {},
    act2Hazards: initialAct2Hazards,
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
  const pre = restoreSavePreEnter(sim, rawSave, {
    repairLegacyPrologue: true,
    skipPrologue: opts.skipPrologue,
  });
  enterLevel(sim, level, scene, depth, { skipOutpostUnlock: pre.hasSavedOutpostServices });
  // Arriving at a hub hands out stims; whoever is still in the prologue has not arrived yet.
  if (!pre.canonical || (pre.canonical.prologue && !pre.prologue.prologueCompleted)) {
    must(world.get(Inventory)).stims = pre.canonical?.inventory.stims ?? 0;
  }
  refreshStats(sim);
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
  if (scene === 'hub' && pre.canonical?.prologue && !pre.prologue.prologueCompleted) resumePrologue(sim);
  restoreSavePostEnter(sim, pre.canonical);
  if (deployZoneId) {
    deployInitialZone(sim, deployZoneId, opts.depth, seed);
    sim.events.length = 0;
  }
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
