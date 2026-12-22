import type { Entity } from 'koota';
import type { SceneId } from '../actions';
import type {
  Sector2OverviewContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
  Sector2ZoneBossIdContract,
  Sector2ZoneIdContract,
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
} from '../content/registry';
import { linear, rounded } from '../curves';
import { restock, restockContext, unlockOutpostsForSector } from '../economy';
import { speciesById } from '../enemies/tilesets';
import {
  conditionalStats,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  itemEffects,
  STAT_KEYS,
  type Stats,
  sheet,
} from '../items';
import type { Level } from '../level';
import { buildLevel } from '../level';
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
import { isGalleryZoneId } from '../zones/galleryArena';
import { beginCampaignFloor } from './campaignXp';
import { syncChassisProfileStats } from './chassisProfiles';
import { spawnEnemy } from './combat';
import { addStats, emit, inventory, must, run, type SimInternal } from './internal';
import { clearPassingEffects } from './playerRecovery';
import {
  advancePrologue,
  createPrologueState,
  getPrologueHudPrompt,
  isZone1UnlockedByPrologue,
  type PrologueEvent,
  type PrologueHudPrompt,
  type PrologueState,
} from './prologueOnboarding';
import {
  inActivePrologue,
  prologueDropHeld,
  prologueStep,
  resumedPrologueState,
  spawnPrologueDrop,
} from './prologueStep';
import { spawnProps } from './props';
import { createProvingBay, resolveProvingBayCenter } from './provingBay';
import { addFriction, maxHpFor, xpForLevel } from './rating';
import {
  type HostileTrackingInput,
  type WalkableTileCandidate,
  walkableTilesFromNavGrid,
} from './sectorClearance';
import type {
  FloorDifficultyProfile,
  Sector1PacingProfile,
  SectorFloorDescentEvent,
  SectorFloorDescentHudSnapshot,
  SectorFloorDescentState,
} from './sectorFloorDescent';
import {
  canTravelToHub,
  createSectorProgressState,
  OUTPOST_2_HUB_ID,
  type Sector1Overview,
  type Sector1ZoneId,
  type SectorProgressState,
} from './sectorProgress';
import { cancelActiveSkill, type EquippedItemsMap, getSkillLoadout, syncGrantedSkills } from './skills';
import {
  getPassiveSkillsState,
  type PassiveGrantItemLike,
  recomputePassiveUnlocks,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from './survivalPassives';

export const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];

export function resolveHubDepth(hubId: string, fallback = 0): number {
  ensureDefaultSectorsRegistered();
  const hub = getHubModule(hubId);
  return hub ? Math.max(0, hub.hubIndex - 1) : fallback;
}

export function resolveHubIdForDepth(depth: number, fallback: string): string {
  ensureDefaultSectorsRegistered();
  const match = listHubModules().find((h) => h.hubIndex === depth + 1);
  return match?.id ?? fallback;
}

export function requireSector2Ops(): Sector2ProgressionOps {
  const ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!ops) {
    throw new Error('Sector 2 progression ops are not registered.');
  }
  return ops;
}

