/**
 * Pure simulation coordinator uniting Sector 1 zone runs (`src/sim/systems/sectorRunCoordinator.ts`).
 *
 * Connects:
 * - `enemyRoaming.ts`: entry-zone safe buffer (>= 10 m), scout cap (<= 2), and `rareSpawnPolicy` filtering.
 * - `sectorClearance.ts`: clearance gauge, straggler minimap pings (1..5), 120-step boss summon telegraph,
 *   and exit gate unlocking on local boss defeat.
 * - `sectorProgress.ts`: per-zone `'uncleared' | 'in_progress' | 'cleared'` state, `nextHubUnlocked`
 *   event emission, and `canTravelToHub` gating for Outpost II (`hub_foundry`).
 * - `hubLoop.ts`: Outpost-04 deployment, deterministic fixed-step run ticks, haul collection, and extraction.
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import {
  type RareSpawnPolicy,
  type SpawnCandidate,
  type SpawnEnforcementOptions,
  type SpawnEvaluationResult,
  type Vec2XZ,
  validateAndEnforceSpawns,
  type ZoneKind,
  type ZoneSpawnMetadata,
} from '../ai/enemyRoaming';
import type { HubId } from '../level/hubs/types';
import {
  advanceSectorWing,
  applyPlayerDamage,
  collectRunHaul,
  createHubLoop,
  defeatSector01Boss,
  deployToSector01,
  extractFromSector01,
  type HubLoopSnapshot,
  type HubLoopState,
  type RunHaulInput,
  reachBossVaultExit,
  resolvePlayerDeath,
  returnToHub,
  snapshotHubLoop,
  stepHubLoop,
} from '../loop/hubLoop';
import {
  type BossLootPayout,
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
  type HostileTrackingInput,
  type LocalBossState,
  onHostileDefeated,
  onLocalBossDefeated,
  type SectorClearanceEvent,
  type SectorClearanceHudSnapshot,
  type SectorClearanceState,
  type StragglerPing,
  stepSectorClearance,
  type WalkableTileCandidate,
  type WorldPoint,
} from './sectorClearance';
import { resolveZoneFloorCount } from './sectorFloorDescent';
import {
  type AuthorizeOutpost2ExitOptions,
  type AuthorizeOutpost2Options,
  type AuthorizeOutpost2Result,
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  canTravelToHub,
  createSectorProgressState,
  getFloorCheckpoint,
  getSector1Overview,
  isZoneUnlocked,
  markZoneInProgress,
  type NextHubUnlockedEvent,
  OUTPOST_1_HUB_ID,
  type Outpost2GateState,
  resetFloorCheckpointOnDeath,
  type Sector1Overview,
  type Sector1ZoneId,
  type SectorProgressEvent,
  type SectorProgressState,
  saveFloorCheckpoint,
  signOutpostTelemetrySeal,
  syncZoneFromSectorClearance,
} from './sectorProgress';

export interface CreateSectorRunCoordinatorOptions {
  readonly seed?: number;
  readonly initialScrip?: number;
  readonly initialHubScrip?: number;
  readonly playerMaxHp?: number;
  readonly initialKnow?: number;
  readonly initialProgress?: SectorProgressState;
  readonly initialHubId?: HubId;
}

export interface SectorRunCoordinator {
  readonly seed: number;
  tick: number;
  currentHubId: HubId;
  hubLoop: HubLoopState;
  sectorProgress: SectorProgressState;
  activeZoneId: Sector1ZoneId | null;
  activeFloor: number | null;
  activeTotalFloors: number | null;
  activeClearance: SectorClearanceState | null;
  activeSpawnEvaluation: SpawnEvaluationResult | null;
  activeEntryPoint: Vec2XZ | null;
}

export interface StartSector1ZoneRunOptions {
  readonly zoneKind?: ZoneKind;
  readonly isEntryZone?: boolean;
  readonly allowRareSpawns?: boolean;
  readonly rareSpawnPolicy?: RareSpawnPolicy;
  readonly entrySafeBufferM?: number;
  readonly entryPerimeterRadiusM?: number;
  readonly entryPerimeterMaxScouts?: number;
  readonly spawnEnforcement?: SpawnEnforcementOptions;
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
  readonly startingScrip?: number;
  readonly floorIndex?: number;
}

export interface StartSector1ZoneRunResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly spawnEvaluation: SpawnEvaluationResult;
  readonly acceptedHostiles: readonly SpawnCandidate[];
  readonly clearance: SectorClearanceState;
  readonly progress: SectorProgressState;
  readonly hudSnapshot: SectorClearanceHudSnapshot;
}

export interface StepSector1ZoneRunOptions {
  readonly steps?: number;
  readonly defeatedHostileIds?: readonly (number | string)[];
  readonly defeatCount?: number;
  readonly aliveHostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly haul?: RunHaulInput;
}

export interface StepSector1ZoneRunResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly tick: number;
  readonly zoneId: Sector1ZoneId | null;
  readonly clearanceEvents: readonly SectorClearanceEvent[];
  readonly progressEvents: readonly SectorProgressEvent[];
  readonly stragglerPingsActive: boolean;
  readonly stragglerPings: readonly StragglerPing[];
  readonly bossState: LocalBossState | null;
  readonly bossSummonTelegraph: number;
  readonly exitGateUnlocked: boolean;
  readonly hudSnapshot: SectorClearanceHudSnapshot | null;
}

export interface DefeatLocalBossOptions {
  readonly lootPayout?: BossLootPayout;
}

export interface DefeatLocalBossResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly clearanceEvents: readonly SectorClearanceEvent[];
  readonly progressEvents: readonly SectorProgressEvent[];
  readonly nextHubUnlocked: NextHubUnlockedEvent | null;
  readonly exitGateUnlocked: boolean;
  readonly guaranteedBossLootAwarded: boolean;
  readonly bossLootPayout: BossLootPayout | null;
  readonly canAccessOutpost2: boolean;
  readonly overview: Sector1Overview;
}

export interface TryDeployToHubResult {
  readonly ok: boolean;
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly currentHubId: HubId;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface ExtractZoneRunResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: SectorProgressState;
}

export interface DescendZoneFloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly fromFloor: number | null;
  readonly toFloor: number | null;
  readonly totalFloors: number | null;
  readonly clearance: SectorClearanceState | null;
}

export interface SectorRunCoordinatorSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly currentHubId: HubId;
  readonly activeZoneId: Sector1ZoneId | null;
  readonly activeFloor: number | null;
  readonly activeTotalFloors: number | null;
  readonly outpost2GateState: Outpost2GateState;
  readonly canAccessOutpost2: boolean;
  readonly floorCheckpoints: Partial<Record<Sector1ZoneId, number>>;
  readonly overview: Sector1Overview;
  readonly clearance: SectorClearanceHudSnapshot | null;
  readonly hubLoop: HubLoopSnapshot;
}

/**
 * Creates a fresh deterministic Sector 1 run coordinator uniting hub loop,
 * zone progression, spawn validation, and sector clearance state.
 */
