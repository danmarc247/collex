/**
 * Pure simulation system for 3–5 sequential one-way sub-levels (floors) per Sector Zone.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 * All floor counts, per-floor seeds, difficulty escalation curves, one-way descent seals,
 * and final-floor boss summon telegraphs advance deterministically in 1/60 s simulation steps.
 */

import { hashString } from '../rng';
import { SECTOR1_PACING, type Sector1PacingBand } from '../tuning';
import {
  BOSS_SUMMON_ALERT_TEXT,
  type BossLootPayout,
  type BossSpawnSelection,
  computeClearancePct,
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
  type HostileTrackingInput,
  type OnLocalBossDefeatedOptions,
  onHostileDefeated,
  onLocalBossDefeated,
  type SectorClearanceEvent,
  type SectorClearanceHudSnapshot,
  type SectorClearanceState,
  shouldRevealStragglerPings,
  stepSectorClearance,
  type WalkableTileCandidate,
  type WorldPoint,
} from './sectorClearance';

export const MIN_SECTOR_FLOORS = 3;
export const MAX_SECTOR_FLOORS = 5;
export const DEFAULT_SECTOR_FLOORS = 4;

export const SECTOR1_FIXED_FLOORS = {
  corroded_noir: SECTOR1_PACING.corroded_noir.floors,
  subdeck_media: SECTOR1_PACING.subdeck_media.floors,
  cyanotype_vault: SECTOR1_PACING.cyanotype_vault.floors,
} as const;

export type Sector1PacingZoneId = keyof typeof SECTOR1_PACING;

export const FLOOR_DESCENT_GATE_ALERT = 'FLOOR CLEARED — DESCENT GATE OPEN (NO BACKTRACK)';
export const FINAL_FLOOR_ALERT = 'FINAL DECK — CLEAR HOSTILES TO SUMMON LOCAL BOSS';
export const FLOOR_DESCENT_FOLEY_CUE = 'sector_floor_descent_gate_open';

export type SectorFloorStatus =
  'clearing' | 'descent_gate_open' | 'boss_telegraphing' | 'boss_active' | 'zone_cleared';

export type FloorTransitionDirection = 'cw' | 'ccw';

export interface FloorDifficultyProfile {
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly packDensityMultiplier: number;
  readonly enemyHpMultiplier: number;
  readonly enemyDamageMult: number;
  readonly bossHpMultiplier: number;
  readonly bossDamageMult: number;
  readonly hazardWeight: number;
  readonly lootTierBonus: number;
}

export interface Sector1PacingProfile extends FloorDifficultyProfile {
  readonly zoneId: string;
  readonly campaignFloorIndex: number;
  readonly pacingBand: Sector1PacingBand;
  readonly isZone3BossFloor: boolean;
}

export type SectorFloorDescentEvent =
  | {
      readonly type: 'floorDescentGateOpened';
      readonly tick: number;
      readonly floorIndex: number;
      readonly nextFloorIndex: number;
      readonly totalFloors: number;
      readonly alert: string;
      readonly foleyCue: string;
    }
  | {
      readonly type: 'floorDescended';
      readonly tick: number;
      readonly fromFloor: number;
      readonly toFloor: number;
      readonly totalFloors: number;
      readonly floorSeed: number;
      readonly tilesetId: string;
      readonly sealedFloors: readonly number[];
      readonly transitionDirection: FloorTransitionDirection;
      readonly difficultyProfile: FloorDifficultyProfile;
    }
  | {
      readonly type: 'finalFloorBossTelegraphStarted';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly alert: string;
      readonly foleyCue: string;
      readonly telegraphSteps: number;
      readonly spawnTile: BossSpawnSelection;
      readonly clearanceEvent: SectorClearanceEvent;
    }
  | {
      readonly type: 'finalFloorBossSummoned';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly spawnTile: BossSpawnSelection;
      readonly clearanceEvent: SectorClearanceEvent;
    }
  | {
      readonly type: 'zoneBossDefeatedAndExtractionUnlocked';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly extractionGateOpen: true;
      readonly guaranteedBossLoot: BossLootPayout | null;
      readonly clearanceEvents: readonly SectorClearanceEvent[];
    };

