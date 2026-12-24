/** Starts a Zone of Sector I: Corroded Noir, Subdeck Media, Cyanotype Vault. */
import type { Sim } from '../../../world/sim';
import { Clock, Position, Run } from '../../../world/traits';
import {
  collectLiveHostiles,
  type DeploySector1ZoneOptions,
  type DeploySector1ZoneResult,
  ensureSector1State,
  enterLevel,
  getCachedWalkableTiles,
  isPrologueZone1Unlocked,
  setSector1Progress,
} from '../../flowState';
import { must, run, type SimInternal } from '../../internal';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../sectorClearance';
import {
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
  resolveZoneFloorCount,
} from '../../sectorFloorDescent';
import {
  getFloorCheckpoint,
  isZoneUnlocked,
  markZoneInProgress,
  type Sector1ZoneId,
} from '../../sectorProgress';
import { zoneRunSeed } from '../../zoneRuns';
import { buildSector1Floor } from './floor';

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
  if (!options.ignoreZoneLocks && !isZoneUnlocked(s1.progress, zoneId)) {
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