export function createSectorRunCoordinator(
  options: CreateSectorRunCoordinatorOptions = {},
): SectorRunCoordinator {
  const seed = (options.seed ?? 1) | 0;
  return {
    seed,
    tick: 0,
    currentHubId: options.initialHubId ?? OUTPOST_1_HUB_ID,
    hubLoop: createHubLoop({
      seed,
      initialScrip: options.initialScrip,
      initialHubScrip: options.initialHubScrip,
      playerMaxHp: options.playerMaxHp,
      initialKnow: options.initialKnow,
    }),
    sectorProgress: options.initialProgress ?? createSectorProgressState(),
    activeZoneId: null,
    activeFloor: null,
    activeTotalFloors: null,
    activeClearance: null,
    activeSpawnEvaluation: null,
    activeEntryPoint: null,
  };
}

/**
 * Starts a Sector 1 zone combat run:
 * 1. Enforces sequential Sector 1 zone unlock (`isZoneUnlocked`).
 * 2. Resolves fixed Sector 1 floor count (`3 / 4 / 5`) and resumes from the saved checkpoint floor.
 * 3. Filters enemy spawn candidates through `validateAndEnforceSpawns` (`>= 10 m` entry safe buffer,
 *    `<= 2` common scouts in entry perimeter, `rareSpawnPolicy` enforcement).
 * 4. Initializes `sectorClearance` from accepted spawns with `bossState: 'dormant'`.
 * 5. Marks the zone `'in_progress'` in `sectorProgress` (monotonic against already-cleared zones).
 * 6. Ensures `hubLoop` is deployed into Sector 01.
 */
