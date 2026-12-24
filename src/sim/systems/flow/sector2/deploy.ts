/** Starts a Zone of Sector II: Sodium Lightbox, Ferrofluid Forge, Amber Dew. */
import type { Sector2ZoneIdContract } from '../../../content/contracts';
import type { Sim } from '../../../world/sim';
import { Clock, Position, Run } from '../../../world/traits';
import {
  collectLiveHostiles,
  type DeploySector2ZoneOptions,
  type DeploySector2ZoneResult,
  ensureSector2State,
  enterLevel,
  getCachedWalkableTiles,
  requireSector2Ops,
  setSector2Progress,
} from '../../flowState';
import { must, run, type SimInternal } from '../../internal';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../sectorClearance';
import {
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
} from '../../sectorFloorDescent';
import { zoneRunSeed } from '../../zoneRuns';
import { buildFoundryFloor } from './floor';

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

  if (!options.ignoreZoneLocks && !ops2.isZoneUnlocked(s2.progress, zoneId)) {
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
