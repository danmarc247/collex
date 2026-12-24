/** Starts a Zone of Sector III: Bloom Gallery, Triptych Monolith, Polarized Prism. */
import type { Sector3ZoneIdContract } from '../../../content/sector3Contracts';
import type { Sim } from '../../../world/sim';
import { Clock, Position, Run } from '../../../world/traits';
import {
  collectLiveHostiles,
  type DeploySector3ZoneOptions,
  type DeploySector3ZoneResult,
  ensureSector3State,
  enterLevel,
  getCachedWalkableTiles,
  liveSector2States,
  requireSector3Ops,
  setSector3Progress,
} from '../../flowState';
import { must, run, type SimInternal } from '../../internal';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../sectorClearance';
import {
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
} from '../../sectorFloorDescent';
import { zoneRunSeed } from '../../zoneRuns';
import { buildGalleryFloor } from './floor';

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
