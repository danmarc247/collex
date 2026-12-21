import type { Entity } from 'koota';
import type { Actions, Command, SceneId } from '../actions';
import type {
  AuthorizeOutpost3ResultContract,
  AuthorizeOutpost4ResultContract,
  CampaignHubId,
  Sector2HubTravelCheckResultContract,
  Sector2OverviewContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
  Sector2ZoneBossIdContract,
  Sector2ZoneIdContract,
  Sector3HubTravelCheckResultContract,
  Sector3OverviewContract,
  Sector3ProgressContract,
  Sector3ProgressionOps,
  Sector3ZoneBossIdContract,
  Sector3ZoneIdContract,
  ZoneModule,
} from '../content/contracts';
import {
  ensureDefaultSectorsRegistered,
  getHubModule,
  getSectorOps,
  getZoneModule,
  listHubModules,
  registerSectorStepHandler,
} from '../content/registry';
import { linear, rounded } from '../curves';
import {
  awardOutpostStanding,
  executeOutpostRecipe,
  isOutpostUnlocked,
  OUTPOST_TRADE_STANDING_GAIN,
  restock,
  triggerOutpostRestock,
  unlockOutpostsForSector,
} from '../economy';
import { TILESET_ECOLOGIES } from '../enemies/ecology';
import { speciesById } from '../enemies/tilesets';
import { conditionalStats, itemEffects, removeItem, sheet } from '../items';
import { ITEM_SLOTS, type Item, type ItemSlot, MAX_STIMS, STAT_KEYS, type Stats } from '../items/types';
import { buildLevel } from '../level';
import type { Level } from '../level/schema';
import { buildNav, invalidateFlow } from '../nav';
import { createFieldEncountersSim } from '../npc/fieldEncounters';
import { advanceShiftIntro } from '../npc/shiftIntro';
import { deriveSeed } from '../rng';
import {
  type ExtendedSaveData,
  registerSector1SaveBridge,
  registerSector2SaveBridge,
  registerSector3SaveBridge,
  sectorProgressFromSave,
  sectorProgressToSave,
} from '../save';
import type { Sim } from '../sim';
import {
  Body,
  Clock,
  Enemy,
  Facing,
  Health,
  IsPlayer,
  PaintGrid,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
  VendorStock,
} from '../traits';
import { ENEMY, PLAYER, RATING, RIFLE_STILL, STIM, TRAVEL, XP } from '../tuning';
import {
  calibrateOutpost2HeatShield,
  OUTPOST2_RESTOCK_TIERS,
  purchaseOutpost2Consumable,
  repairAtOutpost2Station,
  resetAct2HazardExposure,
  transitionAct2Zone,
  upgradeOutpost2RestockTier,
} from './act2FoundryHazards';
import { spawnEnemy } from './combat';
import { addStats, emit, inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import {
  advancePrologue,
  createPrologueState,
  getPrologueHudPrompt,
  isZone1UnlockedByPrologue,
  type PrologueEvent,
  type PrologueHudPrompt,
  type PrologueState,
} from './prologueOnboarding';
import { spawnProps } from './props';
import { createProvingBay, resolveProvingBayCenter, setProvingMode } from './provingBay';
import { addFriction, maxHpFor, xpForLevel } from './rating';
import {
  BOSS_SUMMON_TELEGRAPH_STEPS,
  type HostileTrackingInput,
  type WalkableTileCandidate,
  walkableTilesFromNavGrid,
} from './sectorClearance';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
  descendToNextFloor,
  type FloorDifficultyProfile,
  getSectorFloorDescentHudSnapshot,
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  resolveZoneFloorCount,
  type SectorFloorDescentEvent,
  type SectorFloorDescentHudSnapshot,
  type SectorFloorDescentState,
  stepSectorFloorDescent,
} from './sectorFloorDescent';
import {
  type AuthorizeOutpost2Result,
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  canTravelToHub,
  createSectorProgressState,
  getFloorCheckpoint,
  getSector1Overview,
  type HubTravelCheckResult,
  isZoneUnlocked,
  markZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  resetFloorCheckpointOnDeath,
  type Sector1Overview,
  type Sector1ZoneId,
  type SectorProgressState,
  saveFloorCheckpoint,
  signOutpostTelemetrySeal,
  syncZoneFromSectorClearance,
} from './sectorProgress';
import { cancelActiveSkill, type EquippedItemsMap, getSkillLoadout, syncGrantedSkills } from './skills';
import {
  getPassiveSkillsState,
  type PassiveGrantItemLike,
  recomputePassiveUnlocks,
  resetPassiveTransientState,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from './survivalPassives';

const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];

function resolveHubDepth(hubId: string, fallback = 0): number {
  ensureDefaultSectorsRegistered();
  const hub = getHubModule(hubId);
  return hub ? Math.max(0, hub.hubIndex - 1) : fallback;
}

function resolveHubIdForDepth(depth: number, fallback: string): string {
  ensureDefaultSectorsRegistered();
  const match = listHubModules().find((h) => h.hubIndex === depth + 1);
  return match?.id ?? fallback;
}

function requireSector2Ops(): Sector2ProgressionOps {
  const ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!ops) {
    throw new Error('Sector 2 progression ops are not registered.');
  }
  return ops;
}

function requireSector3Ops(): Sector3ProgressionOps {
  const ops = getSectorOps<Sector3ProgressionOps>('sector3');
  if (!ops) {
    throw new Error('Sector 3 progression ops are not registered.');
  }
  return ops;
}

function requirePrologueZone(): ZoneModule {
  ensureDefaultSectorsRegistered();
  const zone = getZoneModule('zone0_prologue');
  if (!zone) {
    throw new Error("Prologue zone module 'zone0_prologue' is not registered.");
  }
  return zone;
}

interface LiveSector1State {
  progress: SectorProgressState;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector1ZoneId | null;
  bossEntity: Entity | null;
  transitioningSector1: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  dirty: boolean;
  unlockedLoreIds: string[];
  seenBeatIds: string[];
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector1ZoneOptions {
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
}

export interface DeploySector1ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: SectorProgressState;
}

export interface DescendSector1FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector1ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: SectorProgressState;
}

export interface Sector1HudSnapshot {
  readonly progress: Sector1Overview;
  readonly activeZoneId: Sector1ZoneId | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly unlockedLoreIds: readonly string[];
  readonly bossActive: boolean;
}

interface LiveSector2State {
  progress: Sector2ProgressContract;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector2ZoneIdContract | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossEntity: Entity | null;
  transitioningSector2: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  pendingZoneLevel: number | null;
  pendingZoneId: Sector2ZoneIdContract | null;
  dirty: boolean;
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector2ZoneOptions {
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector2ZoneBossIdContract;
  readonly bossName: string;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector2ProgressContract;
}

export interface DescendSector2FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector2ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract | null;
  readonly savedFloor: number | null;
  readonly progress: Sector2ProgressContract;
}

export interface Sector2HudSnapshot {
  readonly progress: Sector2OverviewContract;
  readonly activeZoneId: Sector2ZoneIdContract | null;
  readonly zoneLevel: number | null;
  readonly bossLevel: number | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly bossActive: boolean;
}

interface LiveSector3State {
  progress: Sector3ProgressContract;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector3ZoneIdContract | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossEntity: Entity | null;
  transitioningSector3: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  pendingZoneLevel: number | null;
  dirty: boolean;
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector3ZoneOptions {
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector3ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector3ZoneBossIdContract;
  readonly bossName: string;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector3ProgressContract;
}

export interface DescendSector3FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector3ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract | null;
  readonly savedFloor: number | null;
  readonly progress: Sector3ProgressContract;
}

export interface Sector3HudSnapshot {
  readonly progress: Sector3OverviewContract;
  readonly activeZoneId: Sector3ZoneIdContract | null;
  readonly zoneLevel: number | null;
  readonly bossLevel: number | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly bossActive: boolean;
}

export interface PrologueHudState {
  readonly state: PrologueState;
  readonly prompt: PrologueHudPrompt;
  readonly zone1Unlocked: boolean;
}

const liveSector1States = new WeakMap<object, LiveSector1State>();
const liveSector2States = new WeakMap<object, LiveSector2State>();
const liveSector3States = new WeakMap<object, LiveSector3State>();
const cachedLevelWalkableTiles = new WeakMap<object, WalkableTileCandidate[]>();

function getCachedWalkableTiles(sim: SimInternal): WalkableTileCandidate[] {
  let cached = cachedLevelWalkableTiles.get(sim.level);
  if (!cached) {
    cached = walkableTilesFromNavGrid(sim.nav);
    cachedLevelWalkableTiles.set(sim.level, cached);
  }
  return cached;
}

function recordLoreId(state: LiveSector1State, loreId: string): void {
  if (loreId && !state.unlockedLoreIds.includes(loreId)) {
    state.unlockedLoreIds.push(loreId);
    state.dirty = true;
  }
}

