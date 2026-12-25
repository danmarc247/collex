/**
 * Pure simulation system for Sector Clearance Gauge, Straggler Minimap Pings,
 * Full-Map-Emptied Local Boss Summoning, and Exit Gate Locking.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 * All timers and telegraphs advance deterministically in 1/60 s simulation steps.
 */

import { hexToWorld } from '../core';
import {
  BOSS_SPAWN_MIN_DISTANCE_M,
  type BossSpawnSelection,
  selectBossSpawnTile,
  type WalkableTileCandidate,
  type WorldPoint,
} from './bossSpawnTile';

export type { BossSpawnSelection, WalkableTileCandidate, WorldPoint };
export { BOSS_SPAWN_MIN_DISTANCE_M, selectBossSpawnTile };

export const SECTOR_CLEARANCE_TICK_HZ = 60;
export const SECTOR_CLEARANCE_STEP_SECONDS = 1 / SECTOR_CLEARANCE_TICK_HZ;

/** 2 seconds at 60 Hz simulation steps. */
export const BOSS_SUMMON_TELEGRAPH_STEPS = 120;

/** Straggler minimap telemetry reveals exact coordinates for 1..5 remaining hostiles. */
export const STRAGGLER_PING_MIN_HOSTILES = 1;
export const STRAGGLER_PING_MAX_HOSTILES = 5;

/** Floor telegraph beacon radius in metres during the 2-second summon countdown. */
export const BOSS_TELEGRAPH_BEACON_RADIUS_M = 2.2;

export const BOSS_SUMMON_ALERT_TEXT = 'SECTOR EMPTIED — LOCAL BOSS INBOUND';
export const BOSS_SUMMON_FOLEY_CUE = 'sector_boss_summon_alarm';

export type LocalBossState = 'dormant' | 'telegraphing' | 'boss_active' | 'defeated';

export type ClearanceHudMode = 'clearance' | 'telegraph' | 'boss_banner' | 'exit_unlocked';

export interface HostileTrackingInput {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
  readonly alive?: boolean;
}

export interface TrackedHostile {
  readonly id: number | string;
  x: number;
  z: number;
  alive: boolean;
}

export interface StragglerPing {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
}

export interface BossTelegraphBeacon {
  readonly x: number;
  readonly z: number;
  readonly radiusM: number;
  readonly remainingSteps: number;
  readonly totalSteps: number;
  readonly progress: number;
}