function prepareFloorSpawnAndClearance(
  zoneId: Sector1ZoneId,
  candidates: readonly SpawnCandidate[],
  entryPoint: Vec2XZ,
  options: StartSector1ZoneRunOptions,
): {
  readonly spawnEvaluation: SpawnEvaluationResult;
  readonly clearance: SectorClearanceState;
} {
  const spawnMetadata: ZoneSpawnMetadata = {
    zoneId,
    zoneKind: options.zoneKind ?? 'combat',
    isEntryZone: options.isEntryZone ?? false,
    isHub: false,
    allowRareSpawns: options.allowRareSpawns,
    rareSpawnPolicy: options.rareSpawnPolicy,
    entryPoint,
    entrySafeBufferM: options.entrySafeBufferM,
    entryPerimeterRadiusM: options.entryPerimeterRadiusM,
    entryPerimeterMaxScouts: options.entryPerimeterMaxScouts,
  };
  const spawnEvaluation = validateAndEnforceSpawns(candidates, spawnMetadata, options.spawnEnforcement);
  const hostiles: HostileTrackingInput[] = spawnEvaluation.accepted.map((candidate) => ({
    id: candidate.id,
    x: candidate.x,
    z: candidate.z,
    alive: true,
  }));
  const clearance = createSectorClearanceState({
    hostiles,
    playerPos: options.playerPos ?? entryPoint,
    walkableTiles: options.walkableTiles,
    telegraphSteps: options.telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM,
  });
  return { spawnEvaluation, clearance };
}

export function startSector1ZoneRun(
  coord: SectorRunCoordinator,
  zoneId: Sector1ZoneId,
  candidates: readonly SpawnCandidate[],
  entryPoint: Vec2XZ,
  options: StartSector1ZoneRunOptions = {},
): StartSector1ZoneRunResult {
  const safeEntry: Vec2XZ = { x: entryPoint.x, z: entryPoint.z };
  const totalFloors = resolveZoneFloorCount(coord.seed, zoneId);

  if (!isZoneUnlocked(coord.sectorProgress, zoneId)) {
    const empty = prepareFloorSpawnAndClearance(zoneId, [], safeEntry, options);
    return {
      ok: false,
      reason: 'zone_locked',
      zoneId,
      currentFloor: 0,
      totalFloors,
      spawnEvaluation: empty.spawnEvaluation,
      acceptedHostiles: [],
      clearance: empty.clearance,
      progress: coord.sectorProgress,
      hudSnapshot: getSectorClearanceHudSnapshot(empty.clearance),
    };
  }

  const rawResumeFloor = options.floorIndex ?? getFloorCheckpoint(coord.sectorProgress, zoneId);
  const resumeFloor = Number.isFinite(rawResumeFloor)
    ? Math.max(1, Math.min(totalFloors, Math.floor(rawResumeFloor)))
    : 1;

  const { spawnEvaluation, clearance } = prepareFloorSpawnAndClearance(
    zoneId,
    candidates,
    safeEntry,
    options,
  );

  const progressResult = markZoneInProgress(coord.sectorProgress, zoneId);
  coord.sectorProgress = progressResult.state;

  if (coord.hubLoop.phase === 'extracted' || coord.hubLoop.phase === 'dead') {
    returnToHub(coord.hubLoop);
  }
  if (coord.hubLoop.phase === 'hub') {
    deployToSector01(coord.hubLoop, {
      atGate: true,
      startingScrip: options.startingScrip,
    });
  }

  coord.activeZoneId = zoneId;
  coord.activeFloor = resumeFloor;
  coord.activeTotalFloors = totalFloors;
  coord.activeClearance = clearance;
  coord.activeSpawnEvaluation = spawnEvaluation;
  coord.activeEntryPoint = safeEntry;

  return {
    ok: true,
    zoneId,
    currentFloor: resumeFloor,
    totalFloors,
    spawnEvaluation,
    acceptedHostiles: spawnEvaluation.accepted,
    clearance,
    progress: coord.sectorProgress,
    hudSnapshot: getSectorClearanceHudSnapshot(clearance),
  };
}

