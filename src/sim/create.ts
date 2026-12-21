import { createWorld } from 'koota';
import type { SceneId } from './actions';
import type {
  Sector2EntityMetadataContract,
  Sector2ProgressContract,
  Sector3ProgressContract,
} from './content/contracts';
import './content/registerBuiltInSectors';
import { ensureDefaultSectorsRegistered, listSectorModules } from './content/registry';
import {
  createOutpostServicesState,
  type OutpostServicesState,
  parseOutpostServicesState,
  restock,
  unlockOutpostsForSector,
} from './economy';
import { starterInventory } from './items';
import type { InventoryState, WeaponClass } from './items/types';
import { buildLevel } from './level';
import { buildNav } from './nav';
import { createFieldEncountersSim } from './npc/fieldEncounters';
import { createShiftIntro } from './npc/shiftIntro';
import { createRng, deriveSeed } from './rng';
import type { ExtendedSaveData } from './save';
import type { Sim, SimOptions } from './sim';
import {
  type Act2FoundryHazardState,
  createAct2FoundryHazardState,
  parseOutpost2HubStateOrDefault,
} from './systems/act2FoundryHazards';
import {
  CHASSIS_PROFILE_IDS,
  type ChassisProfileId,
  DEFAULT_CHASSIS_PROFILE_ID,
  setActiveChassisProfile,
} from './systems/chassisProfiles';
import { enterLevel, hubSector, levelSeed, refreshStats, restockLevel } from './systems/flow';
import { must, newPlayerScratch, type SimInternal } from './systems/internal';
import { createPrologueState, type PrologueState } from './systems/prologueOnboarding';
import { createProvingBay, resolveProvingBayCenter } from './systems/provingBay';
import { xpForLevel } from './systems/rating';
import { type EquippedItemsMap, getSkillLoadout, type SkillId, syncGrantedSkills } from './systems/skills';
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
    act2Hazards?: Act2FoundryHazardState;
    outpostServices?: OutpostServicesState;
    sector2EntityMeta?: Record<number, Sector2EntityMetadataContract>;
  }
}

export type { SimInternal } from './systems/internal';

/**
 * Depth of the level a game starts in. Stacks start on floor 1 or deeper. The hub's depth is its
 * sector: the one asked for, else the one the (restored) run has reached. Others have none.
 */
function startDepth(
  scene: SceneId,
  depth: number | undefined,
  run: { sectorsCleared: number; bestDepth: number },
): number {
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

const STARTER_SKILL_BY_CLASS: Record<WeaponClass, SkillId> = {
  halberd: 'rebar_sweep',
  baton: 'arc_discharge',
  shotgun: 'pneumatic_breach',
  rifle: 'rail_overwatch',
  proptool: 'sodium_flare',
};

const STARTER_BOOTS_SKILL: SkillId = 'hydraulic_surge';

function ensureStarterWeaponSkills(inv: InventoryState): void {
  const candidates = [inv.equipped.weapon, ...inv.items];
  for (const item of candidates) {
    if (item?.kind !== 'weapon') continue;
    if (!item.grantedSkills || item.grantedSkills.length === 0) {
      item.grantedSkills = [STARTER_SKILL_BY_CLASS[item.weaponClass ?? 'baton']];
    }
  }
}

function ensureStarterBootsSkill(inv: InventoryState): void {
  if (!inv.equipped.boots) {
    inv.equipped.boots = {
      id: inv.nextId++,
      kind: 'boots',
      base: 'rubber_treads',
      name: 'Standard-Issue Hydraulic Treads',
      tier: 1,
      level: 1,
      weaponClass: null,
      stats: {},
      affixes: [],
      effects: [],
      sockets: null,
      calibration: 0,
      flavor: 'Worn actuator boots stamped for Sector 1 floor-clearing.',
      value: 8,
      grantedSkills: [STARTER_BOOTS_SKILL],
    };
    return;
  }
  if (!inv.equipped.boots.grantedSkills || inv.equipped.boots.grantedSkills.length === 0) {
    inv.equipped.boots.grantedSkills = [STARTER_BOOTS_SKILL];
  }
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
  if (!save) {
    ensureStarterWeaponSkills(invState);
    ensureStarterBootsSkill(invState);
  }
  world.set(Inventory, invState);
  const started = must(world.get(Run));
  if (save) {
    Object.assign(started, save.run);
    started.xpNext = xpForLevel(started.level);
  }
  // After the save is applied: the hub's sector follows the restored progress.
  const depth = startDepth(scene, opts.depth, started);
  started.depth = depth;
  world.set(Run, started);
  const sectorsCleared = must(world.get(Run)).sectorsCleared;
  const level = buildLevel(scene, levelSeed(seed, scene, depth, sectorsCleared), depth);
  ensureDefaultSectorsRegistered();
  const initialPrologue: PrologueState = save?.prologue
    ? { ...save.prologue }
    : createPrologueState({ skipPrologue: save ? true : (opts.skipPrologue ?? true) });
  const initialOutpostServices: OutpostServicesState = save?.outpostServices
    ? parseOutpostServicesState(save.outpostServices, seed)
    : createOutpostServicesState(seed, 1);
  const initialAct2Hazards: Act2FoundryHazardState = createAct2FoundryHazardState({
    zoneId: scene === 'foundry' ? 'sodium_lightbox' : 'hub_foundry',
    seed: level.seed,
    hub: save?.outpost2Hub ? parseOutpost2HubStateOrDefault(save.outpost2Hub) : undefined,
  });
  const sim: SimInternal = {
    world,
    level,
    nav: buildNav(level),
    events: [],
    provingBay: scene === 'hub' ? createProvingBay({ seed, center: resolveProvingBayCenter(level) }) : null,
    fieldEncounters: scene === 'tenement' ? createFieldEncountersSim(level.seed) : null,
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
  const s1GateState = (sim.sector1Progress as { outpost2GateState?: string } | undefined)?.outpost2GateState;
  const hasSavedOutpostServices = Boolean(save?.outpostServices);
  if (
    !hasSavedOutpostServices &&
    (scene === 'foundry' ||
      (scene === 'hub' && depth >= 1) ||
      started.sectorsCleared >= 1 ||
      s1GateState === 'authorized_open')
  ) {
    const unlockedSector = Math.min(
      5,
      Math.max(2, scene === 'hub' ? depth + 1 : 2, started.sectorsCleared + 1),
    ) as 1 | 2 | 3 | 4 | 5;
    unlockOutpostsForSector(initialOutpostServices, unlockedSector);
  }
  enterLevel(sim, level, scene, depth, { skipOutpostUnlock: hasSavedOutpostServices });
  refreshStats(sim);
  syncGrantedSkills(getSkillLoadout(sim), must(world.get(Inventory)).equipped as unknown as EquippedItemsMap);
  setActiveChassisProfile(sim, resolveInitialChassisProfile(save));
  const pe = must(sim.player);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  // The hub arrival in enterLevel restocks; other start scenes stock the vendors here.
  if (scene !== 'hub') {
    const r = must(world.get(Run));
    restock(loot, must(world.get(VendorStock)), must(world.get(Inventory)), {
      level: restockLevel(sim),
      deaths: r.deaths,
    });
  }
  sim.traveled = false;
  return sim;
}

export function destroySim(sim: Sim): void {
  sim.world.destroy();
  sim.events.length = 0;
}