function setSector1Progress(sim: Sim, state: LiveSector1State, next: SectorProgressState): void {
  state.progress = next;
  (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress = next;
}

function ensureSector1State(sim: Sim): LiveSector1State {
  let state = liveSector1States.get(sim.world);
  if (!state) {
    const initialProgress =
      (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress ?? createSectorProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      bossEntity: null,
      transitioningSector1: false,
      pendingDifficultyProfile: null,
      dirty: false,
      unlockedLoreIds: [],
      seenBeatIds: [],
      lastDescentEvents: [],
    };
    liveSector1States.set(sim.world, state);
    (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress = initialProgress;
    const captured = state;
    registerSector1SaveBridge(
      sim.world,
      () => ({
        sectorProgress: sectorProgressToSave(captured.progress),
        unlockedLoreIds: [...captured.unlockedLoreIds],
        seenBeatIds: [...captured.seenBeatIds],
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        setSector1Progress(
          sim,
          captured,
          sectorProgressFromSave(save.sectorProgress ?? save.sector1Progress),
        );
        captured.unlockedLoreIds = save.unlockedLoreIds ? [...save.unlockedLoreIds] : [];
        captured.seenBeatIds = save.seenBeatIds ? [...save.seenBeatIds] : [];
        captured.dirty = true;
        return captured.progress;
      },
    );
  }
  return state;
}

function setSector2Progress(sim: Sim, state: LiveSector2State, next: Sector2ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
}

function ensureSector2State(sim: Sim): LiveSector2State {
  let state = liveSector2States.get(sim.world);
  if (!state) {
    const ops2 = requireSector2Ops();
    const initialProgress =
      (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress ??
      ops2.createProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      zoneLevel: null,
      bossLevel: null,
      bossEntity: null,
      transitioningSector2: false,
      pendingDifficultyProfile: null,
      pendingZoneLevel: null,
      pendingZoneId: null,
      dirty: false,
      lastDescentEvents: [],
    };
    liveSector2States.set(sim.world, state);
    (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = initialProgress;
    const captured = state;
    registerSector2SaveBridge(
      sim.world,
      () => ({
        sector2Progress: structuredClone(captured.progress),
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        const ops = requireSector2Ops();
        const raw = save.sector2Progress ?? save.sectorProgressById?.sector2;
        captured.progress = raw ? ops.parseProgressOrDefault(raw) : ops.createProgressState();
        captured.dirty = true;
        (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = captured.progress;
        return captured.progress;
      },
    );
  }
  return state;
}

function setSector3Progress(sim: Sim, state: LiveSector3State, next: Sector3ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
}

function ensureSector3State(sim: Sim): LiveSector3State {
  let state = liveSector3States.get(sim.world);
  if (!state) {
    const ops3 = requireSector3Ops();
    const initialProgress =
      (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress ??
      ops3.createProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      zoneLevel: null,
      bossLevel: null,
      bossEntity: null,
      transitioningSector3: false,
      pendingDifficultyProfile: null,
      pendingZoneLevel: null,
      dirty: false,
      lastDescentEvents: [],
    };
    liveSector3States.set(sim.world, state);
    (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = initialProgress;
    const captured = state;
    registerSector3SaveBridge(
      sim.world,
      () => ({
        sector3Progress: structuredClone(captured.progress),
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        const ops = requireSector3Ops();
        const raw = save.sector3Progress ?? save.sectorProgressById?.sector3;
        captured.progress = raw ? ops.parseProgressOrDefault(raw) : ops.createProgressState();
        captured.dirty = true;
        (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = captured.progress;
        return captured.progress;
      },
    );
  }
  return state;
}

/** Returns the current Prologue onboarding state for `sim` (defaults to skipped/completed). */
export function getPrologueState(sim: Sim): PrologueState {
  const existing = (sim as Sim & { prologue?: PrologueState }).prologue;
  if (existing) return existing;
  const fallback = createPrologueState({ skipPrologue: true });
  (sim as Sim & { prologue?: PrologueState }).prologue = fallback;
  return fallback;
}

/** Advances the live Prologue onboarding state machine for `sim` with a single deterministic event. */
export function advancePrologueEvent(sim: Sim, event: PrologueEvent): PrologueState {
  const current = getPrologueState(sim);
  const next = advancePrologue(current, event);
  if (next !== current) {
    (sim as Sim & { prologue?: PrologueState }).prologue = next;
  }
  return next;
}

/** Marks the first Outpost-04 Hub briefing complete, unlocking Sector 1 Zone 1 (`corroded_noir`). */
export function completePrologueHubBriefing(sim: Sim): PrologueState {
  return advancePrologueEvent(sim, { type: 'complete_hub_briefing' });
}

/** Returns true when Sector 1 Zone 1 (`corroded_noir`) is unlocked by the Prologue state. */
export function isPrologueZone1Unlocked(sim: Sim): boolean {
  return isZone1UnlockedByPrologue(getPrologueState(sim));
}

/** Returns the current Prologue state, HUD prompt, and Zone 1 unlock flag for `sim`. */
export function getPrologueHudState(sim: Sim): PrologueHudState {
  const state = getPrologueState(sim);
  return {
    state,
    prompt: getPrologueHudPrompt(state),
    zone1Unlocked: isZone1UnlockedByPrologue(state),
  };
}

/**
 * Starts a fresh Campaign Unit Level 1 run in the dedicated Zone 0 Prologue Corridor
 * (corroded_noir tileset, exactly 3 trivial Lv 1 enemies, East Exit Gate to Outpost-04 Hub).
 */
export function deployPrologueZone0(sim: Sim, seed?: number): void {
  const internal = sim as SimInternal;
  const world = internal.world;
  const r = run(world);
  r.level = 1;
  r.xp = 0;
  r.xpNext = xpForLevel(1);
  r.kills = 0;
  r.streak = 0;
  r.friction = 0;
  r.compliance = 0;
  r.sectorsCleared = 0;
  r.bestDepth = 0;
  r.flow = 'playing';
  world.set(Run, r);

  internal.prologue = createPrologueState({ skipPrologue: false });
  refreshStats(internal);
  const pe = internal.player;
  if (pe) {
    const h = pe.get(Health);
    if (h) pe.set(Health, { hp: h.max, max: h.max });
  }

  const prologueZone = requirePrologueZone();
  const resolvedSeed = seed ?? prologueZone.defaultSeed ?? 104;
  if (!prologueZone.buildLevel) {
    throw new Error("Prologue zone module 'zone0_prologue' does not implement buildLevel().");
  }
  const corridor = prologueZone.buildLevel(resolvedSeed) as Level;
  enterLevel(internal, corridor, 'tenement', 0);
}

/** Spawns the hard-coded White (T1 Common, 0-affix) gear drop at `(x, z)` when the 3rd Zone 0 hostile falls. */
export function spawnPrologueGuaranteedWhiteDrop(sim: Sim, x: number, z: number): void {
  const internal = sim as SimInternal;
  const inv = inventory(internal.world);
  const prologueZone = requirePrologueZone();
  if (!prologueZone.createGuaranteedDrop) {
    throw new Error("Prologue zone module 'zone0_prologue' does not implement createGuaranteedDrop().");
  }
  const whiteGear = prologueZone.createGuaranteedDrop(inv.nextId++) as Item;
  spawnDrops(internal, x, z, [{ what: 'item', amount: 1, tier: 1, item: whiteGear }]);
}

interface EquipmentSnapshot {
  items: (unknown | null)[];
  lenses: (unknown | null)[];
  cues: (unknown | null)[];
  skillCounts: number[];
  level: number;
  passiveBonus: Stats;
}

const equipmentSnapshots = new WeakMap<object, EquipmentSnapshot>();

function collectExplicitPassives(sim: SimInternal): SurvivalPassiveId[] {
  const passiveState = getPassiveSkillsState(sim);
  const explicit: SurvivalPassiveId[] = [];
  for (const id of SURVIVAL_PASSIVE_IDS) {
    if (
      passiveState.sources[id].includes('debug') ||
      (passiveState.unlocked[id] && passiveState.sources[id].length === 0)
    ) {
      explicit.push(id);
    }
  }
  return explicit;
}

function recordEquipmentSnapshot(sim: SimInternal, passiveBonus: Stats): void {
  const eq = inventory(sim.world).equipped;
  const level = run(sim.world).level;
  let snap = equipmentSnapshots.get(sim.world);
  if (!snap) {
    snap = {
      items: new Array(ITEM_SLOTS.length).fill(null),
      lenses: new Array(ITEM_SLOTS.length).fill(null),
      cues: new Array(ITEM_SLOTS.length).fill(null),
      skillCounts: new Array(ITEM_SLOTS.length).fill(0),
      level,
      passiveBonus: { ...passiveBonus },
    };
    equipmentSnapshots.set(sim.world, snap);
  }
  for (let i = 0; i < ITEM_SLOTS.length; i++) {
    const slot = ITEM_SLOTS[i] as ItemSlot;
    const item = eq[slot];
    snap.items[i] = item ?? null;
    snap.lenses[i] = item?.sockets?.lens ?? null;
    snap.cues[i] = item?.sockets?.cue ?? null;
    snap.skillCounts[i] = item?.grantedSkills?.length ?? 0;
  }
  snap.level = level;
  snap.passiveBonus = { ...passiveBonus };
}

/** Returns true if equipped items, socketed gems, or granted-skill counts changed since last refresh. */
export function hasEquipmentChanged(sim: SimInternal): boolean {
  const snap = equipmentSnapshots.get(sim.world);
  if (!snap) return true;
  const eq = inventory(sim.world).equipped;
  for (let i = 0; i < ITEM_SLOTS.length; i++) {
    const slot = ITEM_SLOTS[i] as ItemSlot;
    const item = eq[slot];
    if (snap.items[i] !== (item ?? null)) return true;
    if (snap.lenses[i] !== (item?.sockets?.lens ?? null)) return true;
    if (snap.cues[i] !== (item?.sockets?.cue ?? null)) return true;
    if (snap.skillCounts[i] !== (item?.grantedSkills?.length ?? 0)) return true;
  }
  return false;
}

/** Updates survival passive unlocks when player level changes without resetting `sim.p.effects` or custom stats. */
export function syncPassivesForLevel(sim: SimInternal): void {
  const snap = equipmentSnapshots.get(sim.world);
  const level = run(sim.world).level;
  if (snap && snap.level === level) return;
  const passiveState = getPassiveSkillsState(sim);
  const eq = inventory(sim.world).equipped;
  const nextBonus = recomputePassiveUnlocks(passiveState, {
    equipped: eq as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level,
    explicit: collectExplicitPassives(sim),
  });
  const prevBonus = snap?.passiveBonus ?? {};
  for (const k of STAT_KEYS) {
    const delta = (nextBonus[k] ?? 0) - (prevBonus[k] ?? 0);
    if (delta !== 0) sim.p.stats[k] = (sim.p.stats[k] ?? 0) + delta;
  }
  if (snap) {
    snap.level = level;
    snap.passiveBonus = { ...nextBonus };
  }
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.energyMax = PLAYER.baseEnergy + (sim.p.stats.caffeine ?? 0);
  P.energy = Math.min(P.energy, P.energyMax);
  pe.set(Player, P);
  const h = must(pe.get(Health));
  const max = maxHpFor(level, sim.p.stats.retention ?? 0);
  if (max !== h.max) {
    const hp = h.hp > 0 ? Math.min(max, Math.max(1, h.hp)) : 0;
    pe.set(Health, { hp, max });
  }
}

/** Marks the Sector V Finale End Boss as defeated, unlocking Post-Finale Lv 30 Campaign Freeroam. */
export function recordFinaleBossDefeated(sim: Sim): boolean {
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = true;
  return true;
}

/** Returns true once the Sector V Finale End Boss has been defeated and Lv 30 freeroam is active. */
export function isPostFinaleFreeroam(sim: Sim): boolean {
  return Boolean((sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated);
}

/**
 * Returns the effective campaign zone level:
 * - Post-Finale Freeroam (`finaleBossDefeated === true`): all 5 Sectors / 15+1 Zones scale to Level 30 (`XP.maxLevel`).
 * - Active Campaign (`finaleBossDefeated === false`): fixed campaign `baseLevel` (clamped to `1..XP.maxLevel`).
 */
export function getCampaignZoneEffectiveLevel(sim: Sim, baseLevel: number): number {
  if (isPostFinaleFreeroam(sim)) {
    return XP.maxLevel;
  }
  const normalized = Number.isFinite(baseLevel) ? Math.floor(baseLevel) : 1;
  return Math.max(1, Math.min(XP.maxLevel, normalized));
}

/** Level of the enemies a scene spawns. */
export function sceneLevel(scene: SceneId, depth: number): number {
  if (scene === 'foundry') return ENEMY.levelFoundry;
  if (scene === 'stacks') return rounded(linear(ENEMY.levelStacksBase, ENEMY.levelStacksPerDepth, depth));
  return ENEMY.levelTenement;
}

/** Item level of hub restocks for a given cleared-sector count and best stacks depth. */
export function restockLevelFor(sectorsCleared: number, bestDepth: number): number {
  return Math.max(
    1,
    rounded(
      linear(
        linear(TRAVEL.restockBase, TRAVEL.restockPerSector, sectorsCleared),
        TRAVEL.restockPerDepth,
        bestDepth,
      ),
    ),
  );
}

/** Item level of hub restocks. */
export function restockLevel(sim: SimInternal): number {
  const r = run(sim.world);
  return restockLevelFor(r.sectorsCleared, r.bestDepth);
}

export function vendorStock(sim: SimInternal) {
  return must(sim.world.get(VendorStock), 'VendorStock');
}

/** Spawns the player entity if missing. */
export function ensurePlayer(sim: SimInternal): void {
  if (sim.player && sim.world.has(sim.player)) return;
  const x = sim.level.start.x;
  const z = sim.level.start.z;
  sim.player = sim.world.spawn(
    IsPlayer,
    Player,
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle: 0, prev: 0 }),
    Velocity,
    Body({ radius: PLAYER.radius }),
    Health({ hp: PLAYER.baseHp, max: PLAYER.baseHp }),
  );
}

/** Recomputes the stat sheet and derived player values from the equipment. */
export function refreshStats(sim: SimInternal): void {
  sim.statsDirty = false;
  const inv = inventory(sim.world);
  sim.p.stats = sheet(inv.equipped);
  const eq = inv.equipped;
  sim.p.cond = {
    elite: conditionalStats(eq, { targetElite: true }),
    staggered: conditionalStats(eq, { targetStaggered: true }),
    still: conditionalStats(eq, { weaponClass: 'rifle', stillSteps: RIFLE_STILL.fullSteps }),
    paint: conditionalStats(eq, { inPaint: true }),
    dodge: conditionalStats(eq, { stepsSinceDodge: 0 }),
  };
  // Frame conditions on the sheet: an open after-dodge window carries over to the new sheet.
  if (sim.p.dodgeBonus) addStats(sim.p.stats, sim.p.cond.dodge, 1);
  const passiveState = getPassiveSkillsState(sim);
  const passiveBonus = recomputePassiveUnlocks(passiveState, {
    equipped: eq as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level: run(sim.world).level,
    explicit: collectExplicitPassives(sim),
    targetStats: sim.p.stats,
  });
  syncGrantedSkills(getSkillLoadout(sim), eq as unknown as EquippedItemsMap);
  recordEquipmentSnapshot(sim, passiveBonus);
  sim.p.effects = new Set(itemEffects(inv.equipped));
  const weapon = inv.equipped.weapon;
  sim.p.hasWeapon = !!weapon;
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.weaponClass = weapon?.weaponClass ?? 'baton';
  P.energyMax = PLAYER.baseEnergy + (sim.p.stats.caffeine ?? 0);
  P.energy = Math.min(P.energy, P.energyMax);
  pe.set(Player, P);
  const h = must(pe.get(Health));
  const max = maxHpFor(run(sim.world).level, sim.p.stats.retention ?? 0);
  if (max !== h.max) {
    // Changing equipment never heals: health only drops when it would exceed the new maximum
    // (spec level-persistence "Equipping does not heal"; the older rulebook scenario
    // "Health rises with retention" contradicts it and is marked as an expected failure).
    const hp = h.hp > 0 ? Math.min(max, Math.max(1, h.hp)) : 0;
    pe.set(Health, { hp, max });
  }
}

/**
 * Replaces the level: despawns everything but the player and the world traits, builds the next level,
 * resets paint, respawns props and enemies. The `level` event goes first in this step's events.
 */
export function loadLevel(sim: SimInternal, scene: SceneId, depth: number): void {
  const r = run(sim.world);
  const seed = must(sim.world.get(Clock)).seed;
  enterLevel(sim, buildLevel(scene, levelSeed(seed, scene, depth, r.sectorsCleared), depth), scene, depth);
}

/** Seed of a level: master seed, scene, floor and how many sectors were cleared before. */
export function levelSeed(seed: number, scene: SceneId, depth: number, sectorsCleared: number): number {
  return deriveSeed(seed, `${scene}:${depth}:${sectorsCleared}`);
}

/** Like loadLevel with an already built level. */
export function enterLevel(
  sim: SimInternal,
  built: Level,
  scene: SceneId,
  depth: number,
  options?: { readonly skipOutpostUnlock?: boolean },
): void {
  const world = sim.world;
  for (const e of world.query(Position)) if (e !== sim.player) e.destroy();
  sim.enemyExtra.clear();
  sim.projExtra.clear();
  sim.noPickup.clear();
  sim.brokenProps.clear();
  sim.pendingHits = [];
  sim.pendingExplosions = [];
  sim.guards = 0;
  sim.levelKills = 0;
  sim.sector2EntityMeta = {};

  const s1 = ensureSector1State(sim);
  if (!s1.transitioningSector1) {
    s1.activeZoneId = null;
    s1.descent = null;
    s1.bossEntity = null;
    s1.lastDescentEvents = [];
  }
  const s2 = ensureSector2State(sim);
  if (!s2.transitioningSector2) {
    s2.activeZoneId = null;
    s2.descent = null;
    s2.zoneLevel = null;
    s2.bossLevel = null;
    s2.bossEntity = null;
    s2.lastDescentEvents = [];
  }
  const s3 = ensureSector3State(sim);
  if (!s3.transitioningSector3) {
    s3.activeZoneId = null;
    s3.descent = null;
    s3.zoneLevel = null;
    s3.bossLevel = null;
    s3.bossEntity = null;
    s3.lastDescentEvents = [];
  }

  const r = run(world);
  const clockSeed = must(world.get(Clock)).seed;
  sim.provingBay =
    scene === 'hub' ? createProvingBay({ seed: clockSeed, center: resolveProvingBayCenter(built) }) : null;
  sim.fieldEncounters = scene === 'tenement' ? createFieldEncountersSim(built.seed) : null;
  if (sim.shiftIntro && !sim.shiftIntro.complete) {
    sim.shiftIntro = advanceShiftIntro(sim.shiftIntro, scene === 'hub' ? 'arrived' : 'entered_gate');
  }
  sim.level = built;
  sim.nav = buildNav(sim.level);
  invalidateFlow(sim.nav);
  sim.p.moveGoal = -1;
  sim.p.moveField = new Uint16Array(sim.level.w * sim.level.h);
  world.set(PaintGrid, { w: sim.level.w, h: sim.level.h, cells: new Uint8Array(sim.level.w * sim.level.h) });

  ensurePlayer(sim);
  const pe = must(sim.player);
  const { x, z } = sim.level.start;
  pe.set(Position, { x, z });
  pe.set(PrevPosition, { x, z });
  pe.set(Velocity, { x: 0, z: 0 });
  const f = must(pe.get(Facing));
  pe.set(Facing, { angle: f.angle, prev: f.angle });
  const P = must(pe.get(Player));
  if (P.state !== 'dead') {
    P.state = 'idle';
    P.stateSteps = 0;
  }
  P.attackSteps = 0;
  P.iframes = 0;
  P.stillSteps = 0;
  pe.set(Player, P);
  sim.p.stillFriction = 0;
  sim.p.dodgeBufferSteps = 0;

  spawnProps(sim);
  const transitioningZone = s1.transitioningSector1 || s2.transitioningSector2 || s3.transitioningSector3;
  const profile = s1.transitioningSector1
    ? s1.pendingDifficultyProfile
    : s2.transitioningSector2
      ? s2.pendingDifficultyProfile
      : s3.transitioningSector3
        ? s3.pendingDifficultyProfile
        : null;
  const rawLevel =
    s2.transitioningSector2 && s2.pendingZoneLevel !== null
      ? s2.pendingZoneLevel
      : s3.transitioningSector3 && s3.pendingZoneLevel !== null
        ? s3.pendingZoneLevel
        : sceneLevel(scene, depth) + (profile?.lootTierBonus ?? 0);
  const level = getCampaignZoneEffectiveLevel(sim, rawLevel);
  const FOUNDRY_ZONES: readonly Sector2ZoneIdContract[] = [
    'sodium_lightbox',
    'ferrofluid_forge',
    'amber_dew',
  ];
  let resolvedFoundryZone: Sector2ZoneIdContract | null = null;
  if (scene === 'foundry') {
    const rawZone = s2.pendingZoneId ?? built.zoneId ?? built.tilesetId;
    resolvedFoundryZone =
      rawZone === 'sodium_lightbox' || rawZone === 'ferrofluid_forge' || rawZone === 'amber_dew'
        ? rawZone
        : (FOUNDRY_ZONES[Math.abs(built.seed) % FOUNDRY_ZONES.length] ?? 'sodium_lightbox');
    built.zoneId = built.zoneId ?? resolvedFoundryZone;
    built.tilesetId = built.tilesetId ?? resolvedFoundryZone;
    if (sim.act2Hazards) {
      transitionAct2Zone(sim.act2Hazards, resolvedFoundryZone, built.seed);
    }
    if (sim.outpostServices && !options?.skipOutpostUnlock) {
      unlockOutpostsForSector(sim.outpostServices, 2);
    }
  } else if (sim.act2Hazards) {
    transitionAct2Zone(sim.act2Hazards, 'hub_foundry', built.seed);
    resetAct2HazardExposure(sim.act2Hazards);
  }
  if (
    !options?.skipOutpostUnlock &&
    sim.outpostServices &&
    ((scene === 'hub' && depth >= 1) ||
      r.sectorsCleared >= 1 ||
      s1.progress.outpost2GateState === 'authorized_open')
  ) {
    const unlockedSector = Math.min(5, Math.max(2, scene === 'hub' ? depth + 1 : 2, r.sectorsCleared + 1)) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    unlockOutpostsForSector(sim.outpostServices, unlockedSector);
  }

  const roomKind = new Map(sim.level.rooms.map((room) => [room.id, room.kind]));
  const spawnedFoundryEntries: {
    entity: number;
    kind: string;
    species?: string;
    x: number;
    z: number;
    elite: boolean;
    level: number;
  }[] = [];
  for (const s of sim.level.spawns) {
    const kind = roomKind.get(s.room);
    // ordinary enemies take their species' health; elites and the boss keep elite/boss health
    const species = s.species && !s.elite ? speciesById(s.species) : undefined;
    const baseHpMult = species?.hpMult ?? 1;
    const hpMult = profile ? baseHpMult * profile.enemyHpMultiplier : species?.hpMult;
    const e = spawnEnemy(sim, s.kind, s.x, s.z, {
      hpMult,
      pack: s.pack,
      elite: s.elite,
      level,
      guard: transitioningZone ? false : kind === 'elite' || kind === 'boss',
      angle: sim.rng.spawn.range(-Math.PI, Math.PI),
    });
    if (resolvedFoundryZone) {
      spawnedFoundryEntries.push({
        entity: e as number,
        kind: s.kind,
        species: s.species,
        x: s.x,
        z: s.z,
        elite: s.elite,
        level,
      });
    }
  }
  if (resolvedFoundryZone && spawnedFoundryEntries.length > 0) {
    const metas = requireSector2Ops().buildSpawnMetadata(
      resolvedFoundryZone,
      spawnedFoundryEntries,
      built.seed,
    );
    sim.sector2EntityMeta ??= {};
    for (const meta of metas) {
      sim.sector2EntityMeta[meta.entity] = meta;
    }
  }

  r.scene = scene;
  r.depth = depth;
  r.nearStation = '';
  r.nearStationIndex = -1;
  r.exitOpen = transitioningZone ? false : scene !== 'hub' && sim.guards === 0;
  if (scene === 'stacks') r.bestDepth = Math.max(r.bestDepth, depth);
  world.set(Run, r);

  sim.events.unshift({ type: 'level', scene, depth });
  sim.traveled = true;
  cancelActiveSkill(getSkillLoadout(sim));
  if (r.exitOpen) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });

  if (scene === 'hub') {
    const inv = inventory(world);
    restock(sim.rng.loot, vendorStock(sim), inv, { level: restockLevel(sim), deaths: r.deaths });
    inv.stims = Math.max(inv.stims, STIM.minAfterHub);
    resetPassiveTransientState(getPassiveSkillsState(sim));
    refreshStats(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: h.max, max: h.max });
  }
}

/** Leaving a sector: Friction for an empty one, sectorsCleared through the exit. */
function leaveSector(sim: SimInternal, viaExit: boolean): void {
  const r = run(sim.world);
  if (!SECTORS.includes(r.scene)) return;
  if (sim.levelKills === 0) addFriction(sim, RATING.emptySectorFriction, 'unscripted_exit');
  if (viaExit) {
    const r2 = run(sim.world);
    r2.sectorsCleared++;
    sim.world.set(Run, r2);
  }
}

/** Hub sector index (0..4) reached by the player, passed as hub `depth`. */
export function hubSector(r: { sectorsCleared: number; bestDepth: number }): number {
  return Math.min(4, Math.max(r.sectorsCleared, r.bestDepth));
}

/** Where a sector's open exit leads. */
export function nextStop(scene: SceneId, depth: number): { scene: SceneId; depth: number } {
  if (scene === 'tenement') return { scene: 'foundry', depth: 0 };
  if (scene === 'stacks') return { scene: 'stacks', depth: depth + 1 };
  return { scene: 'hub', depth: 0 };
}

function exitTravel(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.scene === 'hub' || !r.exitOpen || r.nearStation !== 'exit') return false;
  const s1 = liveSector1States.get(sim.world);
  if (s1?.activeZoneId && s1.descent) {
    if (s1.descent.currentFloor < s1.descent.totalFloors) {
      return descendSector1Floor(sim).ok;
    }
    if (s1.descent.extractionGateOpen) {
      return extractSector1Zone(sim).ok;
    }
    return false;
  }
  const s2 = liveSector2States.get(sim.world);
  if (s2?.activeZoneId && s2.descent) {
    if (s2.descent.currentFloor < s2.descent.totalFloors) {
      return descendSector2Floor(sim).ok;
    }
    if (s2.descent.extractionGateOpen) {
      return extractSector2Zone(sim).ok;
    }
    return false;
  }
  const s3 = liveSector3States.get(sim.world);
  if (s3?.activeZoneId && s3.descent) {
    if (s3.descent.currentFloor < s3.descent.totalFloors) {
      return descendSector3Floor(sim).ok;
    }
    if (s3.descent.extractionGateOpen) {
      return extractSector3Zone(sim).ok;
    }
    return false;
  }
  if (sim.prologue && !sim.prologue.prologueCompleted) {
    advancePrologueEvent(sim, { type: 'enter_hub' });
    loadLevel(sim, 'hub', 0);
    return true;
  }
  const to = nextStop(r.scene, r.depth);
  leaveSector(sim, true);
  const nextDepth = to.scene === 'hub' ? hubSector(run(sim.world)) : to.depth;
  loadLevel(sim, to.scene, nextDepth);
  return true;
}

/** Validates and performs a travel command. */
export function travel(sim: SimInternal, to: SceneId, depth?: number): boolean {
  const r = run(sim.world);
  if (r.flow !== 'playing') return false;
  if (to === 'hub') {
    if (r.scene === 'hub') return false;
    const s1 = liveSector1States.get(sim.world);
    const s2 = liveSector2States.get(sim.world);
    const s3 = liveSector3States.get(sim.world);
    if (depth !== undefined && depth > 0) {
      const targetHub = resolveHubIdForDepth(depth, OUTPOST_2_HUB_ID);
      if (depth >= 3) {
        const check3 = requireSector3Ops().canTravelToHub(ensureSector3State(sim).progress, targetHub);
        if (!check3.allowed) return false;
      } else if (depth >= 2) {
        const check2 = requireSector2Ops().canTravelToHub(ensureSector2State(sim).progress, targetHub);
        if (!check2.allowed) return false;
      } else {
        const check = canTravelToHub(ensureSector1State(sim).progress, targetHub);
        if (!check.allowed) return false;
      }
    }
    if (s1?.activeZoneId && s1.descent) {
      setSector1Progress(sim, s1, saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor));
      s1.dirty = true;
      s1.activeZoneId = null;
      s1.descent = null;
      s1.bossEntity = null;
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? 0);
      return true;
    }
    if (s2?.activeZoneId && s2.descent) {
      setSector2Progress(
        sim,
        s2,
        requireSector2Ops().saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
      );
      s2.dirty = true;
      s2.activeZoneId = null;
      s2.descent = null;
      s2.zoneLevel = null;
      s2.bossLevel = null;
      s2.bossEntity = null;
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? resolveHubDepth(OUTPOST_2_HUB_ID, 1));
      return true;
    }
    if (s3?.activeZoneId && s3.descent) {
      setSector3Progress(
        sim,
        s3,
        requireSector3Ops().saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
      );
      s3.dirty = true;
      s3.activeZoneId = null;
      s3.descent = null;
      s3.zoneLevel = null;
      s3.bossLevel = null;
      s3.bossEntity = null;
      leaveSector(sim, false);
      loadLevel(sim, 'hub', depth ?? resolveHubDepth(requireSector2Ops().outpost3HubId, 2));
      return true;
    }
    leaveSector(sim, false);
    loadLevel(sim, 'hub', depth ?? hubSector(run(sim.world)));
    return true;
  }
  if (r.scene === 'hub') {
    if (r.nearStation !== 'gate' || !SECTORS.includes(to)) return false;
    loadLevel(sim, to, to === 'stacks' ? Math.max(1, depth ?? 1) : 0);
    return true;
  }
  const n = nextStop(r.scene, r.depth);
  if (n.scene === to) return exitTravel(sim);
  return false;
}

/**
 * Level-gated death penalty curve:
 * - Unit Levels 1–19: 0% Scrip loss, 0% XP loss.
 * - Unit Levels 20–29: 10% Scrip loss (rounded down), 0% XP loss.
 * - Unit Level 30+: 10% Scrip loss + 5% current-level XP loss (clamped >= 0, never de-levels).
 */
export function computeDeathPenalty(
  unitLevel: number,
  currentScrip: number,
  currentXp: number,
): { scripLost: number; xpLost: number } {
  const safeLevel = Number.isFinite(unitLevel) ? Math.floor(unitLevel) : 1;
  const safeScrip = Number.isFinite(currentScrip) ? Math.max(0, Math.floor(currentScrip)) : 0;
  const safeXp = Number.isFinite(currentXp) ? Math.max(0, Math.floor(currentXp)) : 0;

  if (safeLevel < 20) {
    return { scripLost: 0, xpLost: 0 };
  }
  const scripLost = Math.min(safeScrip, Math.floor(safeScrip / 10));
  if (safeLevel < 30) {
    return { scripLost, xpLost: 0 };
  }
  const xpLost = Math.min(safeXp, Math.floor(safeXp / 20));
  return { scripLost, xpLost };
}

/** Command respawn: back to the hub with full health and the level-gated death penalty applied. */
export function respawn(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.flow !== 'dead') return false;
  const s1 = liveSector1States.get(sim.world);
  const s2 = liveSector2States.get(sim.world);
  const s3 = liveSector3States.get(sim.world);
  const respawnAtOutpost3 = Boolean(s3?.activeZoneId);
  const respawnAtOutpost2 = !respawnAtOutpost3 && Boolean(s2?.activeZoneId);
  const respawnAtOutpost1 =
    !respawnAtOutpost3 &&
    !respawnAtOutpost2 &&
    Boolean(s1?.activeZoneId || (s1?.dirty && !s1.progress.canAccessOutpost2));
  if (s1?.activeZoneId) {
    setSector1Progress(sim, s1, resetFloorCheckpointOnDeath(s1.progress, s1.activeZoneId));
    s1.dirty = true;
    s1.activeZoneId = null;
    s1.descent = null;
    s1.bossEntity = null;
  }
  if (s2?.activeZoneId) {
    setSector2Progress(
      sim,
      s2,
      requireSector2Ops().resetFloorCheckpointOnDeath(s2.progress, s2.activeZoneId),
    );
    s2.dirty = true;
    s2.activeZoneId = null;
    s2.descent = null;
    s2.zoneLevel = null;
    s2.bossLevel = null;
    s2.bossEntity = null;
  }
  if (s3?.activeZoneId) {
    setSector3Progress(
      sim,
      s3,
      requireSector3Ops().resetFloorCheckpointOnDeath(s3.progress, s3.activeZoneId),
    );
    s3.dirty = true;
    s3.activeZoneId = null;
    s3.descent = null;
    s3.zoneLevel = null;
    s3.bossLevel = null;
    s3.bossEntity = null;
  }
  const inv = inventory(sim.world);
  const penalty = computeDeathPenalty(r.level, inv.currencies.scrip, r.xp);
  inv.currencies.scrip = Math.max(0, inv.currencies.scrip - penalty.scripLost);
  r.xp = Math.max(0, r.xp - penalty.xpLost);
  r.deaths++;
  r.flow = 'playing';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  P.state = 'idle';
  P.stateSteps = 0;
  P.energy = P.energyMax;
  P.staticDebt = 0;
  pe.set(Player, P);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  resetPassiveTransientState(getPassiveSkillsState(sim));
  cancelActiveSkill(getSkillLoadout(sim));
  if (sim.act2Hazards) {
    resetAct2HazardExposure(sim.act2Hazards);
  }
  loadLevel(
    sim,
    'hub',
    respawnAtOutpost3
      ? resolveHubDepth(requireSector2Ops().outpost3HubId, 2)
      : respawnAtOutpost2
        ? resolveHubDepth(OUTPOST_2_HUB_ID, 1)
        : respawnAtOutpost1
          ? 0
          : hubSector(run(sim.world)),
  );
  return true;
}