/**
 * Advances the active Sector 1 zone run by one or more fixed 1/60 s simulation steps:
 * - Processes hostile defeats / live hostile coordinates.
 * - Tracks straggler minimap pings when `1..5` hostiles remain.
 * - Advances the 120-step summon telegraph once emptied and summons the local boss.
 * - Synchronizes `sectorProgress` and advances `hubLoop` ticks / haul.
 */
export function stepSector1ZoneRun(
  coord: SectorRunCoordinator,
  opts: StepSector1ZoneRunOptions = {},
): StepSector1ZoneRunResult {
  const clearance = coord.activeClearance;
  const zoneId = coord.activeZoneId;
  if (!clearance || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      tick: coord.tick,
      zoneId: null,
      clearanceEvents: [],
      progressEvents: [],
      stragglerPingsActive: false,
      stragglerPings: [],
      bossState: null,
      bossSummonTelegraph: 0,
      exitGateUnlocked: false,
      hudSnapshot: null,
    };
  }

  const totalSteps = Math.max(1, Math.floor(opts.steps ?? 1));
  const clearanceEvents: SectorClearanceEvent[] = [];
  const progressEvents: SectorProgressEvent[] = [];

  if (opts.haul && coord.hubLoop.phase === 'deployed') {
    collectRunHaul(coord.hubLoop, opts.haul);
  }

  for (let i = 0; i < totalSteps; i++) {
    coord.tick += 1;
    stepHubLoop(coord.hubLoop, 1);

    let enteredTelegraphFromDefeat = false;

    if (i === 0) {
      const prevBossState = clearance.bossState;

      if (opts.defeatedHostileIds && opts.defeatedHostileIds.length > 0) {
        for (const hostileId of opts.defeatedHostileIds) {
          const emitted = onHostileDefeated(clearance, {
            hostileId,
            playerPos: opts.playerPos,
            walkableTiles: opts.walkableTiles,
          });
          for (const ev of emitted) clearanceEvents.push(ev);
        }
      }

      if (opts.defeatCount !== undefined && opts.defeatCount > 0) {
        const emitted = onHostileDefeated(clearance, {
          count: opts.defeatCount,
          playerPos: opts.playerPos,
          walkableTiles: opts.walkableTiles,
        });
        for (const ev of emitted) clearanceEvents.push(ev);
      }

      if (prevBossState === 'dormant' && clearance.bossState === 'telegraphing') {
        enteredTelegraphFromDefeat = true;
      }
    }

    if (enteredTelegraphFromDefeat) {
      clearance.tick += 1;
    } else {
      const stepInput =
        i === 0
          ? {
              aliveHostiles: opts.aliveHostiles,
              playerPos: opts.playerPos,
              walkableTiles: opts.walkableTiles,
            }
          : {
              playerPos: opts.playerPos,
              walkableTiles: opts.walkableTiles,
            };
      const stepEmitted = stepSectorClearance(clearance, stepInput);
      for (const ev of stepEmitted) clearanceEvents.push(ev);
    }

    const syncResult = syncZoneFromSectorClearance(coord.sectorProgress, {
      zoneId,
      remainingHostiles: clearance.remainingHostiles,
      clearancePct: clearance.clearancePct,
      mapEmptied: clearance.sectorCleared,
      bossDefeated: clearance.bossState === 'defeated',
      tick: coord.tick,
    });
    coord.sectorProgress = syncResult.state;
    for (const ev of syncResult.events) progressEvents.push(ev);
  }

  return {
    ok: true,
    tick: coord.tick,
    zoneId,
    clearanceEvents,
    progressEvents,
    stragglerPingsActive: clearance.stragglerPingsActive,
    stragglerPings: clearance.stragglerPings.map((p) => ({ ...p })),
    bossState: clearance.bossState,
    bossSummonTelegraph: clearance.bossSummonTelegraph,
    exitGateUnlocked: clearance.exitGateUnlocked,
    hudSnapshot: getSectorClearanceHudSnapshot(clearance),
  };
}

