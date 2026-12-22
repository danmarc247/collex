/** One run through a zone from the first floor to the boss, as a self-contained state. */

import {
  BOSS_SUMMON_TELEGRAPH_STEPS,
  type HostileTrackingInput,
  type OnLocalBossDefeatedOptions,
  type WalkableTileCandidate,
  type WorldPoint,
} from '../sectorClearance';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  createSectorFloorDescent,
  type DescendToNextFloorOptions,
  descendToNextFloor,
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  type SectorFloorDescentEvent,
  type SectorFloorDescentState,
  stepSectorFloorDescent,
} from '../sectorFloorDescent';
import {
  clampSector2FloorCheckpoint,
  getSector2FloorCheckpoint,
  resetSector2FloorCheckpointOnDeath,
  saveSector2FloorCheckpoint,
} from './checkpoints';
import { markSector2ZoneCleared, markSector2ZoneInProgress } from './clearance';
import { createSector2ProgressState } from './schema';
import type { MarkSector2ZoneResult, Sector2ProgressState } from './types';
import { isSector2ZoneUnlocked, resolveSector2BossLevel, resolveSector2ZoneLevel } from './zoneRules';
import { SECTOR2_ZONE_SPECS, type Sector2ZoneBossId, type Sector2ZoneId } from './zones.data';

export interface Sector2ZoneRunState {
  progress: Sector2ProgressState;
  activeZoneId: Sector2ZoneId | null;
  descent: SectorFloorDescentState | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossId: Sector2ZoneBossId | null;
  bossName: string | null;
  dynamicScaling: boolean;
  playerLevel: number;
}

export interface CreateSector2ZoneRunOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneOptions {
  readonly zoneId: Sector2ZoneId;
  readonly zoneSeed: number;
  readonly floorIndex?: number;
  readonly initialHostiles?: number;
  readonly hostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneResult {
  readonly ok: boolean;
  readonly reason: 'zone_locked' | null;
  readonly zoneId: Sector2ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector2ProgressState;
}

export interface DefeatSector2BossResult {
  readonly ok: boolean;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly progressResult: MarkSector2ZoneResult | null;
  readonly progress: Sector2ProgressState;
}

export interface ExtractSector2ZoneResult {
  readonly ok: boolean;
  readonly zoneId: Sector2ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: Sector2ProgressState;
}

export interface Sector2PlayerDeathResult {
  readonly ok: boolean;
  readonly zoneId: Sector2ZoneId | null;
  readonly resetFloor: number;
  readonly progress: Sector2ProgressState;
}

/** Creates an idle Sector 2 zone run controller anchored to Outpost II progress. */
export function createSector2ZoneRunState(
  initialProgress: Sector2ProgressState = createSector2ProgressState(),
  options: CreateSector2ZoneRunOptions = {},
): Sector2ZoneRunState {
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : 7;
  return {
    progress: initialProgress,
    activeZoneId: null,
    descent: null,
    zoneLevel: null,
    bossLevel: null,
    bossId: null,
    bossName: null,
    dynamicScaling: options.dynamicScaling === true,
    playerLevel,
  };
}

/**
 * Deploys into a Sector 2 zone enforcing sequential zone unlock, fixed `3 / 4 / 5` floors,
 * canonical fixed Zone Level (`7 / 9 / 11`), saved extraction checkpoint resume, and
 * 120-step final-floor Boss summon telegraph.
 */
export function deploySector2Zone(
  runState: Sector2ZoneRunState,
  options: DeploySector2ZoneOptions,
): DeploySector2ZoneResult {
  const { zoneId } = options;
  const spec = SECTOR2_ZONE_SPECS[zoneId];
  const dynamicScaling = options.dynamicScaling ?? runState.dynamicScaling;
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : runState.playerLevel;
  const zoneLevel = resolveSector2ZoneLevel(zoneId, { dynamicScaling, playerLevel });
  const bossLevel = resolveSector2BossLevel(zoneId, { dynamicScaling, playerLevel });

  if (!isSector2ZoneUnlocked(runState.progress, zoneId)) {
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
      descent: null,
      progress: runState.progress,
    };
  }

  const initialFloor =
    options.floorIndex !== undefined
      ? clampSector2FloorCheckpoint(zoneId, options.floorIndex)
      : getSector2FloorCheckpoint(runState.progress, zoneId);

