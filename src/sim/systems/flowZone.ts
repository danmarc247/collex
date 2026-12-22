import type {
  Sector2ProgressContract,
  Sector2ZoneIdContract,
  Sector3ProgressContract,
  Sector3ZoneIdContract,
} from '../content/contracts';
import { buildLevel, type Level } from '../level';
import type { Sim } from '../sim';
import { Clock, Position, Run } from '../traits';
import { galleryObstacles } from '../zones/galleryArena';
import { readGalleryRuntime } from '../zones/galleryRuntime';
import {
  collectLiveHostiles,
  type DeploySector1ZoneOptions,
  type DeploySector1ZoneResult,
  type DeploySector2ZoneOptions,
  type DeploySector2ZoneResult,
  type DeploySector3ZoneOptions,
  type DeploySector3ZoneResult,
  type DescendSector1FloorResult,
  type DescendSector2FloorResult,
  type DescendSector3FloorResult,
  type ExtractSector1ZoneResult,
  type ExtractSector2ZoneResult,
  type ExtractSector3ZoneResult,
  ensureSector1State,
  ensureSector2State,
  ensureSector3State,
  enterLevel,
  getCachedWalkableTiles,
  isPrologueZone1Unlocked,
  liveSector1States,
  liveSector2States,
  liveSector3States,
  loadLevel,
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
  type Sector1HudSnapshot,
  type Sector2HudSnapshot,
  type Sector3HudSnapshot,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from './flowState';
import { emit, must, run, type SimInternal } from './internal';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from './sectorClearance';
import {
  attemptBacktrackToFloor,
  type BacktrackAttemptResult,
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
  descendToNextFloor,
  getSectorFloorDescentHudSnapshot,
  resolveZoneFloorCount,
  type SectorFloorDescentState,
} from './sectorFloorDescent';
import {
  getFloorCheckpoint,
  getSector1Overview,
  isZoneUnlocked,
  markZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  type Sector1ZoneId,
  type SectorProgressState,
  saveFloorCheckpoint,
} from './sectorProgress';
import { zoneRunSeed } from './zoneRuns';

/** Returns current Sector 1 zone progression state for `sim`. */
export function getSector1Progress(sim: Sim): SectorProgressState {
  return ensureSector1State(sim).progress;
}

/** Returns the active Sector 1 floor descent state, or `null` when not inside a Sector 1 zone. */
export function getSector1FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector1State(sim).descent;
}

/** The floor descent of the zone the player is in, whichever sector it belongs to, or `null` outside one. */
export function getActiveFloorDescent(sim: Sim): SectorFloorDescentState | null {
  for (const live of [liveSector1States, liveSector2States, liveSector3States]) {
    const s = live.get(sim.world);
    if (s?.activeZoneId && s.descent) return s.descent;
  }
  return null;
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

/** A Sector I floor with the zone's own enemy roster and look, instead of the ones its seed would pick. */
function buildSector1Floor(zoneId: Sector1ZoneId, seed: number, floor: number): Level {
  const built = buildLevel('tenement', seed, floor, zoneId);
  built.tilesetId = zoneId;
  return built;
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
  const zoneSeed = zoneRunSeed(s, zoneId, clock.seed, `sector1:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector1Progress(s, s1, markZoneInProgress(s1.progress, zoneId).state);
  s1.dirty = true;
  s1.transitioningSector1 = true;
  s1.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, totalFloors, zoneId);
  try {
    enterLevel(s, buildSector1Floor(zoneId, floorSeed, resumeFloor), 'tenement', resumeFloor);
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
    enterLevel(s, buildSector1Floor(zoneId, floorSeed, toFloor), 'tenement', toFloor);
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

/** A Sector II floor with the zone's own enemy roster and look, instead of the ones its seed would pick. */
function buildFoundryFloor(zoneId: Sector2ZoneIdContract, seed: number, floor: number): Level {
  const built = buildLevel('foundry', seed, floor, zoneId);
  built.tilesetId = zoneId;
  built.zoneId = zoneId;
  return built;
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
  const zoneSeed = zoneRunSeed(s, zoneId, clock.seed, `sector2:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector2Progress(s, s2, ops2.markZoneInProgress(s2.progress, zoneId).state);
  s2.dirty = true;
  s2.transitioningSector2 = true;
  s2.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, spec.floors, zoneId);
  s2.pendingZoneLevel = zoneLevel;
  s2.pendingZoneId = zoneId;
  try {
    enterLevel(s, buildFoundryFloor(zoneId, floorSeed, resumeFloor), 'foundry', resumeFloor);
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
    enterLevel(s, buildFoundryFloor(zoneId, floorSeed, toFloor), 'foundry', toFloor);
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
    requireSector2Ops().resetAct2HazardExposure(s);
  }
  loadLevel(s, 'hub', resolveHubDepth(OUTPOST_2_HUB_ID, 1));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s2.progress,
  };
}

// ---------------------------------------------------------------------------
// Sector 3 Live Wiring (bloom_gallery -> triptych_monolith -> polarized_prism)
// ---------------------------------------------------------------------------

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

/** A generated floor that looks, spawns and blocks movement as the given gallery zone. */
function buildGalleryFloor(zoneId: Sector3ZoneIdContract, seed: number, floor: number) {
  const built = buildLevel('foundry', seed, floor, zoneId);
  built.tilesetId = zoneId;
  built.zoneId = zoneId;
  built.obstacles = galleryObstacles(built, zoneId);
  return built;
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

  if (!options.ignoreZoneLocks && !ops3.isZoneUnlocked(s3.progress, zoneId)) {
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
  const zoneSeed = zoneRunSeed(s, zoneId, clock.seed, `sector3:${zoneId}:${r.sectorsCleared}`);
  const floorSeed = deriveFloorSeed(zoneSeed, resumeFloor);

  setSector3Progress(s, s3, ops3.markZoneInProgress(s3.progress, zoneId).state);
  s3.dirty = true;
  s3.transitioningSector3 = true;
  s3.pendingDifficultyProfile = computeFloorDifficultyProfile(resumeFloor, spec.floors, zoneId);
  s3.pendingZoneLevel = zoneLevel;
  try {
    enterLevel(s, buildGalleryFloor(zoneId, floorSeed, resumeFloor), 'foundry', resumeFloor);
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

  if (readGalleryRuntime(s)?.triptych?.gate.blocksPath) {
    if (s.interactPressed) {
      const line = 'The light wall is up. Align the monoliths: left, centre, right.';
      emit(s, { type: 'bark', speaker: 'K-04', line });
    }
    return {
      ok: false,
      reason: 'light_wall_closed',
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
    enterLevel(s, buildGalleryFloor(zoneId, floorSeed, toFloor), 'foundry', toFloor);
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