/** Station proximity: nearest station within range. */
export function updateNear(sim: SimInternal): void {
  const r = run(sim.world);
  let kind: typeof r.nearStation = '';
  let index = -1;
  const pe = sim.player;
  if (pe) {
    const p = must(pe.get(Position));
    let best: number = PLAYER.stationRange;
    sim.level.stations.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d <= best) {
        best = d;
        kind = s.kind;
        index = i;
      }
    });
  }
  if (kind !== r.nearStation || index !== r.nearStationIndex) {
    r.nearStation = kind;
    r.nearStationIndex = index;
    sim.world.set(Run, r);
  }
}

/** Interact: the open exit leads onward. Vendors are opened by the HUD. */
export function interactStep(sim: SimInternal, actions: Actions): void {
  if (!actions.interact) return;
  updateNear(sim);
  exitTravel(sim);
}

/** Commands the economy does not own. Returns true when handled here. */
export function simCommand(sim: SimInternal, cmd: Command): boolean {
  switch (cmd.type) {
    case 'useStim': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe || run(sim.world).flow !== 'playing') return true;
      if (inv.stims <= 0) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'No stimpacks remaining.' });
        return true;
      }
      const h = must(pe.get(Health));
      if (h.hp <= 0) return true;
      if (h.hp >= h.max) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Integrity already at 100%.' });
        return true;
      }
      inv.stims--;
      const totalHeal = h.max * STIM.healShare;
      const instantHeal = totalHeal * 0.35;
      pe.set(Health, { hp: Math.min(h.max, h.hp + instantHeal), max: h.max });
      sim.p.stimSteps = STIM.steps;
      sim.p.stimPerStep = (totalHeal - instantHeal) / STIM.steps;
      emit(sim, { type: 'stim' });
      return true;
    }
    case 'drop': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe) return true;
      const existing = inv.items.find((it) => it.id === cmd.itemId);
      if (existing?.locked === true) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before dropping.' });
        return true;
      }
      const item = removeItem(inv, cmd.itemId);
      if (!item) return true;
      const p = must(pe.get(Position));
      const [e] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      if (e) sim.noPickup.add(e);
      return true;
    }
    case 'travel':
      travel(sim, cmd.to, cmd.depth);
      return true;
    case 'respawn':
      respawn(sim);
      return true;
    case 'proving_mode':
      if (sim.provingBay) {
        setProvingMode(sim.provingBay, cmd.mode, sim.events);
      }
      return true;
    case 'deploy_sector2_zone': {
      deploySector2Zone(sim, cmd.zoneId, { floorIndex: cmd.floorIndex });
      return true;
    }
    case 'travel_hub': {
      const r = run(sim.world);
      if (r.flow !== 'playing') return true;
      const s1 = ensureSector1State(sim);
      const s2 = ensureSector2State(sim);
      const s3 = ensureSector3State(sim);
      const ops2 = requireSector2Ops();
      const targetDepth = resolveHubDepth(cmd.hubId, 0);
      let allowed = false;
      if (cmd.hubId === 'projection_sanctuary') {
        allowed = true;
      } else if (cmd.hubId === 'hub_foundry') {
        allowed =
          canTravelToHub(s1.progress, 'hub_foundry').allowed ||
          r.sectorsCleared >= 1 ||
          r.bestDepth >= 1 ||
          r.scene === 'foundry' ||
          (r.scene === 'hub' && r.depth >= 1) ||
          Boolean(s2.activeZoneId);
      } else if (cmd.hubId === 'hub_gallery') {
        allowed =
          ops2.canTravelToHub(s2.progress, 'hub_gallery').allowed ||
          r.sectorsCleared >= 2 ||
          (r.scene === 'hub' && r.depth >= 2) ||
          Boolean(s3.activeZoneId);
      }
      if (!allowed) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      if (s1.activeZoneId && s1.descent) {
        setSector1Progress(
          sim,
          s1,
          saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor),
        );
        s1.dirty = true;
        s1.activeZoneId = null;
        s1.descent = null;
        s1.bossEntity = null;
        s1.lastDescentEvents = [];
      }
      if (s2.activeZoneId && s2.descent) {
        setSector2Progress(
          sim,
          s2,
          ops2.saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
        );
        s2.dirty = true;
        s2.activeZoneId = null;
        s2.descent = null;
        s2.zoneLevel = null;
        s2.bossLevel = null;
        s2.bossEntity = null;
        s2.lastDescentEvents = [];
      }
      if (s3.activeZoneId && s3.descent) {
        setSector3Progress(
          sim,
          s3,
          requireSector3Ops().saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
        );
        s3.dirty = true;
        s3.activeZoneId = null;
        s3.descent = null;
        s3.zoneLevel = null;
        s3.bossLevel = null;
        s3.bossEntity = null;
        s3.lastDescentEvents = [];
      }
      if (r.scene !== 'hub') {
        leaveSector(sim, false);
      }
      if (sim.act2Hazards) {
        resetAct2HazardExposure(sim.act2Hazards);
      }
      loadLevel(sim, 'hub', targetDepth);
      return true;
    }
    case 'outpost2_upgrade_restock': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const res = upgradeOutpost2RestockTier(sim.act2Hazards.hub, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', OUTPOST_TRADE_STANDING_GAIN, 'trade');
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'restock_tier',
          tier: sim.act2Hazards.hub.restockTier,
        });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_buy_consumable': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const res = purchaseOutpost2Consumable(sim.act2Hazards.hub, cmd.itemId, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        const itemDef = OUTPOST2_RESTOCK_TIERS[sim.act2Hazards.hub.restockTier].unlockedConsumables.find(
          (c) => c.id === cmd.itemId,
        );
        if (itemDef?.category === 'stim') {
          inv.stims = Math.min(MAX_STIMS, inv.stims + 1);
        }
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 15, 'trade');
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'restock' });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_repair': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      const inv = inventory(sim.world);
      const pe = sim.player;
      const h = pe ? must(pe.get(Health)) : null;
      const shield = sim.act2Hazards.hub.heatShield;
      const hpDeficit = h ? Math.max(0, h.max - h.hp) : 0;
      const shieldDeficit = shield.active ? Math.max(0, shield.maxShieldCharge - shield.shieldCharge) : 0;
      const thermalDeficit =
        sim.act2Hazards.thermalMeter > 0 ? Math.ceil(sim.act2Hazards.thermalMeter / 10) : 0;
      const repairDeficit = Math.ceil(hpDeficit + shieldDeficit + thermalDeficit);
      const res = repairAtOutpost2Station(sim.act2Hazards.hub, repairDeficit, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        if (pe && h) {
          pe.set(Health, { hp: h.max, max: h.max });
        }
        if (shield.active) {
          shield.shieldCharge = shield.maxShieldCharge;
        }
        sim.act2Hazards.thermalMeter = 0;
        sim.act2Hazards.overheated = false;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 15, 'trade');
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'repair' });
      } else {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
      }
      return true;
    }
    case 'outpost2_calibrate_shield': {
      const r = run(sim.world);
      if (
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.act2Hazards ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied', tier: cmd.tier });
        return true;
      }
      const inv = inventory(sim.world);
      const res = calibrateOutpost2HeatShield(sim.act2Hazards.hub, cmd.tier, inv.currencies.scrip);
      if (res.ok) {
        inv.currencies.scrip = res.remainingCredits;
        awardOutpostStanding(sim.outpostServices, 'hub_foundry', 20, 'supply');
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'heat_shield',
          tier: cmd.tier,
        });
      } else {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          tier: cmd.tier,
        });
      }
      return true;
    }
    case 'outpost_craft': {
      const r = run(sim.world);
      if (
        cmd.hubId !== 'hub_foundry' ||
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          recipeId: cmd.recipeId,
        });
        return true;
      }
      const inv = inventory(sim.world);
      let anyOk = false;
      if (cmd.recipeId === 'foundry_scrip_to_tape') {
        anyOk = executeOutpostRecipe(
          sim.outpostServices,
          inv,
          'hub_foundry',
          { recipeId: 'foundry_scrip_to_tape' },
          r.level,
        ).ok;
      } else if (cmd.recipeId === 'foundry_smelt_gear') {
        const ids =
          cmd.itemIds && cmd.itemIds.length > 0 ? cmd.itemIds : cmd.itemId !== undefined ? [cmd.itemId] : [];
        for (const itemId of ids) {
          const res = executeOutpostRecipe(
            sim.outpostServices,
            inv,
            'hub_foundry',
            { recipeId: 'foundry_smelt_gear', itemId },
            r.level,
          );
          if (res.ok) anyOk = true;
        }
      } else if (cmd.recipeId === 'foundry_smelt_reforge' && cmd.itemId !== undefined) {
        anyOk = executeOutpostRecipe(
          sim.outpostServices,
          inv,
          'hub_foundry',
          { recipeId: 'foundry_smelt_reforge', itemId: cmd.itemId },
          r.level,
        ).ok;
      }
      if (anyOk) {
        sim.statsDirty = true;
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'craft',
          recipeId: cmd.recipeId,
        });
      } else {
        emit(sim, {
          type: 'outpost_service',
          hubId: 'hub_foundry',
          action: 'denied',
          recipeId: cmd.recipeId,
        });
      }
      return true;
    }
    case 'outpost_restock': {
      const r = run(sim.world);
      if (
        cmd.hubId !== 'hub_foundry' ||
        r.flow !== 'playing' ||
        r.scene !== 'hub' ||
        r.depth !== 1 ||
        !sim.outpostServices ||
        !isOutpostUnlocked(sim.outpostServices, 'hub_foundry')
      ) {
        emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'denied' });
        return true;
      }
      triggerOutpostRestock(sim.outpostServices, 'hub_foundry');
      restock(sim.rng.loot, vendorStock(sim), inventory(sim.world), {
        level: restockLevel(sim),
        deaths: r.deaths,
      });
      emit(sim, { type: 'outpost_service', hubId: 'hub_foundry', action: 'restock' });
      return true;
    }
    default:
      return false;
  }
}