export interface SectorFloorDescentState {
  readonly zoneId: string;
  readonly tilesetId: string;
  readonly zoneSeed: number;
  readonly totalFloors: number;
  currentFloor: number;
  currentFloorSeed: number;
  sealedFloors: number[];
  floorStatus: SectorFloorStatus;
  descentGateOpen: boolean;
  extractionGateOpen: boolean;
  activeClearance: SectorClearanceState;
  totalHostilesDefeatedAcrossFloors: number;
  tick: number;
  hudAlert: string | null;
  foleyCue: string | null;
  difficultyProfile: FloorDifficultyProfile;
  readonly telegraphSteps: number;
  readonly minSpawnDistanceM: number | undefined;
  events: SectorFloorDescentEvent[];
}

export interface CreateSectorFloorDescentOptions {
  readonly zoneId: string;
  readonly tilesetId?: string;
  readonly zoneSeed: number;
  readonly totalFloors?: number;
  readonly initialFloor?: number;
  readonly initialHostiles?: number;
  readonly hostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
}

export interface DescendToNextFloorOptions {
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
}

export interface BacktrackAttemptResult {
  readonly allowed: boolean;
  readonly targetFloor: number;
  readonly currentFloor: number;
  readonly reason: 'NO_BACKTRACKING_SEALED_FLOOR' | 'FLOOR_NOT_REACHED' | null;
}