function syncHubLoopOnZoneClear(coord: SectorRunCoordinator, lootPayout: BossLootPayout | null): void {
  const loop = coord.hubLoop;
  if (loop.phase !== 'deployed' || !loop.activeRun) {
    return;
  }

  if (lootPayout) {
    collectRunHaul(loop, { scrip: lootPayout.scrip });
  }

  const overview = getSector1Overview(coord.sectorProgress);
  if (overview.allCleared) {
    while (loop.activeRun && loop.activeRun.currentWing < 5) {
      const adv = advanceSectorWing(loop);
      if (!adv.ok) break;
    }
    defeatSector01Boss(loop);
    reachBossVaultExit(loop);
    extractFromSector01(loop, { atExitPortal: true, returnToHub: false });
    return;
  }

  const targetWing = Math.min(4, 1 + overview.clearedCount);
  while (loop.activeRun && loop.activeRun.currentWing < targetWing) {
    const adv = advanceSectorWing(loop);
    if (!adv.ok) break;
  }
}

/**
 * Records defeat of the summoned local boss in the active Sector 1 zone:
 * - Unlocks the exit gate and awards guaranteed boss loot in `sectorClearance`.
 * - Marks the zone `'cleared'` in `sectorProgress`, emitting `zoneCleared` and
 *   `nextHubUnlocked` (`hub_foundry`) once all 3 Sector 1 zones are cleared.
 */
export function defeatLocalBoss(
  coord: SectorRunCoordinator,
  options: DefeatLocalBossOptions = {},
): DefeatLocalBossResult {
  const clearance = coord.activeClearance;
  const zoneId = coord.activeZoneId;
  const overviewBefore = getSector1Overview(coord.sectorProgress);

  if (!clearance || !zoneId) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      clearanceEvents: [],
      progressEvents: [],
      nextHubUnlocked: null,
      exitGateUnlocked: false,
      guaranteedBossLootAwarded: false,
      bossLootPayout: null,
      canAccessOutpost2: coord.sectorProgress.canAccessOutpost2,
      overview: overviewBefore,
    };
  }

  if (clearance.bossState !== 'boss_active') {
    return {
      ok: false,
      reason: clearance.bossState === 'defeated' ? 'boss_already_defeated' : 'boss_not_active',
      zoneId,
      clearanceEvents: [],
      progressEvents: [],
      nextHubUnlocked: null,
      exitGateUnlocked: clearance.exitGateUnlocked,
      guaranteedBossLootAwarded: clearance.guaranteedBossLootAwarded,
      bossLootPayout: clearance.bossLootPayout,
      canAccessOutpost2: coord.sectorProgress.canAccessOutpost2,
      overview: overviewBefore,
    };
  }

  const clearanceEvents = onLocalBossDefeated(clearance, options);
  const syncResult = syncZoneFromSectorClearance(coord.sectorProgress, {
    zoneId,
    remainingHostiles: clearance.remainingHostiles,
    clearancePct: clearance.clearancePct,
    mapEmptied: clearance.sectorCleared,
    bossDefeated: true,
    tick: coord.tick,
  });
  coord.sectorProgress = syncResult.state;

  syncHubLoopOnZoneClear(coord, clearance.bossLootPayout);

  return {
    ok: true,
    zoneId,
    clearanceEvents,
    progressEvents: syncResult.events,
    nextHubUnlocked: syncResult.nextHubUnlocked,
    exitGateUnlocked: clearance.exitGateUnlocked,
    guaranteedBossLootAwarded: clearance.guaranteedBossLootAwarded,
    bossLootPayout: clearance.bossLootPayout,
    canAccessOutpost2: coord.sectorProgress.canAccessOutpost2,
    overview: getSector1Overview(coord.sectorProgress),
  };
}