function collectLiveHostiles(sim: SimInternal): HostileTrackingInput[] {
  const hostiles: HostileTrackingInput[] = [];
  for (const e of sim.world.query(Enemy, Position)) {
    const pos = must(e.get(Position));
    hostiles.push({ id: e as number, x: pos.x, z: pos.z, alive: true });
  }
  return hostiles;
}

/** Returns current Sector 1 zone progression state for `sim`. */
export function getSector1Progress(sim: Sim): SectorProgressState {
  return ensureSector1State(sim).progress;
}

/** Returns the active Sector 1 floor descent state, or `null` when not inside a Sector 1 zone. */
export function getSector1FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector1State(sim).descent;
}

/** Returns the read-only Sector 1 HUD snapshot for `sim`. */
export function getSector1HudSnapshot(sim: Sim): Sector1HudSnapshot {
  const s1 = ensureSector1State(sim);
  return {
    progress: getSector1Overview(s1.progress),
    activeZoneId: s1.activeZoneId,
    descent: s1.descent ? getSectorFloorDescentHudSnapshot(s1.descent) : null,
    unlockedLoreIds: [...s1.unlockedLoreIds],
    bossActive: s1.bossEntity !== null && s1.descent?.floorStatus === 'boss_active',
  };
}

/**
 * Deploys into a Sector 1 zone (`corroded_noir` -> `subdeck_media` -> `cyanotype_vault`)
 * with fixed `3 / 4 / 5` floors, enforcing sequential zone unlock and resuming from any saved
 * extraction floor checkpoint.
 */