export interface SectorFloorDescentHudSnapshot {
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly floorLabel: string;
  readonly statusBanner: string;
  readonly descentGateOpen: boolean;
  readonly extractionGateOpen: boolean;
  readonly sealedFloorsCount: number;
  readonly clearance: SectorClearanceHudSnapshot;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function lerpRange(range: readonly [number, number], progress: number): number {
  return round3(range[0] + (range[1] - range[0]) * progress);
}

function isSector1PacingZoneId(zoneId: string): zoneId is Sector1PacingZoneId {
  return Object.hasOwn(SECTOR1_PACING, zoneId);
}

function clampFloorCount(floors: number): number {
  return Math.max(MIN_SECTOR_FLOORS, Math.min(MAX_SECTOR_FLOORS, Math.floor(floors)));
}

/**
 * Returns fixed floor counts (`3 / 4 / 5`) for Sector 1 zones (`corroded_noir`, `subdeck_media`,
 * `cyanotype_vault`), or deterministically picks 3..5 sequential floors for other zones from
 * `(seed, zoneId)` using a pure 32-bit integer hash, or clamps `overrideFloors` into `[3, 5]`.
 */
export function resolveZoneFloorCount(seed: number, zoneId: string, overrideFloors?: number): number {
  if (overrideFloors !== undefined && Number.isFinite(overrideFloors)) {
    return clampFloorCount(overrideFloors);
  }

  if (Object.hasOwn(SECTOR1_FIXED_FLOORS, zoneId)) {
    return SECTOR1_FIXED_FLOORS[zoneId as keyof typeof SECTOR1_FIXED_FLOORS];
  }

  let h = (seed | 0) ^ hashString(zoneId);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;

  const span = MAX_SECTOR_FLOORS - MIN_SECTOR_FLOORS + 1;
  return MIN_SECTOR_FLOORS + (h % span);
}

/**
 * Deterministically derives a distinct 32-bit unsigned seed for 1-based `floorIndex`
 * from `zoneSeed` so every sub-level generates a distinct layout with the same tileset.
 */
export function deriveFloorSeed(zoneSeed: number, floorIndex: number): number {
  const floor = Math.max(1, Math.floor(floorIndex)) | 0;
  let h = ((zoneSeed | 0) + Math.imul(floor, 0x9e3779b1)) | 0;
  h ^= floor << 16;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Computes the campaign-paced Sector 1 difficulty profile for `(zoneId, floorIndex)`.
 * Uses `SECTOR1_PACING` curves for `corroded_noir` (3 floors), `subdeck_media` (4 floors),
 * and `cyanotype_vault` (5 floors + Zone 3 Boss).
 */
export function computeSector1PacingProfile(
  zoneId: Sector1PacingZoneId | (string & {}),
  floorIndex: number,
  totalFloorsOverride?: number,
): Sector1PacingProfile {
  if (!isSector1PacingZoneId(zoneId)) {
    const safeTotal =
      totalFloorsOverride !== undefined && Number.isFinite(totalFloorsOverride)
        ? Math.max(1, Math.floor(totalFloorsOverride))
        : DEFAULT_SECTOR_FLOORS;
    const base = computeGenericFloorDifficultyProfile(floorIndex, safeTotal);
    return {
      ...base,
      zoneId,
      campaignFloorIndex: base.floorIndex,
      pacingBand: 'tactical_ramp',
      isZone3BossFloor: false,
    };
  }

  const curve = SECTOR1_PACING[zoneId];
  const safeTotal =
    totalFloorsOverride !== undefined && Number.isFinite(totalFloorsOverride)
      ? Math.max(1, Math.floor(totalFloorsOverride))
      : curve.floors;
  const safeFloor = Number.isFinite(floorIndex)
    ? Math.max(1, Math.min(safeTotal, Math.floor(floorIndex)))
    : 1;
  const progress = safeTotal > 1 ? (safeFloor - 1) / (safeTotal - 1) : 1;
  const isFinalFloor = safeFloor === safeTotal;

  return {
    zoneId,
    floorIndex: safeFloor,
    totalFloors: safeTotal,
    campaignFloorIndex: curve.campaignFloorOffset + safeFloor,
    pacingBand: curve.pacingBand,
    isFinalFloor,
    isZone3BossFloor: zoneId === 'cyanotype_vault' && isFinalFloor,
    packDensityMultiplier: lerpRange(curve.packDensityRange, progress),
    enemyHpMultiplier: lerpRange(curve.enemyHpRange, progress),
    enemyDamageMult: lerpRange(curve.enemyDamageRange, progress),
    bossHpMultiplier: lerpRange(curve.bossHpRange, progress),
    bossDamageMult: lerpRange(curve.bossDamageRange, progress),
    hazardWeight: lerpRange(curve.hazardWeightRange, progress),
    lootTierBonus: curve.lootTierOffset + (safeFloor - 1),
  };
}

function computeGenericFloorDifficultyProfile(
  floorIndex: number,
  totalFloors: number,
): FloorDifficultyProfile {
  const safeTotal = Math.max(1, Math.floor(totalFloors));
  const safeFloor = Number.isFinite(floorIndex)
    ? Math.max(1, Math.min(safeTotal, Math.floor(floorIndex)))
    : 1;
  const progress = safeTotal > 1 ? (safeFloor - 1) / (safeTotal - 1) : 1;

  return {
    floorIndex: safeFloor,
    totalFloors: safeTotal,
    isFinalFloor: safeFloor === safeTotal,
    packDensityMultiplier: round3(1 + progress * 0.6),
    enemyHpMultiplier: round3(1 + progress * 0.8),
    enemyDamageMult: round3(0.9 + progress * 0.4),
    bossHpMultiplier: round3(1 + progress * 0.5),
    bossDamageMult: round3(1 + progress * 0.35),
    hazardWeight: round3(0.2 + progress * 0.8),
    lootTierBonus: safeFloor - 1,
  };
}

/**
 * Computes the monotonic per-floor escalation curve from floor `1` to `totalFloors`.
 * When `zoneId` is a Sector 1 zone, applies the campaign-paced Sector 1 curve.
 */
export function computeFloorDifficultyProfile(
  floorIndex: number,
  totalFloors: number,
  zoneId?: string,
): FloorDifficultyProfile {
  if (zoneId !== undefined && isSector1PacingZoneId(zoneId)) {
    return computeSector1PacingProfile(zoneId, floorIndex, totalFloors);
  }
  return computeGenericFloorDifficultyProfile(floorIndex, totalFloors);
}

function recordNonFinalFloorHostileDefeat(
  clearance: SectorClearanceState,
  hostileId: number | string | undefined,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): void {
  if (playerPos) {
    clearance.defaultPlayerPos = { x: playerPos.x, z: playerPos.z };
  }
  if (walkableTiles) {
    clearance.defaultWalkableTiles = walkableTiles.map((t) => ({ ...t }));
  }

  if (hostileId !== undefined) {
    const target = clearance.hostiles.find((h) => h.id === hostileId);
    if (target) {
      if (!target.alive) return;
      target.alive = false;
      clearance.defeatedHostiles = Math.min(clearance.initialHostiles, clearance.defeatedHostiles + 1);
    } else {
      clearance.defeatedHostiles = Math.min(clearance.initialHostiles, clearance.defeatedHostiles + 1);
    }
  } else {
    clearance.defeatedHostiles = Math.min(clearance.initialHostiles, clearance.defeatedHostiles + 1);
    for (const h of clearance.hostiles) {
      if (h.alive) {
        h.alive = false;
        break;
      }
    }
  }

  clearance.remainingHostiles = Math.max(0, clearance.initialHostiles - clearance.defeatedHostiles);
  clearance.clearancePct = computeClearancePct(clearance.initialHostiles, clearance.defeatedHostiles);
  clearance.stragglerPingsActive = shouldRevealStragglerPings(clearance.remainingHostiles);
  clearance.stragglerPings = clearance.stragglerPingsActive
    ? clearance.hostiles.filter((h) => h.alive).map((h) => ({ id: h.id, x: h.x, z: h.z }))
    : [];
}

function openDescentGate(state: SectorFloorDescentState): SectorFloorDescentEvent {
  state.descentGateOpen = true;
  state.floorStatus = 'descent_gate_open';
  state.hudAlert = FLOOR_DESCENT_GATE_ALERT;
  state.foleyCue = FLOOR_DESCENT_FOLEY_CUE;

  state.activeClearance.sectorCleared = true;
  state.activeClearance.hudAlert = FLOOR_DESCENT_GATE_ALERT;
  state.activeClearance.foleyCue = FLOOR_DESCENT_FOLEY_CUE;

  const ev: SectorFloorDescentEvent = {
    type: 'floorDescentGateOpened',
    tick: state.tick,
    floorIndex: state.currentFloor,
    nextFloorIndex: state.currentFloor + 1,
    totalFloors: state.totalFloors,
    alert: FLOOR_DESCENT_GATE_ALERT,
    foleyCue: FLOOR_DESCENT_FOLEY_CUE,
  };
  return ev;
}

function toFinalFloorTelegraphEvent(
  state: SectorFloorDescentState,
  clearanceEvent: SectorClearanceEvent,
): SectorFloorDescentEvent | null {
  if (clearanceEvent.type !== 'sectorCleared') return null;
  state.floorStatus = 'boss_telegraphing';
  state.hudAlert = clearanceEvent.hudAlert;
  state.foleyCue = clearanceEvent.foleyCue;
  return {
    type: 'finalFloorBossTelegraphStarted',
    tick: state.tick,
    floorIndex: state.currentFloor,
    totalFloors: state.totalFloors,
    alert: clearanceEvent.hudAlert,
    foleyCue: clearanceEvent.foleyCue,
    telegraphSteps: clearanceEvent.telegraphSteps,
    spawnTile: clearanceEvent.spawnTile,
    clearanceEvent,
  };
}

/**
 * Creates a sequential one-way floor descent state starting on Floor 1.
 * Guarantees `sealedFloors` is empty and both descent and extraction gates start locked.
 */
export function createSectorFloorDescent(options: CreateSectorFloorDescentOptions): SectorFloorDescentState {
  const totalFloors = resolveZoneFloorCount(options.zoneSeed, options.zoneId, options.totalFloors);
  const rawInitialFloor = options.initialFloor ?? 1;
  const currentFloor = Number.isFinite(rawInitialFloor)
    ? Math.max(1, Math.min(totalFloors, Math.floor(rawInitialFloor)))
    : 1;
  const currentFloorSeed = deriveFloorSeed(options.zoneSeed, currentFloor);
  const sealedFloors = Array.from({ length: currentFloor - 1 }, (_, idx) => idx + 1);
  const difficultyProfile = computeFloorDifficultyProfile(currentFloor, totalFloors, options.zoneId);
  const telegraphSteps = options.telegraphSteps ?? 120;
  const isFinalFloor = currentFloor === totalFloors;

  const activeClearance = createSectorClearanceState({
    initialHostiles: options.initialHostiles,
    hostiles: options.hostiles,
    playerPos: options.playerPos,
    walkableTiles: options.walkableTiles,
    telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM,
  });

  return {
    zoneId: options.zoneId,
    tilesetId: options.tilesetId ?? options.zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors,
    currentFloor,
    currentFloorSeed,
    sealedFloors,
    floorStatus: 'clearing',
    descentGateOpen: false,
    extractionGateOpen: false,
    activeClearance,
    totalHostilesDefeatedAcrossFloors: 0,
    tick: 0,
    hudAlert: isFinalFloor ? FINAL_FLOOR_ALERT : null,
    foleyCue: null,
    difficultyProfile,
    telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM,
    events: [],
  };
}

/**
 * Marks a hostile defeated on the current floor.
 * - Non-final floors open the one-way Descent Gate at 0 remaining hostiles without summoning a boss.
 * - The final floor delegates to `sectorClearance` to begin the local boss summon telegraph.
 */
export function onFloorHostileDefeated(
  state: SectorFloorDescentState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (state.floorStatus !== 'clearing') {
    return state.events;
  }

  const prevDefeated = state.activeClearance.defeatedHostiles;
  const isFinalFloor = state.currentFloor === state.totalFloors;

  if (!isFinalFloor) {
    recordNonFinalFloorHostileDefeat(state.activeClearance, hostileId, playerPos, walkableTiles);
    const defeatedDelta = Math.max(0, state.activeClearance.defeatedHostiles - prevDefeated);
    state.totalHostilesDefeatedAcrossFloors += defeatedDelta;

    if (state.activeClearance.remainingHostiles === 0) {
      state.events = [openDescentGate(state)];
    }
    return state.events;
  }

  const clearanceEvents = onHostileDefeated(state.activeClearance, {
    hostileId,
    playerPos,
    walkableTiles,
  });
  const defeatedDelta = Math.max(0, state.activeClearance.defeatedHostiles - prevDefeated);
  state.totalHostilesDefeatedAcrossFloors += defeatedDelta;

  const emitted: SectorFloorDescentEvent[] = [];
  for (const ce of clearanceEvents) {
    const wrapped = toFinalFloorTelegraphEvent(state, ce);
    if (wrapped) emitted.push(wrapped);
  }
  state.events = emitted;
  return state.events;
}

/**
 * Advances simulation ticks deterministically.
 * On the final floor, delegates each tick to `stepSectorClearance` to drive
 * `boss_telegraphing -> boss_active`.
 */
export function stepSectorFloorDescent(
  state: SectorFloorDescentState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  const count = Math.max(0, Math.floor(steps));
  const emitted: SectorFloorDescentEvent[] = [];
  const isFinalFloor = state.currentFloor === state.totalFloors;

  for (let i = 0; i < count; i++) {
    state.tick += 1;

    if (!isFinalFloor) {
      state.activeClearance.tick += 1;
      if (state.floorStatus === 'clearing' && state.activeClearance.remainingHostiles === 0) {
        emitted.push(openDescentGate(state));
      }
      continue;
    }

    const clearanceEvents = stepSectorClearance(state.activeClearance);
    for (const ce of clearanceEvents) {
      if (ce.type === 'sectorCleared') {
        const wrapped = toFinalFloorTelegraphEvent(state, ce);
        if (wrapped) emitted.push(wrapped);
      } else if (ce.type === 'localBossSummoned') {
        state.floorStatus = 'boss_active';
        state.hudAlert = null;
        state.foleyCue = null;
        emitted.push({
          type: 'finalFloorBossSummoned',
          tick: state.tick,
          floorIndex: state.currentFloor,
          totalFloors: state.totalFloors,
          spawnTile: ce.spawnTile,
          clearanceEvent: ce,
        });
      }
    }
  }

  state.events = emitted;
  return state.events;
}

/**
 * Advances one-way through the open Descent Gate to the next floor.
 * Blocked (returns `[]` without mutating floor state) when `descentGateOpen === false`
 * or already on the final floor.
 */
export function descendToNextFloor(
  state: SectorFloorDescentState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (!state.descentGateOpen || state.currentFloor >= state.totalFloors) {
    return state.events;
  }

  const fromFloor = state.currentFloor;
  const toFloor = fromFloor + 1;
  state.sealedFloors = [...state.sealedFloors, fromFloor];
  state.currentFloor = toFloor;
  state.currentFloorSeed = deriveFloorSeed(state.zoneSeed, toFloor);
  state.descentGateOpen = false;
  state.floorStatus = 'clearing';
  state.difficultyProfile = computeFloorDifficultyProfile(toFloor, state.totalFloors, state.zoneId);

  const isFinalFloor = toFloor === state.totalFloors;
  state.hudAlert = isFinalFloor ? FINAL_FLOOR_ALERT : null;
  state.foleyCue = null;

  const clearanceHostileArgs =
    typeof nextFloorHostiles === 'number'
      ? { initialHostiles: nextFloorHostiles }
      : { hostiles: nextFloorHostiles };

  state.activeClearance = createSectorClearanceState({
    ...clearanceHostileArgs,
    playerPos: options.playerPos ?? state.activeClearance.defaultPlayerPos,
    walkableTiles: options.walkableTiles ?? state.activeClearance.defaultWalkableTiles,
    telegraphSteps: options.telegraphSteps ?? state.telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM ?? state.minSpawnDistanceM,
  });
  state.activeClearance.tick = state.tick;

  const transitionDirection: FloorTransitionDirection = toFloor % 2 === 0 ? 'cw' : 'ccw';
  const ev: SectorFloorDescentEvent = {
    type: 'floorDescended',
    tick: state.tick,
    fromFloor,
    toFloor,
    totalFloors: state.totalFloors,
    floorSeed: state.currentFloorSeed,
    tilesetId: state.tilesetId,
    sealedFloors: [...state.sealedFloors],
    transitionDirection,
    difficultyProfile: state.difficultyProfile,
  };
  state.events = [ev];
  return state.events;
}

/**
 * Enforces strict one-way descent: any attempt to backtrack to an earlier floor
 * (`targetFloor < state.currentFloor`) is always rejected with `NO_BACKTRACKING_SEALED_FLOOR`.
 */
export function attemptBacktrackToFloor(
  state: SectorFloorDescentState,
  targetFloor: number,
): BacktrackAttemptResult {
  if (targetFloor < state.currentFloor) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: state.currentFloor,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    };
  }