  const marked = markSector2ZoneInProgress(runState.progress, zoneId);
  runState.progress = marked.state;
  runState.activeZoneId = zoneId;
  runState.dynamicScaling = dynamicScaling;
  runState.playerLevel = playerLevel;
  runState.zoneLevel = zoneLevel;
  runState.bossLevel = bossLevel;
  runState.bossId = spec.bossId;
  runState.bossName = spec.bossName;
  runState.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors: spec.floors,
    initialFloor,
    initialHostiles: options.initialHostiles,
    hostiles: options.hostiles,
    playerPos: options.playerPos,
    walkableTiles: options.walkableTiles,
    telegraphSteps: options.telegraphSteps ?? BOSS_SUMMON_TELEGRAPH_STEPS,
    minSpawnDistanceM: options.minSpawnDistanceM,
  });

  return {
    ok: true,
    reason: null,
    zoneId,
    currentFloor: runState.descent.currentFloor,
    totalFloors: runState.descent.totalFloors,
    zoneLevel,
    bossLevel,
    bossId: spec.bossId,
    bossName: spec.bossName,
    descent: runState.descent,
    progress: runState.progress,
  };
}

/** Records a hostile defeat on the active Sector 2 floor (opening Descent Gate or starting 120-step boss telegraph). */
export function onSector2HostileDefeated(
  runState: Sector2ZoneRunState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return onFloorHostileDefeated(runState.descent, hostileId, playerPos, walkableTiles);
}

/** Advances the active Sector 2 floor descent by `steps` deterministic 1/60 s simulation steps. */
export function stepSector2ZoneRun(
  runState: Sector2ZoneRunState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return stepSectorFloorDescent(runState.descent, steps);
}

/** Advances one-way through the open Descent Gate to the next sequential floor, sealing the previous floor. */
export function descendSector2Floor(
  runState: Sector2ZoneRunState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return descendToNextFloor(runState.descent, nextFloorHostiles, options);
}

/** Enforces strict one-way descent in Sector 2 by rejecting backtracking to sealed floors. */
export function attemptSector2Backtrack(
  runState: Sector2ZoneRunState,
  targetFloor: number,
): BacktrackAttemptResult {
  if (!runState.descent) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: 0,
      reason: 'FLOOR_NOT_REACHED',
    };
  }
  return attemptBacktrackToFloor(runState.descent, targetFloor);
}

/** Resolves final-floor local boss defeat, opening the extraction gate and marking the Sector 2 zone cleared. */
export function defeatSector2FinalFloorBoss(
  runState: Sector2ZoneRunState,
  options: OnLocalBossDefeatedOptions = {},
): DefeatSector2BossResult {
  if (!runState.descent || !runState.activeZoneId) {
    return {
      ok: false,
      events: [],
      progressResult: null,
      progress: runState.progress,
    };
  }

  const events = onFinalFloorBossDefeated(runState.descent, options);
  if (events.length === 0) {
    return {
      ok: false,
      events: [],
      progressResult: null,
      progress: runState.progress,
    };
  }

  const progressResult = markSector2ZoneCleared(runState.progress, runState.activeZoneId, {
    mapEmptied: true,
    bossDefeated: true,
    tick: runState.descent.tick,
  });
  runState.progress = progressResult.state;

  return {
    ok: true,
    events,
    progressResult,
    progress: runState.progress,
  };
}

/** Extracts from the active Sector 2 zone, saving the current floor checkpoint for resume on next entry. */
export function extractSector2Zone(runState: Sector2ZoneRunState): ExtractSector2ZoneResult {
  const zoneId = runState.activeZoneId;
  const descent = runState.descent;
  if (!zoneId || !descent) {
    return {
      ok: false,
      zoneId: null,
      savedFloor: null,
      progress: runState.progress,
    };
  }

  runState.progress = saveSector2FloorCheckpoint(runState.progress, zoneId, descent.currentFloor);
  const savedFloor = getSector2FloorCheckpoint(runState.progress, zoneId);
  runState.activeZoneId = null;
  runState.descent = null;
  runState.zoneLevel = null;
  runState.bossLevel = null;
  runState.bossId = null;
  runState.bossName = null;

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: runState.progress,
  };
}

/** Handles player death in Sector 2 by resetting the active zone's floor checkpoint back to Floor `1`. */
export function onSector2PlayerDeath(runState: Sector2ZoneRunState): Sector2PlayerDeathResult {
  const zoneId = runState.activeZoneId;
  if (!zoneId) {
    return {
      ok: false,
      zoneId: null,
      resetFloor: 1,
      progress: runState.progress,
    };
  }

  runState.progress = resetSector2FloorCheckpointOnDeath(runState.progress, zoneId);
  runState.activeZoneId = null;
  runState.descent = null;
  runState.zoneLevel = null;
  runState.bossLevel = null;
  runState.bossId = null;
  runState.bossName = null;

  return {
    ok: true,
    zoneId,
    resetFloor: 1,
    progress: runState.progress,
  };
}