export function requireSector3Ops(): Sector3ProgressionOps {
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

export interface LiveSector1State {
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

export interface LiveSector2State {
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

export interface LiveSector3State {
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
  /** Debug and test entry: deploy without the earlier zones being cleared. */
  readonly ignoreZoneLocks?: boolean;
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

export const liveSector1States = new WeakMap<object, LiveSector1State>();
export const liveSector2States = new WeakMap<object, LiveSector2State>();
export const liveSector3States = new WeakMap<object, LiveSector3State>();
const cachedLevelWalkableTiles = new WeakMap<object, WalkableTileCandidate[]>();

export function getCachedWalkableTiles(sim: SimInternal): WalkableTileCandidate[] {
  let cached = cachedLevelWalkableTiles.get(sim.level);
  if (!cached) {
    cached = walkableTilesFromNavGrid(sim.nav);
    cachedLevelWalkableTiles.set(sim.level, cached);
  }
  return cached;
}

export function recordLoreId(state: LiveSector1State, loreId: string): void {
  if (loreId && !state.unlockedLoreIds.includes(loreId)) {
    state.unlockedLoreIds.push(loreId);
    state.dirty = true;
  }
}

export function setSector1Progress(sim: Sim, state: LiveSector1State, next: SectorProgressState): void {
  state.progress = next;
  (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress = next;
}

export function ensureSector1State(sim: Sim): LiveSector1State {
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

export function setSector2Progress(sim: Sim, state: LiveSector2State, next: Sector2ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
}

export function ensureSector2State(sim: Sim): LiveSector2State {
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

export function setSector3Progress(sim: Sim, state: LiveSector3State, next: Sector3ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
}

export function ensureSector3State(sim: Sim): LiveSector3State {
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
  internal.rarityPacing = undefined;
  refreshStats(internal);
  const pe = internal.player;
  const h = pe?.get(Health);
  if (pe && h) pe.set(Health, { hp: h.max, max: h.max });

  enterPrologueCorridor(internal, seed);
}

function enterPrologueCorridor(sim: SimInternal, seed?: number): void {
  const prologueZone = requirePrologueZone();
  if (!prologueZone.buildLevel) {
    throw new Error("Prologue zone module 'zone0_prologue' does not implement buildLevel().");
  }
  const corridor = prologueZone.buildLevel(seed ?? prologueZone.defaultSeed ?? 104) as Level;
  enterLevel(sim, corridor, 'tenement', 0);
}

/** Puts the player back at the corridor start after death or a reload; hostiles return only while the drop is not held. */
export function resumePrologue(sim: SimInternal): void {
  const state = resumedPrologueState(sim, getPrologueState(sim));
  sim.prologue = state;
  enterPrologueCorridor(sim);
  if (prologueDropHeld(sim, state) === 'none') return;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  sim.enemyExtra.clear();
  sim.guards = 0;
}

/** Runs the live prologue rules for this step (guaranteed drop, equip check, exit). */
export function stepPrologue(sim: SimInternal): void {
  prologueStep(sim, () => {
    const zone = requirePrologueZone();
    if (!zone.createGuaranteedDrop || !zone.guaranteedDropPoint) {
      throw new Error("Prologue zone module 'zone0_prologue' does not define its guaranteed drop.");
    }
    const item = zone.createGuaranteedDrop(inventory(sim.world).nextId++) as Item;
    const at = zone.guaranteedDropPoint();
    spawnPrologueDrop(sim, item, at.x, at.z);
    return item.id;
  });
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

export function isFinaleBossDefeated(sim: Sim): boolean {
  return Boolean((sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated);
}

/** Sims whose story has reached an ending. The story's own save remembers it, so this is told anew after loading. */
const storyOver = new WeakSet<Sim>();

export function recordStoryOver(sim: Sim): void {
  storyOver.add(sim);
}

/** Lv 30 freeroam in all Sectors: after every ending, whether the last boss was defeated or refused. */
export function isPostFinaleFreeroam(sim: Sim): boolean {
  return isFinaleBossDefeated(sim) || storyOver.has(sim);
}

/** Level of a scene's enemies: the player's level after the finale, before it the given `baseLevel` (1 to 30). */
export function getCampaignZoneEffectiveLevel(sim: Sim, baseLevel: number): number {
  if (isPostFinaleFreeroam(sim)) {
    return run(sim.world).level;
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
  syncChassisProfileStats(sim);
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
    // Changing equipment never heals an injured player (spec level-persistence
    // "Equipping does not heal"), while a full-health player stays at full health when
    // retention raises the maximum (spec rulebook "Health rises with retention").
    const hp = h.hp > 0 ? (h.hp >= h.max && max > h.max ? max : Math.min(max, Math.max(1, h.hp))) : 0;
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
  if (scene === 'hub' && depth > r.outpost) {
    r.outpost = Math.min(4, depth);
    world.set(Run, r);
  }
  const clockSeed = must(world.get(Clock)).seed;
  sim.provingBay =
    scene === 'hub' ? createProvingBay({ seed: clockSeed, center: resolveProvingBayCenter(built) }) : null;
  sim.fieldEncounters = scene === 'tenement' ? createFieldEncountersSim(built.seed) : null;
  if (sim.shiftIntro && !sim.shiftIntro.complete) {
    sim.shiftIntro = advanceShiftIntro(sim.shiftIntro, scene === 'hub' ? 'arrived' : 'entered_gate');
  }
  if (scene === 'hub' && depth === 2) built.tilesetId = 'hub_gallery';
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
  // Gallery zones are built on the foundry layout but are not Sector II ground.
  if (scene === 'foundry' && !isGalleryZoneId(built.tilesetId)) {
    const rawZone = s2.pendingZoneId ?? built.zoneId ?? built.tilesetId;
    resolvedFoundryZone =
      rawZone === 'sodium_lightbox' || rawZone === 'ferrofluid_forge' || rawZone === 'amber_dew'
        ? rawZone
        : (FOUNDRY_ZONES[Math.abs(built.seed) % FOUNDRY_ZONES.length] ?? 'sodium_lightbox');
    built.zoneId = built.zoneId ?? resolvedFoundryZone;
    built.tilesetId = built.tilesetId ?? resolvedFoundryZone;
    if (sim.act2Hazards) {
      requireSector2Ops().transitionAct2Zone(sim, resolvedFoundryZone, built.seed);
    }
    if (sim.outpostServices && !options?.skipOutpostUnlock) {
      unlockOutpostsForSector(sim.outpostServices, 2);
    }
  } else if (sim.act2Hazards) {
    const ops2 = requireSector2Ops();
    ops2.transitionAct2Zone(sim, 'hub_foundry', built.seed);
    ops2.resetAct2HazardExposure(sim);
  }
  if (
    !options?.skipOutpostUnlock &&
    sim.outpostServices &&
    ((scene === 'hub' && depth >= 1) || r.outpost >= 1 || s1.progress.outpost2GateState === 'authorized_open')
  ) {
    const unlockedSector = Math.min(5, Math.max(2, scene === 'hub' ? depth + 1 : 2, r.outpost + 1)) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    unlockOutpostsForSector(sim.outpostServices, unlockedSector);
  }

  const roomKind = new Map(sim.level.rooms.map((room) => [room.id, room.kind]));
  const placed: { entity: Entity; elite: boolean }[] = [];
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
      damageMult: profile?.enemyDamageMult,
      pack: s.pack,
      elite: s.elite,
      level,
      guard: transitioningZone ? false : kind === 'elite' || kind === 'boss',
      angle: sim.rng.spawn.range(-Math.PI, Math.PI),
    });
    placed.push({ entity: e, elite: s.elite });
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

  if (profile) {
    const zoneId = s1.transitioningSector1
      ? (profile as Partial<Sector1PacingProfile>).zoneId
      : (resolvedFoundryZone ?? built.tilesetId);
    beginCampaignFloor(sim, {
      zoneId: zoneId ?? '',
      floor: profile.floorIndex,
      totalFloors: profile.totalFloors,
      layout: scene === 'tenement' ? 'tenement' : 'foundry',
      placed,
    });
  }

  r.scene = scene;
  r.depth = depth;
  r.nearStation = '';
  r.nearStationIndex = -1;
  r.exitOpen = transitioningZone || inActivePrologue(sim) ? false : scene !== 'hub' && sim.guards === 0;
  if (scene === 'stacks') r.bestDepth = Math.max(r.bestDepth, depth);
  world.set(Run, r);

  sim.events.unshift({ type: 'level', scene, depth });
  sim.traveled = true;
  cancelActiveSkill(getSkillLoadout(sim));
  if (r.exitOpen) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });

  if (scene === 'hub') {
    const inv = inventory(world);
    restock(sim.rng.loot, vendorStock(sim), inv, restockContext(r, restockLevel(sim)));
    inv.stims = Math.max(inv.stims, STIM.minAfterHub);
    clearPassingEffects(sim);
    refreshStats(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: h.max, max: h.max });
  }
}

/** Leaving a sector: Friction for an empty one, sectorsCleared through the exit. */
export function leaveSector(sim: SimInternal, viaExit: boolean): void {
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
export function hubSector(r: { outpost: number }): number {
  return Math.min(4, Math.max(0, r.outpost));
}

/** Outpost an old save had opened, when every exit still counted as progress. */
export function legacyOutpost(r: { sectorsCleared: number; bestDepth: number }): number {
  return Math.min(4, Math.max(r.sectorsCleared, r.bestDepth));
}

/** Outpost II opens when Sector I is complete and signed off, and stays open once reached. */
export function isOutpost2Open(sim: Sim): boolean {
  const s1 = ensureSector1State(sim);
  return run(sim.world).outpost >= 1 || canTravelToHub(s1.progress, OUTPOST_2_HUB_ID).allowed;
}

/** Where a sector's open exit leads. */
export function nextStop(scene: SceneId, depth: number): { scene: SceneId; depth: number } {
  if (scene === 'tenement') return { scene: 'foundry', depth: 0 };
  if (scene === 'stacks') return { scene: 'stacks', depth: depth + 1 };
  return { scene: 'hub', depth: 0 };
}

export function collectLiveHostiles(sim: SimInternal): HostileTrackingInput[] {
  const hostiles: HostileTrackingInput[] = [];
  for (const e of sim.world.query(Enemy, Position)) {
    const pos = must(e.get(Position));
    hostiles.push({ id: e as number, x: pos.x, z: pos.z, alive: true });
  }
  return hostiles;
}