  if (targetFloor > state.currentFloor) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: state.currentFloor,
      reason: 'FLOOR_NOT_REACHED',
    };
  }

  return {
    allowed: true,
    targetFloor,
    currentFloor: state.currentFloor,
    reason: null,
  };
}

/**
 * Resolves final-floor local boss defeat, unlocking the Zone Extraction Gate.
 * Only valid on the final floor when `floorStatus === 'boss_active'`.
 */
export function onFinalFloorBossDefeated(
  state: SectorFloorDescentState,
  options: OnLocalBossDefeatedOptions = {},
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (state.currentFloor !== state.totalFloors || state.floorStatus !== 'boss_active') {
    return state.events;
  }

  const clearanceEvents = onLocalBossDefeated(state.activeClearance, options);
  if (clearanceEvents.length === 0) {
    return state.events;
  }

  state.floorStatus = 'zone_cleared';
  state.extractionGateOpen = true;
  state.hudAlert = null;
  state.foleyCue = null;

  const ev: SectorFloorDescentEvent = {
    type: 'zoneBossDefeatedAndExtractionUnlocked',
    tick: state.tick,
    floorIndex: state.currentFloor,
    totalFloors: state.totalFloors,
    extractionGateOpen: true,
    guaranteedBossLoot: state.activeClearance.bossLootPayout,
    clearanceEvents,
  };
  state.events = [ev];
  return state.events;
}