export interface BossLootPayout {
  readonly guaranteedGearTier: number;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

export const DEFAULT_BOSS_LOOT_PAYOUT: BossLootPayout = {
  guaranteedGearTier: 3,
  scrip: 180,
  tape: 2,
  redactions: 1,
};

export type SectorClearanceEvent =
  | {
      readonly type: 'sectorCleared';
      readonly tick: number;
      readonly initialHostiles: number;
      readonly defeatedHostiles: number;
      readonly telegraphSteps: number;
      readonly spawnTile: BossSpawnSelection;
      readonly hudAlert: string;
      readonly foleyCue: string;
    }
  | {
      readonly type: 'localBossSummoned';
      readonly tick: number;
      readonly spawnTile: BossSpawnSelection;
      readonly hudMode: 'boss_banner';
    }
  | {
      readonly type: 'exitGateUnlocked';
      readonly tick: number;
      readonly exitGateUnlocked: true;
      readonly guaranteedBossLoot: BossLootPayout;
    };

export interface SectorClearanceState {
  tick: number;
  initialHostiles: number;
  defeatedHostiles: number;
  remainingHostiles: number;
  clearancePct: number;
  sectorCleared: boolean;
  bossState: LocalBossState;
  bossSummonTelegraph: number;
  readonly telegraphTotalSteps: number;
  readonly minSpawnDistanceM: number;
  telegraphBeacon: BossTelegraphBeacon | null;
  hudAlert: string | null;
  foleyCue: string | null;
  bossSpawnTile: BossSpawnSelection | null;
  stragglerPingsActive: boolean;
  stragglerPings: StragglerPing[];
  exitGateUnlocked: boolean;
  guaranteedBossLootAwarded: boolean;
  bossLootPayout: BossLootPayout | null;
  hostiles: TrackedHostile[];
  defaultPlayerPos: WorldPoint;
  defaultWalkableTiles: readonly WalkableTileCandidate[];
  events: SectorClearanceEvent[];
}

export interface CreateSectorClearanceOptions {
  readonly initialHostiles?: number;
  readonly hostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
}

export interface OnHostileDefeatedOptions {
  readonly hostileId?: number | string;
  readonly count?: number;
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
}

export interface StepSectorClearanceInput {
  readonly aliveHostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly eventSink?: SectorClearanceEvent[];
}

export interface OnLocalBossDefeatedOptions {
  readonly lootPayout?: BossLootPayout;
}

export interface SectorClearanceHudSnapshot {
  readonly hudMode: ClearanceHudMode;
  readonly clearanceLabel: string;
  readonly clearancePct: number;
  readonly initialHostiles: number;
  readonly defeatedHostiles: number;
  readonly remainingHostiles: number;
  readonly stragglerPingsActive: boolean;
  readonly stragglerPings: readonly StragglerPing[];
  readonly bossState: LocalBossState;
  readonly bossSummonTelegraph: number;
  readonly telegraphAlert: string | null;
  readonly telegraphBeacon: BossTelegraphBeacon | null;
  readonly bossSpawnTile: BossSpawnSelection | null;
  readonly exitGateUnlocked: boolean;
  readonly guaranteedBossLootAwarded: boolean;
}

/** Computes clearance percentage clamped to `0..100` (rounded to 2 decimals). */
export function computeClearancePct(initialHostiles: number, defeatedHostiles: number): number {
  if (initialHostiles <= 0) return 100;
  const clampedDefeated = Math.max(0, Math.min(initialHostiles, defeatedHostiles));
  return Math.round((clampedDefeated / initialHostiles) * 10000) / 100;
}

/** Returns true when remaining hostiles are in the straggler reveal band `[1, 5]`. */
export function shouldRevealStragglerPings(remainingHostiles: number): boolean {
  return remainingHostiles >= STRAGGLER_PING_MIN_HOSTILES && remainingHostiles <= STRAGGLER_PING_MAX_HOSTILES;
}

/** Converts a hex nav grid (`w`, `h`, `walk` flags) into world-space walkable tile candidates. */
export function walkableTilesFromNavGrid(nav: {
  readonly w: number;
  readonly h: number;
  readonly walk: Uint8Array | readonly number[];
}): WalkableTileCandidate[] {
  const tiles: WalkableTileCandidate[] = [];
  for (let row = 0; row < nav.h; row++) {
    for (let col = 0; col < nav.w; col++) {
      if (nav.walk[row * nav.w + col] !== 1) continue;
      const world = hexToWorld(col, row);
      tiles.push({ x: world.x, z: world.z, col, row, walkable: true });
    }
  }
  return tiles;
}

const hostileIndex = new WeakMap<
  SectorClearanceState,
  { list: TrackedHostile[]; len: number; map: Map<number | string, TrackedHostile> }
>();

/** O(1) lookup for a tracked hostile by id, automatically rebuilding if `state.hostiles` changed. */
export function findTrackedHostile(
  state: SectorClearanceState,
  id: number | string,
): TrackedHostile | undefined {
  const list = state.hostiles;
  let entry = hostileIndex.get(state);
  if (!entry || entry.list !== list || entry.len !== list.length) {
    const map = new Map<number | string, TrackedHostile>();
    for (let i = 0; i < list.length; i++) {
      const h = list[i] as TrackedHostile;
      if (!map.has(h.id)) map.set(h.id, h);
    }
    entry = { list, len: list.length, map };
    hostileIndex.set(state, entry);
  }
  return entry.map.get(id);
}

function refreshClearanceTelemetry(state: SectorClearanceState): void {
  state.remainingHostiles = Math.max(0, state.initialHostiles - state.defeatedHostiles);
  state.clearancePct = computeClearancePct(state.initialHostiles, state.defeatedHostiles);
  state.stragglerPingsActive = shouldRevealStragglerPings(state.remainingHostiles);
  state.stragglerPings = state.stragglerPingsActive
    ? state.hostiles.filter((h) => h.alive).map((h) => ({ id: h.id, x: h.x, z: h.z }))
    : [];
}

function enterBossTelegraph(
  state: SectorClearanceState,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): SectorClearanceEvent {
  const origin = playerPos ?? state.defaultPlayerPos;
  const tiles = walkableTiles ?? state.defaultWalkableTiles;
  const spawnTile = selectBossSpawnTile(tiles, origin, state.minSpawnDistanceM);

  state.sectorCleared = true;
  state.bossState = 'telegraphing';
  state.bossSummonTelegraph = state.telegraphTotalSteps;
  state.bossSpawnTile = spawnTile;
  state.hudAlert = BOSS_SUMMON_ALERT_TEXT;
  state.foleyCue = BOSS_SUMMON_FOLEY_CUE;
  state.telegraphBeacon = {
    x: spawnTile.x,
    z: spawnTile.z,
    radiusM: BOSS_TELEGRAPH_BEACON_RADIUS_M,
    remainingSteps: state.telegraphTotalSteps,
    totalSteps: state.telegraphTotalSteps,
    progress: 0,
  };

  const ev: SectorClearanceEvent = {
    type: 'sectorCleared',
    tick: state.tick,
    initialHostiles: state.initialHostiles,
    defeatedHostiles: state.defeatedHostiles,
    telegraphSteps: state.telegraphTotalSteps,
    spawnTile,
    hudAlert: BOSS_SUMMON_ALERT_TEXT,
    foleyCue: BOSS_SUMMON_FOLEY_CUE,
  };
  state.events.push(ev);
  return ev;
}

/**
 * Creates a fresh deterministic sector clearance state on sector boot.
 * Guarantees zero pre-spawned local boss (`bossState === 'dormant'`) and
 * locked extraction gate (`exitGateUnlocked === false`).
 */
export function createSectorClearanceState(options: CreateSectorClearanceOptions = {}): SectorClearanceState {
  const trackedHostiles: TrackedHostile[] = (options.hostiles ?? []).map((h) => ({
    id: h.id,
    x: h.x,
    z: h.z,
    alive: h.alive !== false,
  }));

  const rawInitial =
    options.initialHostiles !== undefined
      ? Math.max(0, Math.floor(options.initialHostiles))
      : trackedHostiles.length;

  const initialHostiles = Math.max(rawInitial, trackedHostiles.length);
  const aliveTrackedCount = trackedHostiles.filter((h) => h.alive).length;
  const initialDefeated = trackedHostiles.length > 0 ? Math.max(0, initialHostiles - aliveTrackedCount) : 0;

  const telegraphTotalSteps = Math.max(1, Math.floor(options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS));
  const minSpawnDistanceM = options.minSpawnDistanceM ?? BOSS_SPAWN_MIN_DISTANCE_M;

  const state: SectorClearanceState = {
    tick: 0,
    initialHostiles,
    defeatedHostiles: initialDefeated,
    remainingHostiles: Math.max(0, initialHostiles - initialDefeated),
    clearancePct: computeClearancePct(initialHostiles, initialDefeated),
    sectorCleared: false,
    bossState: 'dormant',
    bossSummonTelegraph: 0,
    telegraphTotalSteps,
    minSpawnDistanceM,
    telegraphBeacon: null,
    hudAlert: null,
    foleyCue: null,
    bossSpawnTile: null,
    stragglerPingsActive: false,
    stragglerPings: [],
    exitGateUnlocked: false,
    guaranteedBossLootAwarded: false,
    bossLootPayout: null,
    hostiles: trackedHostiles,
    defaultPlayerPos: options.playerPos ? { x: options.playerPos.x, z: options.playerPos.z } : { x: 0, z: 0 },
    defaultWalkableTiles: options.walkableTiles ?? [],
    events: [],
  };

  refreshClearanceTelemetry(state);
  return state;
}

/**
 * Records one (or more) hostile defeats in simulation and updates clearance telemetry.
 * When `remainingHostiles` reaches 0 while `bossState === 'dormant'`, emits `sectorCleared`
 * and immediately enters the 120-step `telegraphing` phase.
 */
export function onHostileDefeated(
  state: SectorClearanceState,
  options: OnHostileDefeatedOptions = {},
): readonly SectorClearanceEvent[] {
  const emitted: SectorClearanceEvent[] = [];
  if (options.playerPos) state.defaultPlayerPos = { x: options.playerPos.x, z: options.playerPos.z };
  if (options.walkableTiles) state.defaultWalkableTiles = options.walkableTiles;

  if (options.hostileId !== undefined) {
    const target = findTrackedHostile(state, options.hostileId);
    if (target) {
      if (!target.alive) return emitted;
      target.alive = false;
    }
    state.defeatedHostiles = Math.min(state.initialHostiles, state.defeatedHostiles + 1);
  } else {
    const delta = Math.max(0, Math.floor(options.count ?? 1));
    state.defeatedHostiles = Math.min(state.initialHostiles, state.defeatedHostiles + delta);
    let remainingToKill = delta;
    for (const h of state.hostiles) {
      if (remainingToKill <= 0) break;
      if (h.alive) {
        h.alive = false;
        remainingToKill--;
      }
    }
  }

  refreshClearanceTelemetry(state);

  if (state.remainingHostiles === 0 && state.bossState === 'dormant') {
    emitted.push(enterBossTelegraph(state, options.playerPos, options.walkableTiles));
  }

  return emitted;
}

/**
 * Advances sector clearance and boss summon telegraph state by one fixed 1/60 s simulation step.
 * Clears `state.events` at the start of the step and returns the events emitted during this step.
 */
export function stepSectorClearance(
  state: SectorClearanceState,
  input: StepSectorClearanceInput = {},
): readonly SectorClearanceEvent[] {
  state.events.length = 0;
  state.tick += 1;

  if (input.playerPos) state.defaultPlayerPos = { x: input.playerPos.x, z: input.playerPos.z };
  if (input.walkableTiles) state.defaultWalkableTiles = input.walkableTiles;

  if (input.aliveHostiles !== undefined) {
    const aliveList = input.aliveHostiles.filter((h) => h.alive !== false);
    state.hostiles = aliveList.map((h) => ({ id: h.id, x: h.x, z: h.z, alive: true }));
    const boundedRemaining = Math.min(state.initialHostiles, aliveList.length);
    state.defeatedHostiles = Math.max(0, state.initialHostiles - boundedRemaining);
    refreshClearanceTelemetry(state);
  }

  if (state.bossState === 'dormant') {
    if (state.remainingHostiles === 0) enterBossTelegraph(state, input.playerPos, input.walkableTiles);
  } else if (state.bossState === 'telegraphing') {
    if (state.bossSummonTelegraph > 0) state.bossSummonTelegraph -= 1;

    if (state.bossSummonTelegraph <= 0) {
      state.bossSummonTelegraph = 0;
      state.bossState = 'boss_active';
      state.telegraphBeacon = null;
      state.hudAlert = null;
      state.foleyCue = null;

      const spawnTile =
        state.bossSpawnTile ??
        selectBossSpawnTile(state.defaultWalkableTiles, state.defaultPlayerPos, state.minSpawnDistanceM);
      state.bossSpawnTile = spawnTile;

      state.events.push({
        type: 'localBossSummoned',
        tick: state.tick,
        spawnTile,
        hudMode: 'boss_banner',
      });
    } else if (state.telegraphBeacon) {
      const elapsed = state.telegraphTotalSteps - state.bossSummonTelegraph;
      state.telegraphBeacon = {
        ...state.telegraphBeacon,
        remainingSteps: state.bossSummonTelegraph,
        progress: Math.min(1, Math.max(0, elapsed / state.telegraphTotalSteps)),
      };
    }
  }

  if (input.eventSink) for (const ev of state.events) input.eventSink.push(ev);

  return state.events;
}

/**
 * Unlocks the sector exit gate and awards guaranteed boss loot when the active local boss is defeated.
 * Keeps `exitGateUnlocked === false` if called before the local boss is active or if already defeated.
 */
export function onLocalBossDefeated(
  state: SectorClearanceState,
  options: OnLocalBossDefeatedOptions = {},
): readonly SectorClearanceEvent[] {
  if (state.bossState !== 'boss_active') {
    return [];
  }

  const lootPayout: BossLootPayout = options.lootPayout ?? { ...DEFAULT_BOSS_LOOT_PAYOUT };
  state.bossState = 'defeated';
  state.exitGateUnlocked = true;
  state.guaranteedBossLootAwarded = true;
  state.bossLootPayout = lootPayout;

  const ev: SectorClearanceEvent = {
    type: 'exitGateUnlocked',
    tick: state.tick,
    exitGateUnlocked: true,
    guaranteedBossLoot: lootPayout,
  };
  state.events.push(ev);
  return [ev];
}

/** Produces a read-only HUD view snapshot from the current clearance state. */
export function getSectorClearanceHudSnapshot(state: SectorClearanceState): SectorClearanceHudSnapshot {
  let hudMode: ClearanceHudMode = 'clearance';
  if (state.bossState === 'telegraphing') hudMode = 'telegraph';
  else if (state.bossState === 'boss_active') hudMode = 'boss_banner';
  else if (state.bossState === 'defeated') hudMode = 'exit_unlocked';

  return {
    hudMode,
    clearanceLabel: `CLEARANCE ${Math.round(state.clearancePct)}%`,
    clearancePct: state.clearancePct,
    initialHostiles: state.initialHostiles,
    defeatedHostiles: state.defeatedHostiles,
    remainingHostiles: state.remainingHostiles,
    stragglerPingsActive: state.stragglerPingsActive,
    stragglerPings: state.stragglerPings.map((p) => ({ ...p })),
    bossState: state.bossState,
    bossSummonTelegraph: state.bossSummonTelegraph,
    telegraphAlert: state.hudAlert,
    telegraphBeacon: state.telegraphBeacon ? { ...state.telegraphBeacon } : null,
    bossSpawnTile: state.bossSpawnTile ? { ...state.bossSpawnTile } : null,
    exitGateUnlocked: state.exitGateUnlocked,
    guaranteedBossLootAwarded: state.guaranteedBossLootAwarded,
  };
}
