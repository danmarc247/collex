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
  clampSector3FloorCheckpoint,
  getSector3FloorCheckpoint,
  resetSector3FloorCheckpointOnDeath,
  saveSector3FloorCheckpoint,
} from './checkpoints';
import { markSector3ZoneCleared, markSector3ZoneInProgress } from './clearance';
import { createSector3ProgressState } from './schema';
import type { MarkSector3ZoneResult, Sector3ProgressState } from './types';
import { isSector3ZoneUnlocked, resolveSector3BossLevel, resolveSector3ZoneLevel } from './zoneRules';
import { SECTOR3_ZONE_CONFIGS, type Sector3ZoneBossId, type Sector3ZoneId } from './zones.data';

export interface Sector3ZoneRunState {
  progress: Sector3ProgressState;
  activeZoneId: Sector3ZoneId | null;
  descent: SectorFloorDescentState | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossId: Sector3ZoneBossId | null;
  bossName: string | null;
  dynamicScaling: boolean;
  playerLevel: number;
}

export interface CreateSector3ZoneRunOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector3ZoneOptions {
  readonly zoneId: Sector3ZoneId;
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

export interface DeploySector3ZoneResult {
  readonly ok: boolean;
  readonly reason: 'outpost3_locked' | 'zone_locked' | null;
  readonly zoneId: Sector3ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector3ProgressState;
}

export interface DefeatSector3BossResult {
  readonly ok: boolean;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly progressResult: MarkSector3ZoneResult | null;
  readonly progress: Sector3ProgressState;
}

export interface ExtractSector3ZoneResult {
  readonly ok: boolean;
  readonly zoneId: Sector3ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: Sector3ProgressState;
}

export interface Sector3PlayerDeathResult {
  readonly ok: boolean;
  readonly zoneId: Sector3ZoneId | null;
  readonly resetFloor: number;
  readonly progress: Sector3ProgressState;
}

/** Creates an idle Sector 3 zone run controller anchored to Outpost III progress. */
export function createSector3ZoneRunState(
  initialProgress: Sector3ProgressState = createSector3ProgressState({ outpost3Authorized: true }),
  options: CreateSector3ZoneRunOptions = {},
): Sector3ZoneRunState {
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : 13;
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
 * Deploys into a Sector 3 zone enforcing Outpost III authorization, sequential zone unlock,
 * fixed `3 / 4 / 5` floors, canonical fixed Zone Level (`13 / 15 / 17`), saved extraction
 * checkpoint resume, and 120-step final-floor Boss summon telegraph.
 */
export function deploySector3Zone(
  runState: Sector3ZoneRunState,
  options: DeploySector3ZoneOptions,
): DeploySector3ZoneResult {
  const { zoneId } = options;
  const config = SECTOR3_ZONE_CONFIGS[zoneId];
  const dynamicScaling = options.dynamicScaling ?? runState.dynamicScaling;
  const playerLevel =
    options.playerLevel !== undefined && Number.isFinite(options.playerLevel)
      ? Math.max(1, Math.floor(options.playerLevel))
      : runState.playerLevel;
  const zoneLevel = resolveSector3ZoneLevel(zoneId, { dynamicScaling, playerLevel });
  const bossLevel = resolveSector3BossLevel(zoneId, { dynamicScaling, playerLevel });

  if (!isSector3ZoneUnlocked(runState.progress, zoneId)) {
    return {
      ok: false,
      reason: runState.progress.outpost3Authorized ? 'zone_locked' : 'outpost3_locked',
      zoneId,
      currentFloor: 0,
      totalFloors: config.floors,
      zoneLevel,
      bossLevel,
      bossId: config.bossId,
      bossName: config.bossName,
      descent: null,
      progress: runState.progress,
    };
  }

  const initialFloor =
    options.floorIndex !== undefined
      ? clampSector3FloorCheckpoint(zoneId, options.floorIndex)
      : getSector3FloorCheckpoint(runState.progress, zoneId);

  const marked = markSector3ZoneInProgress(runState.progress, zoneId);
  runState.progress = marked.state;
  runState.activeZoneId = zoneId;
  runState.dynamicScaling = dynamicScaling;
  runState.playerLevel = playerLevel;
  runState.zoneLevel = zoneLevel;
  runState.bossLevel = bossLevel;
  runState.bossId = config.bossId;
  runState.bossName = config.bossName;
  runState.descent = createSectorFloorDescent({
    zoneId,
    tilesetId: zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors: config.floors,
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
    bossId: config.bossId,
    bossName: config.bossName,
    descent: runState.descent,
    progress: runState.progress,
  };
}

/** Records a hostile defeat on the active Sector 3 floor (opening Descent Gate or starting 120-step boss telegraph). */
export function onSector3HostileDefeated(
  runState: Sector3ZoneRunState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return onFloorHostileDefeated(runState.descent, hostileId, playerPos, walkableTiles);
}

/** Advances the active Sector 3 floor descent by `steps` deterministic 1/60 s simulation steps. */
export function stepSector3ZoneRun(
  runState: Sector3ZoneRunState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return stepSectorFloorDescent(runState.descent, steps);
}

/** Advances one-way through the open Descent Gate to the next sequential floor, sealing the previous floor. */
export function descendSector3Floor(
  runState: Sector3ZoneRunState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  if (!runState.descent) return [];
  return descendToNextFloor(runState.descent, nextFloorHostiles, options);
}

/** Enforces strict one-way descent in Sector 3 by rejecting backtracking to sealed floors. */
export function attemptSector3Backtrack(
  runState: Sector3ZoneRunState,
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

/** Resolves final-floor local boss defeat, opening the extraction gate and marking the Sector 3 zone cleared. */
export function defeatSector3FinalFloorBoss(
  runState: Sector3ZoneRunState,
  options: OnLocalBossDefeatedOptions = {},
): DefeatSector3BossResult {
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

  const progressResult = markSector3ZoneCleared(runState.progress, runState.activeZoneId, {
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

/** Extracts from the active Sector 3 zone, saving the current floor checkpoint for resume on next entry. */
export function extractSector3Zone(runState: Sector3ZoneRunState): ExtractSector3ZoneResult {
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

  runState.progress = saveSector3FloorCheckpoint(runState.progress, zoneId, descent.currentFloor);
  const savedFloor = getSector3FloorCheckpoint(runState.progress, zoneId);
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

/** Handles player death in Sector 3 by resetting the active zone's floor checkpoint back to Floor `1`. */
export function onSector3PlayerDeath(runState: Sector3ZoneRunState): Sector3PlayerDeathResult {
  const zoneId = runState.activeZoneId;
  if (!zoneId) {
    return {
      ok: false,
      zoneId: null,
      resetFloor: 1,
      progress: runState.progress,
    };
  }

  runState.progress = resetSector3FloorCheckpointOnDeath(runState.progress, zoneId);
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