/**
 * Returns a compact, read-only HUD snapshot combining floor descent and active floor clearance state.
 */
export function getSectorFloorDescentHudSnapshot(
  state: SectorFloorDescentState,
): SectorFloorDescentHudSnapshot {
  const isFinalFloor = state.currentFloor === state.totalFloors;
  const floorLabel = `FLOOR ${state.currentFloor}/${state.totalFloors}`;

  let statusBanner: string;
  switch (state.floorStatus) {
    case 'descent_gate_open':
      statusBanner = FLOOR_DESCENT_GATE_ALERT;
      break;
    case 'boss_telegraphing':
      statusBanner = state.activeClearance.hudAlert ?? BOSS_SUMMON_ALERT_TEXT;
      break;
    case 'boss_active':
      statusBanner = 'LOCAL BOSS ACTIVE — ELIMINATE TO EXTRACT';
      break;
    case 'zone_cleared':
      statusBanner = 'ZONE CLEARED — EXTRACTION GATE OPEN';
      break;
    default:
      statusBanner = isFinalFloor ? FINAL_FLOOR_ALERT : `${floorLabel} — CLEAR HOSTILES`;
      break;
  }

  return {
    currentFloor: state.currentFloor,
    totalFloors: state.totalFloors,
    isFinalFloor,
    floorLabel,
    statusBanner,
    descentGateOpen: state.descentGateOpen,
    extractionGateOpen: state.extractionGateOpen,
    sealedFloorsCount: state.sealedFloors.length,
    clearance: getSectorClearanceHudSnapshot(state.activeClearance),
  };
}