/**
 * Advances the active Sector 1 run down one sequential floor (`1..totalFloors`) and refreshes
 * `activeClearance` for the new floor.
 */
export function descendZoneFloor(
  coord: SectorRunCoordinator,
  nextFloorCandidates: readonly SpawnCandidate[] = [],
  options: StartSector1ZoneRunOptions = {},
): DescendZoneFloorResult {
  const zoneId = coord.activeZoneId;
  const fromFloor = coord.activeFloor;
  const totalFloors = coord.activeTotalFloors;
  if (!zoneId || fromFloor === null || totalFloors === null) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      fromFloor: null,
      toFloor: null,
      totalFloors: null,
      clearance: null,
    };
  }
  if (fromFloor >= totalFloors) {
    return {
      ok: false,
      reason: 'already_on_final_floor',
      zoneId,
      fromFloor,
      toFloor: fromFloor,
      totalFloors,
      clearance: coord.activeClearance,
    };
  }

  const toFloor = fromFloor + 1;
  const safeEntry = coord.activeEntryPoint ?? { x: 0, z: 0 };
  const { spawnEvaluation, clearance } = prepareFloorSpawnAndClearance(
    zoneId,
    nextFloorCandidates,
    safeEntry,
    options,
  );

  coord.activeFloor = toFloor;
  coord.activeClearance = clearance;
  coord.activeSpawnEvaluation = spawnEvaluation;

  return {
    ok: true,
    zoneId,
    fromFloor,
    toFloor,
    totalFloors,
    clearance,
  };
}

/**
 * Extracts from the active Sector 1 zone run, saving `activeFloor` into `floorCheckpoints`
 * so the next deployment into that zone resumes on the extracted floor.
 */
export function extractZoneRun(coord: SectorRunCoordinator): ExtractZoneRunResult {
  const zoneId = coord.activeZoneId;
  const currentFloor = coord.activeFloor;
  if (!zoneId || currentFloor === null) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: coord.sectorProgress,
    };
  }

  coord.sectorProgress = saveFloorCheckpoint(coord.sectorProgress, zoneId, currentFloor);
  const savedFloor = getFloorCheckpoint(coord.sectorProgress, zoneId);

  if (coord.hubLoop.phase === 'extracted') {
    returnToHub(coord.hubLoop);
  } else if (coord.hubLoop.phase === 'deployed') {
    const scripTransferred = Math.max(0, Math.floor(coord.hubLoop.carriedScrip));
    coord.hubLoop.hubStorage.scrip += scripTransferred;
    coord.hubLoop.carriedScrip = 0;
    coord.hubLoop.activeRun = null;
    coord.hubLoop.phase = 'hub';
    coord.hubLoop.location = 'outpost_04';
    coord.hubLoop.spawnZone = 'gate';
  }

  coord.activeZoneId = null;
  coord.activeFloor = null;
  coord.activeTotalFloors = null;
  coord.activeClearance = null;
  coord.activeSpawnEvaluation = null;
  coord.activeEntryPoint = null;
  coord.currentHubId = OUTPOST_1_HUB_ID;

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: coord.sectorProgress,
  };
}

/** Records Vesper Kroll's Sector 01 transit authorization on the coordinator's progress state. */
export function authorizeCoordinatorKrollTransit(
  coord: SectorRunCoordinator,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  const res = authorizeKrollTransit(coord.sectorProgress, { tick: options.tick ?? coord.tick });
  coord.sectorProgress = res.state;
  return res;
}

/** Records the Final Outpost-04 Telemetry Seal on the coordinator's progress state. */
export function signCoordinatorTelemetrySeal(
  coord: SectorRunCoordinator,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  const res = signOutpostTelemetrySeal(coord.sectorProgress, { tick: options.tick ?? coord.tick });
  coord.sectorProgress = res.state;
  return res;
}