export function deploySector1Zone(
  sim: Sim,
  zoneId: Sector1ZoneId,
  options: DeploySector1ZoneOptions = {},
): DeploySector1ZoneResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const r = run(s.world);
  const clock = must(s.world.get(Clock));

  if (r.flow !== 'playing') {
    return {
      ok: false,
      reason: 'player_dead',
      zoneId,
      currentFloor: 0,
      totalFloors: resolveZoneFloorCount(clock.seed, zoneId),
      floorSeed: 0,
      descent: s1.descent,
      progress: s1.progress,
    };
  }

  const totalFloors = resolveZoneFloorCount(clock.seed, zoneId);
  if (!isPrologueZone1Unlocked(s)) {
    return {
      ok: false,
      reason: 'prologue_incomplete',
      zoneId,
      currentFloor: 0,
      totalFloors,
      floorSeed: 0,
      descent: s1.descent,
      progress: s1.progress,
    };
  }
  if (!isZoneUnlocked(s1.progress, zoneId)) {
    return {
      ok: false,
      reason: 'zone_locked',
      zoneId,
      currentFloor: 0,
      totalFloors,
      floorSeed: 0,
      descent: s1.descent,
      progress: s1.progress,
    };
  }

  const rawFloor = options.floorIndex ?? getFloorCheckpoint(s1.progress, zoneId);
  const resumeFloor = Number.isFinite(rawFloor)
    ? Math.max(1, Math.min(totalFloors, Math.floor(rawFloor)))
    : 1;
  const zoneSeed = deriveSeed(clock.seed, `sector1:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector1Progress(s, s1, markZoneInProgress(s1.progress, zoneId).state);
  s1.dirty = true;
  s1.transitioningSector1 = true;
  s1.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, totalFloors, zoneId);
  try {
    enterLevel(s, buildLevel('tenement', floorSeed, resumeFloor), 'tenement', resumeFloor);
  } finally {
    s1.transitioningSector1 = false;
    s1.pendingDifficultyProfile = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);

  s1.activeZoneId = zoneId;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];
  s1.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed,
    totalFloors,
    initialFloor: resumeFloor,
    hostiles,
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
    telegraphSteps: options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS,
  });

  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    currentFloor: resumeFloor,
    totalFloors,
    floorSeed,
    descent: s1.descent,
    progress: s1.progress,
  };
}

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 1 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector1Floor(sim: Sim): DescendSector1FloorResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const descent = s1.descent;
  const zoneId = s1.activeZoneId;

  if (!descent || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      fromFloor: 0,
      toFloor: 0,
      totalFloors: 0,
      floorSeed: 0,
      events: [],
      descent: null,
    };
  }

  if (descent.currentFloor >= descent.totalFloors) {
    return {
      ok: false,
      reason: 'already_on_final_floor',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  if (!descent.descentGateOpen) {
    return {
      ok: false,
      reason: 'descent_gate_locked',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  const fromFloor = descent.currentFloor;
  const toFloor = fromFloor + 1;
  const floorSeed = deriveFloorSeed(descent.zoneSeed, toFloor);

  s1.transitioningSector1 = true;
  s1.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  try {
    enterLevel(s, buildLevel('tenement', floorSeed, toFloor), 'tenement', toFloor);
  } finally {
    s1.transitioningSector1 = false;
    s1.pendingDifficultyProfile = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s1.bossEntity = null;
  s1.lastDescentEvents = [...events];
  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    fromFloor,
    toFloor,
    totalFloors: descent.totalFloors,
    floorSeed,
    events,
    descent,
  };
}

/** Enforces strict one-way descent by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector1Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s1 = ensureSector1State(sim);
  if (!s1.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s1.descent, targetFloor);
}

/**
 * Extracts from the active Sector 1 zone back to Outpost I, saving the player's current floor
 * as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector1Zone(sim: Sim): ExtractSector1ZoneResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const zoneId = s1.activeZoneId;
  const descent = s1.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s1.progress,
    };
  }

  setSector1Progress(s, s1, saveFloorCheckpoint(s1.progress, zoneId, descent.currentFloor));
  s1.dirty = true;
  const savedFloor = getFloorCheckpoint(s1.progress, zoneId);

  s1.activeZoneId = null;
  s1.descent = null;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];

  loadLevel(s, 'hub', resolveHubDepth(OUTPOST_1_HUB_ID, 0));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s1.progress,
  };
}

/** Records Vesper Kroll's Sector 01 transit authorization on `sim`. */
export function authorizeSector1KrollTransit(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = authorizeKrollTransit(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Records completion of the Final Outpost-04 Telemetry Seal on `sim`. */
export function signSector1TelemetrySeal(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = signOutpostTelemetrySeal(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Applies pre-exit Outpost II authorization flags on `sim` (optionally recording a lore log ID). */
export function authorizeSector1Outpost2Exit(
  sim: Sim,
  options: {
    readonly krollTransitAuthorized?: boolean;
    readonly telemetrySealSigned?: boolean;
    readonly loreId?: string;
  } = {},
): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  if (options.loreId) {
    recordLoreId(s1, options.loreId);
  }
  const res = authorizeOutpost2Exit(s1.progress, {
    krollTransitAuthorized: options.krollTransitAuthorized,
    telemetrySealSigned: options.telemetrySealSigned,
    tick,
  });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/**
 * Completes the pre-exit briefing / `log-sector-07` authorization, transitioning Outpost II
 * from `'awaiting_exit_lore'` to `'authorized_open'` once all 3 Sector 1 zones are cleared.
 */
export function completeSector1PreExitBriefing(sim: Sim, loreId = 'log-sector-07'): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  recordLoreId(s1, loreId);
  const res = authorizeSector1Outpost2Exit(sim, { loreId });
  if (res.authorized) {
    recordLoreId(s1, 'log-sector-06');
  }
  return res;
}

/** Checks whether Outpost II (`hub_foundry`) is currently unlocked for transit. */
export function canTravelToOutpost2(sim: Sim): HubTravelCheckResult {
  return canTravelToHub(ensureSector1State(sim).progress, OUTPOST_2_HUB_ID);
}

/** Attempts to travel to a hub (`projection_sanctuary`, `hub_foundry`, etc.) enforcing `canTravelToHub`. */
export function travelToSectorHub(sim: Sim, hubId: CampaignHubId | string): HubTravelCheckResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const check = canTravelToHub(s1.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s1.activeZoneId && s1.descent) {
    setSector1Progress(s, s1, saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor));
    s1.dirty = true;
  }
  s1.activeZoneId = null;
  s1.descent = null;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 0);
  loadLevel(s, 'hub', targetDepth);
  return check;
}

/**
 * Advances live Sector 1 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector1Step(sim: SimInternal): void {
  const s1 = liveSector1States.get(sim.world);
  if (!s1?.activeZoneId || !s1.descent) {
    return;
  }

  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = resetFloorCheckpointOnDeath(s1.progress, s1.activeZoneId);
    if (resetProgress !== s1.progress) {
      setSector1Progress(sim, s1, resetProgress);
      s1.dirty = true;
    }
    return;
  }

  const descent = s1.descent;
  const zoneId = s1.activeZoneId;
  const clock = must(sim.world.get(Clock));
  const pe = sim.player;
  const pPos = pe ? must(pe.get(Position)) : sim.level.start;
  const playerPos = { x: pPos.x, z: pPos.z };
  const walkableTiles = getCachedWalkableTiles(sim);

  const prevBossState = descent.activeClearance.bossState;
  const newlyDefeatedIds: (number | string)[] = [];
  for (const h of descent.activeClearance.hostiles) {
    if (!h.alive) continue;
    const entity = h.id as Entity;
    const alive = sim.world.has(entity) && entity.has(Enemy) && (entity.get(Health)?.hp ?? 0) > 0;
    if (!alive) {
      newlyDefeatedIds.push(h.id);
    } else {
      const ep = entity.get(Position);
      if (ep) {
        h.x = ep.x;
        h.z = ep.z;
      }
    }
  }

  const stepEvents: SectorFloorDescentEvent[] = [];
  for (const id of newlyDefeatedIds) {
    const evs = onFloorHostileDefeated(descent, id, playerPos, walkableTiles);
    for (const ev of evs) stepEvents.push(ev);
  }

  const enteredTelegraphFromDefeat =
    prevBossState === 'dormant' && descent.activeClearance.bossState === 'telegraphing';
  if (enteredTelegraphFromDefeat) {
    descent.tick += 1;
    descent.activeClearance.tick += 1;
  } else {
    const evs = stepSectorFloorDescent(descent, 1);
    for (const ev of evs) stepEvents.push(ev);
  }

  if (descent.floorStatus === 'boss_active' && s1.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = sceneLevel('tenement', descent.currentFloor) + descent.difficultyProfile.lootTierBonus;
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
    s1.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: bossSpec?.hpMult,
      angle,
    });
  }

  if (descent.floorStatus === 'boss_active' && s1.bossEntity !== null) {
    const bossAlive =
      sim.world.has(s1.bossEntity) && s1.bossEntity.has(Enemy) && (s1.bossEntity.get(Health)?.hp ?? 0) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
      }
      const syncRes = syncZoneFromSectorClearance(s1.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector1Progress(sim, s1, syncRes.state);
      s1.dirty = true;
      if (zoneId === 'cyanotype_vault') {
        recordLoreId(s1, 'log-sector-07');
      }
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s1.lastDescentEvents = stepEvents;

  const rr = run(sim.world);
  const isFinalFloor = descent.currentFloor === descent.totalFloors;
  const shouldExitOpen = isFinalFloor ? descent.extractionGateOpen : descent.descentGateOpen;
  if (rr.exitOpen !== shouldExitOpen) {
    rr.exitOpen = shouldExitOpen;
    sim.world.set(Run, rr);
    if (shouldExitOpen) {
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

// ---------------------------------------------------------------------------
// Sector 2 Live Wiring (sodium_lightbox -> ferrofluid_forge -> amber_dew)
// ---------------------------------------------------------------------------

/** Returns current Sector 2 zone progression state for `sim`. */
export function getSector2Progress(sim: Sim): Sector2ProgressContract {
  return ensureSector2State(sim).progress;
}

/** Returns the active Sector 2 floor descent state, or `null` when not inside a Sector 2 zone. */
export function getSector2FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector2State(sim).descent;
}

/** Returns the read-only Sector 2 HUD snapshot for `sim`. */
export function getSector2HudSnapshot(sim: Sim): Sector2HudSnapshot {
  const s2 = ensureSector2State(sim);
  return {
    progress: requireSector2Ops().getOverview(s2.progress),
    activeZoneId: s2.activeZoneId,
    zoneLevel: s2.zoneLevel,
    bossLevel: s2.bossLevel,
    descent: s2.descent ? getSectorFloorDescentHudSnapshot(s2.descent) : null,
    bossActive: s2.bossEntity !== null && s2.descent?.floorStatus === 'boss_active',
  };
}

/**
 * Deploys into a Sector 2 zone (`sodium_lightbox` 3F/Lv7 -> `ferrofluid_forge` 4F/Lv9 -> `amber_dew` 5F/Lv11),
 * enforcing sequential zone unlock and resuming from any saved extraction floor checkpoint.
 */
export function deploySector2Zone(
  sim: Sim,
  zoneId: Sector2ZoneIdContract,
  options: DeploySector2ZoneOptions = {},
): DeploySector2ZoneResult {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const ops2 = requireSector2Ops();
  const r = run(s.world);
  const clock = must(s.world.get(Clock));
  const spec = ops2.getZoneSpec(zoneId);
  const levelOpts = {
    dynamicScaling: options.dynamicScaling,
    playerLevel: options.playerLevel ?? r.level,
  };
  const zoneLevel = ops2.resolveZoneLevel(zoneId, levelOpts);
  const bossLevel = ops2.resolveBossLevel(zoneId, levelOpts);

  if (r.flow !== 'playing') {
    return {
      ok: false,
      reason: 'player_dead',
      zoneId,
      currentFloor: 0,
      totalFloors: spec.floors,
      zoneLevel,
      bossLevel,
      bossId: spec.bossId,
      bossName: spec.bossName,
      floorSeed: 0,
      descent: s2.descent,
      progress: s2.progress,
    };
  }

  if (!ops2.isZoneUnlocked(s2.progress, zoneId)) {
    return {
      ok: false,
      reason: 'zone_locked',
      zoneId,
      currentFloor: 0,
      totalFloors: spec.floors,
      zoneLevel,
      bossLevel,
      bossId: spec.bossId,
      bossName: spec.bossName,
      floorSeed: 0,
      descent: s2.descent,
      progress: s2.progress,
    };
  }

  const rawFloor = options.floorIndex ?? ops2.getFloorCheckpoint(s2.progress, zoneId);
  const resumeFloor = Number.isFinite(rawFloor)
    ? Math.max(1, Math.min(spec.floors, Math.floor(rawFloor)))
    : 1;
  const zoneSeed = deriveSeed(clock.seed, `sector2:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector2Progress(s, s2, ops2.markZoneInProgress(s2.progress, zoneId).state);
  s2.dirty = true;
  s2.transitioningSector2 = true;
  s2.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, spec.floors, zoneId);
  s2.pendingZoneLevel = zoneLevel;
  s2.pendingZoneId = zoneId;
  try {
    const built = buildLevel('foundry', floorSeed, resumeFloor);
    built.tilesetId = zoneId;
    built.zoneId = zoneId;
    enterLevel(s, built, 'foundry', resumeFloor);
  } finally {
    s2.transitioningSector2 = false;
    s2.pendingDifficultyProfile = null;
    s2.pendingZoneLevel = null;
    s2.pendingZoneId = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);

  s2.activeZoneId = zoneId;
  s2.zoneLevel = zoneLevel;
  s2.bossLevel = bossLevel;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];
  s2.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed,
    totalFloors: spec.floors,
    initialFloor: resumeFloor,
    hostiles,
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
    telegraphSteps: options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS,
  });

  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    currentFloor: resumeFloor,
    totalFloors: spec.floors,
    zoneLevel,
    bossLevel,
    bossId: spec.bossId,
    bossName: spec.bossName,
    floorSeed,
    descent: s2.descent,
    progress: s2.progress,
  };
}

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 2 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector2Floor(sim: Sim): DescendSector2FloorResult {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const descent = s2.descent;
  const zoneId = s2.activeZoneId;

  if (!descent || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      fromFloor: 0,
      toFloor: 0,
      totalFloors: 0,
      floorSeed: 0,
      events: [],
      descent: null,
    };
  }

  if (descent.currentFloor >= descent.totalFloors) {
    return {
      ok: false,
      reason: 'already_on_final_floor',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  if (!descent.descentGateOpen) {
    return {
      ok: false,
      reason: 'descent_gate_locked',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  const fromFloor = descent.currentFloor;
  const toFloor = fromFloor + 1;
  const floorSeed = deriveFloorSeed(descent.zoneSeed, toFloor);

  s2.transitioningSector2 = true;
  s2.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  s2.pendingZoneLevel = s2.zoneLevel;
  s2.pendingZoneId = zoneId;
  try {
    const built = buildLevel('foundry', floorSeed, toFloor);
    built.tilesetId = zoneId;
    built.zoneId = zoneId;
    enterLevel(s, built, 'foundry', toFloor);
  } finally {
    s2.transitioningSector2 = false;
    s2.pendingDifficultyProfile = null;
    s2.pendingZoneLevel = null;
    s2.pendingZoneId = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s2.bossEntity = null;
  s2.lastDescentEvents = [...events];
  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    fromFloor,
    toFloor,
    totalFloors: descent.totalFloors,
    floorSeed,
    events,
    descent,
  };
}

/** Enforces strict one-way descent in Sector 2 by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector2Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s2 = ensureSector2State(sim);
  if (!s2.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s2.descent, targetFloor);
}

/**
 * Extracts from the active Sector 2 zone back to Outpost II (`hub_foundry`), saving the player's
 * current floor as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector2Zone(sim: Sim): ExtractSector2ZoneResult {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const zoneId = s2.activeZoneId;
  const descent = s2.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s2.progress,
    };
  }

  const ops2 = requireSector2Ops();
  setSector2Progress(s, s2, ops2.saveFloorCheckpoint(s2.progress, zoneId, descent.currentFloor));
  s2.dirty = true;
  const savedFloor = ops2.getFloorCheckpoint(s2.progress, zoneId);

  s2.activeZoneId = null;
  s2.descent = null;
  s2.zoneLevel = null;
  s2.bossLevel = null;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];

  if (s.act2Hazards) {
    resetAct2HazardExposure(s.act2Hazards);
  }
  loadLevel(s, 'hub', resolveHubDepth(OUTPOST_2_HUB_ID, 1));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s2.progress,
  };
}

/** Records Outpost II Sector 02 transit authorization sign-off on `sim`. */
export function authorizeSector2FoundryTransit(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeFoundryTransit(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Records completion of the Outpost II Foundry Telemetry Seal on `sim`. */
export function signSector2FoundryTelemetrySeal(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().signFoundryTelemetrySeal(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Applies pre-exit Outpost III authorization flags on `sim`. */
export function authorizeSector2Outpost3Exit(
  sim: Sim,
  options: {
    readonly foundryTransitAuthorized?: boolean;
    readonly foundryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeOutpost3Exit(s2.progress, {
    foundryTransitAuthorized: options.foundryTransitAuthorized,
    foundryTelemetrySealSigned: options.foundryTelemetrySealSigned,
    tick,
  });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Completes the Outpost II pre-exit briefing, transitioning Outpost III to `'authorized_open'` once all 3 Sector 2 zones clear. */
export function completeSector2PreExitBriefing(sim: Sim): AuthorizeOutpost3ResultContract {
  return authorizeSector2Outpost3Exit(sim);
}

/** Checks whether Outpost III (`hub_gallery`) is currently unlocked for transit. */
export function canTravelToOutpost3(sim: Sim): Sector2HubTravelCheckResultContract {
  const ops2 = requireSector2Ops();
  return ops2.canTravelToHub(ensureSector2State(sim).progress, ops2.outpost3HubId);
}

/** Attempts to travel from Sector 2 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, etc.). */
export function travelToSector2Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector2HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const ops2 = requireSector2Ops();
  const check = ops2.canTravelToHub(s2.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s2.activeZoneId && s2.descent) {
    setSector2Progress(
      s,
      s2,
      ops2.saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
    );
    s2.dirty = true;
  }
  s2.activeZoneId = null;
  s2.descent = null;
  s2.zoneLevel = null;
  s2.bossLevel = null;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];

  if (s.act2Hazards) {
    resetAct2HazardExposure(s.act2Hazards);
  }
  const targetDepth = resolveHubDepth(hubId, 1);
  loadLevel(s, 'hub', targetDepth);
  return check;
}

/**
 * Advances live Sector 2 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector2Step(sim: SimInternal): void {
  const s2 = liveSector2States.get(sim.world);
  if (!s2?.activeZoneId || !s2.descent) {
    return;
  }

  const ops2 = requireSector2Ops();
  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = ops2.resetFloorCheckpointOnDeath(s2.progress, s2.activeZoneId);
    if (resetProgress !== s2.progress) {
      setSector2Progress(sim, s2, resetProgress);
      s2.dirty = true;
    }
    if (sim.act2Hazards) {
      resetAct2HazardExposure(sim.act2Hazards);
    }
    return;
  }

  const descent = s2.descent;
  const zoneId = s2.activeZoneId;
  const clock = must(sim.world.get(Clock));
  const pe = sim.player;
  const pPos = pe ? must(pe.get(Position)) : sim.level.start;
  const playerPos = { x: pPos.x, z: pPos.z };
  const walkableTiles = getCachedWalkableTiles(sim);

  const prevBossState = descent.activeClearance.bossState;
  const newlyDefeatedIds: (number | string)[] = [];
  for (const h of descent.activeClearance.hostiles) {
    if (!h.alive) continue;
    const entity = h.id as Entity;
    const alive = sim.world.has(entity) && entity.has(Enemy) && (entity.get(Health)?.hp ?? 0) > 0;
    if (!alive) {
      newlyDefeatedIds.push(h.id);
    } else {
      const ep = entity.get(Position);
      if (ep) {
        h.x = ep.x;
        h.z = ep.z;
      }
    }
  }

  const stepEvents: SectorFloorDescentEvent[] = [];
  for (const id of newlyDefeatedIds) {
    const evs = onFloorHostileDefeated(descent, id, playerPos, walkableTiles);
    for (const ev of evs) stepEvents.push(ev);
  }

  const enteredTelegraphFromDefeat =
    prevBossState === 'dormant' && descent.activeClearance.bossState === 'telegraphing';
  if (enteredTelegraphFromDefeat) {
    descent.tick += 1;
    descent.activeClearance.tick += 1;
  } else {
    const evs = stepSectorFloorDescent(descent, 1);
    for (const ev of evs) stepEvents.push(ev);
  }

  if (descent.floorStatus === 'boss_active' && s2.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = s2.bossLevel ?? ops2.resolveBossLevel(zoneId);
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
    s2.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: bossSpec?.hpMult,
      angle,
    });
    sim.sector2EntityMeta ??= {};
    sim.sector2EntityMeta[s2.bossEntity as number] = ops2.buildBossMetadata(
      zoneId,
      s2.bossEntity as number,
      bossLevel,
    );
  }

  if (descent.floorStatus === 'boss_active' && s2.bossEntity !== null) {
    const bossAlive =
      sim.world.has(s2.bossEntity) && s2.bossEntity.has(Enemy) && (s2.bossEntity.get(Health)?.hp ?? 0) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
      }
      const syncRes = ops2.syncZoneFromSectorClearance(s2.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector2Progress(sim, s2, syncRes.state);
      s2.dirty = true;
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s2.lastDescentEvents = stepEvents;

  const rr = run(sim.world);
  const isFinalFloor = descent.currentFloor === descent.totalFloors;
  const shouldExitOpen = isFinalFloor ? descent.extractionGateOpen : descent.descentGateOpen;
  if (rr.exitOpen !== shouldExitOpen) {
    rr.exitOpen = shouldExitOpen;
    sim.world.set(Run, rr);
    if (shouldExitOpen) {
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

// ---------------------------------------------------------------------------
// Sector 3 Live Wiring (bloom_gallery -> triptych_monolith -> polarized_prism)
// ---------------------------------------------------------------------------

/** Authorizes Outpost III (`hub_gallery`) entry on `sim`'s Sector 3 progression, unlocking `bloom_gallery`. */
export function authorizeSector3Outpost3(sim: Sim): Sector3ProgressContract {
  const s3 = ensureSector3State(sim);
  const next = requireSector3Ops().authorizeOutpost3(s3.progress);
  if (next !== s3.progress) {
    setSector3Progress(sim, s3, next);
    s3.dirty = true;
  }
  return s3.progress;
}

/** Returns current Sector 3 zone progression state for `sim`. */
export function getSector3Progress(sim: Sim): Sector3ProgressContract {
  return ensureSector3State(sim).progress;
}

/** Returns the active Sector 3 floor descent state, or `null` when not inside a Sector 3 zone. */
export function getSector3FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector3State(sim).descent;
}

/** Returns the read-only Sector 3 HUD snapshot for `sim`. */
export function getSector3HudSnapshot(sim: Sim): Sector3HudSnapshot {
  const s3 = ensureSector3State(sim);
  return {
    progress: requireSector3Ops().getOverview(s3.progress),
    activeZoneId: s3.activeZoneId,
    zoneLevel: s3.zoneLevel,
    bossLevel: s3.bossLevel,
    descent: s3.descent ? getSectorFloorDescentHudSnapshot(s3.descent) : null,
    bossActive: s3.bossEntity !== null && s3.descent?.floorStatus === 'boss_active',
  };
}

/**
 * Deploys into a Sector 3 zone (`bloom_gallery` 3F/Lv13 -> `triptych_monolith` 4F/Lv15 -> `polarized_prism` 5F/Lv17),
 * enforcing Outpost III authorization, sequential zone unlock, and resuming from any saved extraction floor checkpoint.
 */
export function deploySector3Zone(
  sim: Sim,
  zoneId: Sector3ZoneIdContract,
  options: DeploySector3ZoneOptions = {},
): DeploySector3ZoneResult {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const ops3 = requireSector3Ops();
  const s2 = liveSector2States.get(s.world);
  if (!s3.progress.outpost3Authorized && s2?.progress.canAccessOutpost3) {
    setSector3Progress(s, s3, ops3.authorizeOutpost3(s3.progress));
    s3.dirty = true;
  }
  const r = run(s.world);
  const clock = must(s.world.get(Clock));
  const spec = ops3.getZoneSpec(zoneId);
  const levelOpts = {
    dynamicScaling: options.dynamicScaling,
    playerLevel: options.playerLevel ?? r.level,
  };
  const zoneLevel = ops3.resolveZoneLevel(zoneId, levelOpts);
  const bossLevel = ops3.resolveBossLevel(zoneId, levelOpts);

  if (r.flow !== 'playing') {
    return {
      ok: false,
      reason: 'player_dead',
      zoneId,
      currentFloor: 0,
      totalFloors: spec.floors,
      zoneLevel,
      bossLevel,
      bossId: spec.bossId,
      bossName: spec.bossName,
      floorSeed: 0,
      descent: s3.descent,
      progress: s3.progress,
    };
  }

  if (!ops3.isZoneUnlocked(s3.progress, zoneId)) {
    return {
      ok: false,
      reason: s3.progress.outpost3Authorized ? 'zone_locked' : 'outpost3_locked',
      zoneId,
      currentFloor: 0,
      totalFloors: spec.floors,
      zoneLevel,
      bossLevel,
      bossId: spec.bossId,
      bossName: spec.bossName,
      floorSeed: 0,
      descent: s3.descent,
      progress: s3.progress,
    };
  }

  const rawFloor = options.floorIndex ?? ops3.getFloorCheckpoint(s3.progress, zoneId);
  const resumeFloor = Number.isFinite(rawFloor)
    ? Math.max(1, Math.min(spec.floors, Math.floor(rawFloor)))
    : 1;
  const zoneSeed = deriveSeed(clock.seed, `sector3:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector3Progress(s, s3, ops3.markZoneInProgress(s3.progress, zoneId).state);
  s3.dirty = true;
  s3.transitioningSector3 = true;
  s3.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, spec.floors, zoneId);
  s3.pendingZoneLevel = zoneLevel;
  try {
    enterLevel(s, buildLevel('foundry', floorSeed, resumeFloor), 'foundry', resumeFloor);
  } finally {
    s3.transitioningSector3 = false;
    s3.pendingDifficultyProfile = null;
    s3.pendingZoneLevel = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);

  s3.activeZoneId = zoneId;
  s3.zoneLevel = zoneLevel;
  s3.bossLevel = bossLevel;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];
  s3.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed,
    totalFloors: spec.floors,
    initialFloor: resumeFloor,
    hostiles,
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
    telegraphSteps: options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS,
  });

  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    currentFloor: resumeFloor,
    totalFloors: spec.floors,
    zoneLevel,
    bossLevel,
    bossId: spec.bossId,
    bossName: spec.bossName,
    floorSeed,
    descent: s3.descent,
    progress: s3.progress,
  };
}

/**
 * Advances one-way through an open Descent Gate to the next sequential floor of the active
 * Sector 3 zone, sealing the previous floor and spawning escalated enemies.
 */
export function descendSector3Floor(sim: Sim): DescendSector3FloorResult {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const descent = s3.descent;
  const zoneId = s3.activeZoneId;

  if (!descent || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      fromFloor: 0,
      toFloor: 0,
      totalFloors: 0,
      floorSeed: 0,
      events: [],
      descent: null,
    };
  }

  if (descent.currentFloor >= descent.totalFloors) {
    return {
      ok: false,
      reason: 'already_on_final_floor',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  if (!descent.descentGateOpen) {
    return {
      ok: false,
      reason: 'descent_gate_locked',
      zoneId,
      fromFloor: descent.currentFloor,
      toFloor: descent.currentFloor,
      totalFloors: descent.totalFloors,
      floorSeed: descent.currentFloorSeed,
      events: [],
      descent,
    };
  }

  const fromFloor = descent.currentFloor;
  const toFloor = fromFloor + 1;
  const floorSeed = deriveFloorSeed(descent.zoneSeed, toFloor);

  s3.transitioningSector3 = true;
  s3.pendingDifficultyProfile = computeFloorDifficultyProfile(toFloor, descent.totalFloors, zoneId);
  s3.pendingZoneLevel = s3.zoneLevel;
  try {
    enterLevel(s, buildLevel('foundry', floorSeed, toFloor), 'foundry', toFloor);
  } finally {
    s3.transitioningSector3 = false;
    s3.pendingDifficultyProfile = null;
    s3.pendingZoneLevel = null;
  }

  const pe = s.player;
  const pPos = pe ? must(pe.get(Position)) : s.level.start;
  const hostiles = collectLiveHostiles(s);
  const walkableTiles = getCachedWalkableTiles(s);
  const events = descendToNextFloor(descent, hostiles, {
    playerPos: { x: pPos.x, z: pPos.z },
    walkableTiles,
  });

  s3.bossEntity = null;
  s3.lastDescentEvents = [...events];
  const rr = run(s.world);
  rr.exitOpen = false;
  s.world.set(Run, rr);

  return {
    ok: true,
    zoneId,
    fromFloor,
    toFloor,
    totalFloors: descent.totalFloors,
    floorSeed,
    events,
    descent,
  };
}

/** Enforces strict one-way descent in Sector 3 by rejecting any attempt to backtrack to an earlier floor. */
export function attemptSector3Backtrack(sim: Sim, targetFloor: number): BacktrackAttemptResult {
  const s3 = ensureSector3State(sim);
  if (!s3.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(s3.descent, targetFloor);
}

/**
 * Extracts from the active Sector 3 zone back to Outpost III (`hub_gallery`), saving the player's
 * current floor as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector3Zone(sim: Sim): ExtractSector3ZoneResult {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const zoneId = s3.activeZoneId;
  const descent = s3.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s3.progress,
    };
  }

  const ops3 = requireSector3Ops();
  setSector3Progress(s, s3, ops3.saveFloorCheckpoint(s3.progress, zoneId, descent.currentFloor));
  s3.dirty = true;
  const savedFloor = ops3.getFloorCheckpoint(s3.progress, zoneId);

  s3.activeZoneId = null;
  s3.descent = null;
  s3.zoneLevel = null;
  s3.bossLevel = null;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];

  loadLevel(s, 'hub', resolveHubDepth(requireSector2Ops().outpost3HubId, 2));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s3.progress,
  };
}

/** Records Outpost III Sector 03 transit authorization sign-off on `sim`. */
export function authorizeSector3GalleryTransit(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeGalleryTransit(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Records completion of the Outpost III Optic Telemetry Seal on `sim`. */
export function signSector3GalleryTelemetrySeal(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().signGalleryTelemetrySeal(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Applies pre-exit Outpost IV authorization flags on `sim`. */
export function authorizeSector3Outpost4Exit(
  sim: Sim,
  options: {
    readonly galleryTransitAuthorized?: boolean;
    readonly galleryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeOutpost4Exit(s3.progress, {
    galleryTransitAuthorized: options.galleryTransitAuthorized,
    galleryTelemetrySealSigned: options.galleryTelemetrySealSigned,
    tick,
  });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Completes the Outpost III pre-exit briefing, transitioning Outpost IV to `'authorized_open'` once all 3 Sector 3 zones clear. */
export function completeSector3PreExitBriefing(sim: Sim): AuthorizeOutpost4ResultContract {
  return authorizeSector3Outpost4Exit(sim);
}

/** Checks whether Outpost IV (`hub_bleach`) is currently unlocked for transit. */
export function canTravelToOutpost4(sim: Sim): Sector3HubTravelCheckResultContract {
  const ops3 = requireSector3Ops();
  return ops3.canTravelToHub(ensureSector3State(sim).progress, ops3.outpost4HubId);
}

/** Attempts to travel from Sector 3 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, etc.). */
export function travelToSector3Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector3HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const ops3 = requireSector3Ops();
  const check = ops3.canTravelToHub(s3.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s3.activeZoneId && s3.descent) {
    setSector3Progress(
      s,
      s3,
      ops3.saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
    );
    s3.dirty = true;
  }
  s3.activeZoneId = null;
  s3.descent = null;
  s3.zoneLevel = null;
  s3.bossLevel = null;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 2);
  loadLevel(s, 'hub', targetDepth);
  return check;
}

/**
 * Advances live Sector 3 floor descent, hostile clearance, 120-step final-floor boss summon,
 * live Zone Boss spawning & defeat detection, and death checkpoint reset inside `step()`.
 */
export function sector3Step(sim: SimInternal): void {
  const s3 = liveSector3States.get(sim.world);
  if (!s3?.activeZoneId || !s3.descent) return;

  const ops3 = requireSector3Ops();
  const r = run(sim.world);
  if (r.flow === 'dead') {
    const resetProgress = ops3.resetFloorCheckpointOnDeath(s3.progress, s3.activeZoneId);
    if (resetProgress !== s3.progress) {
      setSector3Progress(sim, s3, resetProgress);
      s3.dirty = true;
    }
    return;
  }

  const descent = s3.descent;
  const zoneId = s3.activeZoneId;
  const clock = must(sim.world.get(Clock));
  const pe = sim.player;
  const pPos = pe ? must(pe.get(Position)) : sim.level.start;
  const playerPos = { x: pPos.x, z: pPos.z };
  const walkableTiles = getCachedWalkableTiles(sim);

  const prevBossState = descent.activeClearance.bossState;
  const newlyDefeatedIds: (number | string)[] = [];
  for (const h of descent.activeClearance.hostiles) {
    if (!h.alive) continue;
    const entity = h.id as Entity;
    const alive = sim.world.has(entity) && entity.has(Enemy) && (entity.get(Health)?.hp ?? 0) > 0;
    if (!alive) {
      newlyDefeatedIds.push(h.id);
    } else {
      const ep = entity.get(Position);
      if (ep) {
        h.x = ep.x;
        h.z = ep.z;
      }
    }
  }

  const stepEvents: SectorFloorDescentEvent[] = [];
  for (const id of newlyDefeatedIds) {
    const evs = onFloorHostileDefeated(descent, id, playerPos, walkableTiles);
    for (const ev of evs) stepEvents.push(ev);
  }

  const enteredTelegraphFromDefeat =
    prevBossState === 'dormant' && descent.activeClearance.bossState === 'telegraphing';
  if (enteredTelegraphFromDefeat) {
    descent.tick += 1;
    descent.activeClearance.tick += 1;
  } else {
    const evs = stepSectorFloorDescent(descent, 1);
    for (const ev of evs) stepEvents.push(ev);
  }

  if (descent.floorStatus === 'boss_active' && s3.bossEntity === null) {
    const spawnTile = descent.activeClearance.bossSpawnTile ?? {
      x: sim.level.exit.x,
      z: sim.level.exit.z,
    };
    const eco = TILESET_ECOLOGIES[zoneId];
    const bossSpec = eco?.boss;
    const bossLevel = s3.bossLevel ?? ops3.resolveBossLevel(zoneId);
    const angle = Math.atan2(playerPos.x - spawnTile.x, playerPos.z - spawnTile.z);
    s3.bossEntity = spawnEnemy(sim, bossSpec?.baseKind ?? 'understudy', spawnTile.x, spawnTile.z, {
      pack: 9999,
      elite: false,
      level: bossLevel,
      awake: true,
      guard: false,
      hpMult: bossSpec?.hpMult,
      angle,
    });
  }

  if (descent.floorStatus === 'boss_active' && s3.bossEntity !== null) {
    const bossAlive =
      sim.world.has(s3.bossEntity) && s3.bossEntity.has(Enemy) && (s3.bossEntity.get(Health)?.hp ?? 0) > 0;
    if (!bossAlive) {
      const bossDefeatEvents = onFinalFloorBossDefeated(descent);
      for (const ev of bossDefeatEvents) stepEvents.push(ev);
      const payout = descent.activeClearance.bossLootPayout;
      if (bossDefeatEvents.length > 0 && payout) {
        const inv = inventory(sim.world);
        inv.currencies.scrip += payout.scrip;
        inv.currencies.tape += payout.tape;
        inv.currencies.redactions += payout.redactions;
      }
      const syncRes = ops3.syncZoneFromSectorClearance(s3.progress, {
        zoneId,
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: clock.tick,
      });
      setSector3Progress(sim, s3, syncRes.state);
      s3.dirty = true;
      if (syncRes.cleared) {
        const r2 = run(sim.world);
        r2.sectorsCleared += 1;
        sim.world.set(Run, r2);
      }
    }
  }

  s3.lastDescentEvents = stepEvents;

  const rr = run(sim.world);
  const isFinalFloor = descent.currentFloor === descent.totalFloors;
  const shouldExitOpen = isFinalFloor ? descent.extractionGateOpen : descent.descentGateOpen;
  if (rr.exitOpen !== shouldExitOpen) {
    rr.exitOpen = shouldExitOpen;
    sim.world.set(Run, rr);
    if (shouldExitOpen) {
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

registerSectorStepHandler('sector1', (sim) => sector1Step(sim as SimInternal));
registerSectorStepHandler('sector2', (sim) => sector2Step(sim as SimInternal));
registerSectorStepHandler('sector3', (sim) => sector3Step(sim as SimInternal));