/** Applies pre-exit Outpost II authorization flags on the coordinator's progress state. */
export function authorizeCoordinatorOutpost2Exit(
  coord: SectorRunCoordinator,
  options: AuthorizeOutpost2ExitOptions = {},
): AuthorizeOutpost2Result {
  const res = authorizeOutpost2Exit(coord.sectorProgress, {
    ...options,
    tick: options.tick ?? coord.tick,
  });
  coord.sectorProgress = res.state;
  return res;
}

/**
 * Enforces `canTravelToHub` so Outpost II (`hub_foundry`) remains blocked until
 * all 3 Sector 1 zones (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) are cleared
 * AND both pre-exit lore authorizations are completed (`'authorized_open'`).
 */
export function tryDeployToHub(coord: SectorRunCoordinator, hubId: HubId | string): TryDeployToHubResult {
  const travelCheck = canTravelToHub(coord.sectorProgress, hubId);
  if (!travelCheck.allowed) {
    return {
      ok: false,
      allowed: false,
      hubId,
      currentHubId: coord.currentHubId,
      remainingZoneIds: travelCheck.remainingZoneIds,
      reason: travelCheck.reason,
      ...(travelCheck.prompt !== undefined ? { prompt: travelCheck.prompt } : {}),
    };
  }

  if (coord.hubLoop.phase === 'extracted' || coord.hubLoop.phase === 'dead') {
    returnToHub(coord.hubLoop);
  }

  coord.currentHubId = hubId as HubId;
  return {
    ok: true,
    allowed: true,
    hubId,
    currentHubId: coord.currentHubId,
    remainingZoneIds: [],
    reason: null,
  };
}

/**
 * Applies damage to K-04 in the active Sector 1 run and resolves Outpost-04 Med-Bay
 * recovery on lethal damage without regressing previously cleared Sector 1 zones,
 * while resetting the active zone's floor checkpoint back to Floor `1`.
 */
export function applyZonePlayerDamage(
  coord: SectorRunCoordinator,
  damage: number,
): { readonly ok: boolean; readonly playerHp: number; readonly isDead: boolean; readonly reason?: string } {
  const dmgResult = applyPlayerDamage(coord.hubLoop, damage);
  if (!dmgResult.ok) {
    return {
      ok: false,
      playerHp: coord.hubLoop.playerHp,
      isDead: false,
      reason: dmgResult.reason,
    };
  }

  if (dmgResult.isDead) {
    if (coord.activeZoneId) {
      coord.sectorProgress = resetFloorCheckpointOnDeath(coord.sectorProgress, coord.activeZoneId);
    }
    resolvePlayerDeath(coord.hubLoop);
    coord.activeZoneId = null;
    coord.activeFloor = null;
    coord.activeTotalFloors = null;
    coord.activeClearance = null;
    coord.activeSpawnEvaluation = null;
    coord.activeEntryPoint = null;
    coord.currentHubId = OUTPOST_1_HUB_ID;
  }

  return {
    ok: true,
    playerHp: coord.hubLoop.playerHp,
    isDead: dmgResult.isDead,
  };
}

/** Returns a deterministic, timestamp-free snapshot of the Sector 1 campaign coordinator. */
export function snapshotSectorRunCoordinator(coord: SectorRunCoordinator): SectorRunCoordinatorSnapshot {
  return {
    seed: coord.seed,
    tick: coord.tick,
    currentHubId: coord.currentHubId,
    activeZoneId: coord.activeZoneId,
    activeFloor: coord.activeFloor,
    activeTotalFloors: coord.activeTotalFloors,
    outpost2GateState: coord.sectorProgress.outpost2GateState,
    canAccessOutpost2: coord.sectorProgress.canAccessOutpost2,
    floorCheckpoints: { ...coord.sectorProgress.floorCheckpoints },
    overview: getSector1Overview(coord.sectorProgress),
    clearance: coord.activeClearance ? getSectorClearanceHudSnapshot(coord.activeClearance) : null,
    hubLoop: snapshotHubLoop(coord.hubLoop),
  };
}
