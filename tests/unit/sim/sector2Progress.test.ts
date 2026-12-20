import { describe, expect, test } from 'vitest';
import {
  attemptSector2Backtrack,
  authorizeFoundryTransit,
  authorizeOutpost3Exit,
  canTravelFromSector2ToHub,
  createSector2ProgressState,
  createSector2ZoneRunState,
  defeatSector2FinalFloorBoss,
  deploySector2Zone,
  descendSector2Floor,
  extractSector2Zone,
  getSector2FloorCheckpoint,
  getSector2Overview,
  getSector2ZoneFloorCount,
  getSector2ZoneSpec,
  isSector2ZoneUnlocked,
  markSector2ZoneCleared,
  markSector2ZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
  OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
  onSector2HostileDefeated,
  onSector2PlayerDeath,
  parseSector2Progress,
  parseSector2ProgressOrDefault,
  resetSector2FloorCheckpointOnDeath,
  resolveSector2BossLevel,
  resolveSector2ZoneLevel,
  SECTOR2_FIXED_ZONE_LEVELS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LABELS,
  SECTOR2_ZONE_MAX_FLOORS,
  Sector2ProgressSchema,
  saveSector2FloorCheckpoint,
  signFoundryTelemetrySeal,
  stepSector2ZoneRun,
  syncSector2ZoneFromSectorClearance,
} from '../../../src/sim/systems/sector2Progress';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';

const WALKABLE_TILES = [
  { x: 0, z: 0, walkable: true },
  { x: 12, z: 0, walkable: true },
  { x: 16, z: 4, walkable: true },
];

describe('Sector 2 progression, canonical levels, descent, checkpoints, boss summon, and Outpost III lore gate', () => {
  test('Sector 2 zones start uncleared with canonical specs and Outpost III locked', () => {
    const state = createSector2ProgressState();

    expect(state.outpost3GateState).toBe('locked_zones');
    expect(state.foundryTransitAuthorized).toBe(false);
    expect(state.foundryTelemetrySealSigned).toBe(false);
    expect(state.canAccessOutpost3).toBe(false);
    expect(state.floorCheckpoints).toEqual({});
    expect(state.unlockedHubs).toEqual([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
    expect(SECTOR2_ZONE_IDS).toEqual(['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']);

    for (const zoneId of SECTOR2_ZONE_IDS) {
      expect(state.zones[zoneId]).toEqual({
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      });
    }

    const overview = getSector2Overview(state);
    expect(overview.clearedCount).toBe(0);
    expect(overview.inProgressCount).toBe(0);
    expect(overview.unclearedCount).toBe(3);
    expect(overview.totalCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual(['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']);
    expect(overview.allCleared).toBe(false);
    expect(overview.outpost3GateState).toBe('locked_zones');
    expect(overview.canAccessOutpost3).toBe(false);
    expect(overview.summaryLabel).toBe('0 / 3 ZONES CLEARED');
  });

  test('Canonical fixed Zone levels (7 / 9 / 11), +3 bosses (10 / 12 / 14), and fixed 3 / 4 / 5 floors', () => {
    expect(SECTOR2_ZONE_MAX_FLOORS).toEqual({
      sodium_lightbox: 3,
      ferrofluid_forge: 4,
      amber_dew: 5,
    });
    expect(SECTOR2_FIXED_ZONE_LEVELS).toEqual({
      sodium_lightbox: 7,
      ferrofluid_forge: 9,
      amber_dew: 11,
    });

    expect(getSector2ZoneFloorCount('sodium_lightbox')).toBe(3);
    expect(getSector2ZoneFloorCount('ferrofluid_forge')).toBe(4);
    expect(getSector2ZoneFloorCount('amber_dew')).toBe(5);

    expect(getSector2ZoneSpec('sodium_lightbox')).toMatchObject({
      campaignZoneNumber: 4,
      floors: 3,
      fixedZoneLevel: 7,
      bossId: 'monolith_arbiter',
      bossName: 'MONOLITH ARBITER',
      fixedBossLevel: 10,
    });
    expect(getSector2ZoneSpec('ferrofluid_forge')).toMatchObject({
      campaignZoneNumber: 5,
      floors: 4,
      fixedZoneLevel: 9,
      bossId: 'copper_oxide_king',
      bossName: 'COPPER-OXIDE PRIME',
      fixedBossLevel: 12,
    });
    expect(getSector2ZoneSpec('amber_dew')).toMatchObject({
      campaignZoneNumber: 6,
      floors: 5,
      fixedZoneLevel: 11,
      bossId: 'amber_hydra',
      bossName: 'AMBER MANIFOLD',
      fixedBossLevel: 14,
    });

    // Dynamic scaling OFF by default during initial campaign pass (ignores playerLevel)
    expect(resolveSector2ZoneLevel('sodium_lightbox', { playerLevel: 18 })).toBe(7);
    expect(resolveSector2BossLevel('sodium_lightbox', { playerLevel: 18 })).toBe(10);
    expect(resolveSector2ZoneLevel('ferrofluid_forge', { dynamicScaling: false, playerLevel: 25 })).toBe(9);
    expect(resolveSector2BossLevel('amber_dew', { dynamicScaling: false, playerLevel: 25 })).toBe(14);

    // Dynamic scaling ON (post-15-zones mode) scales to playerLevel (+3 boss)
    expect(resolveSector2ZoneLevel('sodium_lightbox', { dynamicScaling: true, playerLevel: 27 })).toBe(27);
    expect(resolveSector2BossLevel('sodium_lightbox', { dynamicScaling: true, playerLevel: 27 })).toBe(30);
  });

  test('Sequential Sector 2 zone unlock enforces sodium_lightbox -> ferrofluid_forge -> amber_dew', () => {
    let state = createSector2ProgressState();

    expect(isSector2ZoneUnlocked(state, 'sodium_lightbox')).toBe(true);
    expect(isSector2ZoneUnlocked(state, 'ferrofluid_forge')).toBe(false);
    expect(isSector2ZoneUnlocked(state, 'amber_dew')).toBe(false);

    // In-progress sodium_lightbox does not unlock ferrofluid_forge
    state = markSector2ZoneInProgress(state, 'sodium_lightbox').state;
    expect(isSector2ZoneUnlocked(state, 'ferrofluid_forge')).toBe(false);
    expect(isSector2ZoneUnlocked(state, 'amber_dew')).toBe(false);

    // Deploying to locked zones via Sector2ZoneRunState is blocked
    const runState = createSector2ZoneRunState(state);
    const lockedDeploy = deploySector2Zone(runState, {
      zoneId: 'ferrofluid_forge',
      zoneSeed: 202,
      initialHostiles: 4,
    });
    expect(lockedDeploy.ok).toBe(false);
    expect(lockedDeploy.reason).toBe('zone_locked');
    expect(lockedDeploy.descent).toBeNull();

    // Clearing sodium_lightbox unlocks ferrofluid_forge only
    state = markSector2ZoneCleared(state, 'sodium_lightbox', { tick: 100 }).state;
    expect(isSector2ZoneUnlocked(state, 'sodium_lightbox')).toBe(true);
    expect(isSector2ZoneUnlocked(state, 'ferrofluid_forge')).toBe(true);
    expect(isSector2ZoneUnlocked(state, 'amber_dew')).toBe(false);

    // Clearing ferrofluid_forge unlocks amber_dew
    state = markSector2ZoneCleared(state, 'ferrofluid_forge', { tick: 200 }).state;
    expect(isSector2ZoneUnlocked(state, 'amber_dew')).toBe(true);
  });

  test('Zone transitions to in_progress and cleared only upon mapEmptied and bossDefeated', () => {
    const initial = createSector2ProgressState();

    const started = markSector2ZoneInProgress(initial, 'sodium_lightbox');
    expect(started.changed).toBe(true);
    expect(started.cleared).toBe(false);
    expect(started.state.zones.sodium_lightbox.status).toBe('in_progress');
    expect(initial.zones.sodium_lightbox.status).toBe('uncleared');

    // Emptying map without defeating boss keeps zone in_progress
    const mapOnly = markSector2ZoneCleared(started.state, 'sodium_lightbox', {
      mapEmptied: true,
      bossDefeated: false,
      tick: 50,
    });
    expect(mapOnly.cleared).toBe(false);
    expect(mapOnly.state.zones.sodium_lightbox).toEqual({
      status: 'in_progress',
      mapEmptied: true,
      bossDefeated: false,
    });
    expect(mapOnly.events).toEqual([]);

    // Defeating boss completes clearance
    const completed = markSector2ZoneCleared(mapOnly.state, 'sodium_lightbox', {
      bossDefeated: true,
      tick: 120,
    });
    expect(completed.changed).toBe(true);
    expect(completed.cleared).toBe(true);
    expect(completed.state.zones.sodium_lightbox).toEqual({
      status: 'cleared',
      mapEmptied: true,
      bossDefeated: true,
    });
    expect(completed.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'sodium_lightbox',
        bossDefeated: true,
        tick: 120,
      },
    ]);

    // Idempotent and monotonic against regression
    expect(markSector2ZoneCleared(completed.state, 'sodium_lightbox', { tick: 150 }).changed).toBe(false);
    expect(markSector2ZoneInProgress(completed.state, 'sodium_lightbox').changed).toBe(false);

    // syncSector2ZoneFromSectorClearance bridges remainingHostiles + bossDefeated
    let synced = completed.state;
    const partial = syncSector2ZoneFromSectorClearance(synced, {
      zoneId: 'ferrofluid_forge',
      remainingHostiles: 3,
      clearancePct: 70,
      bossDefeated: false,
      tick: 200,
    });
    synced = partial.state;
    expect(synced.zones.ferrofluid_forge.status).toBe('in_progress');

    const cleared = syncSector2ZoneFromSectorClearance(synced, {
      zoneId: 'ferrofluid_forge',
      remainingHostiles: 0,
      clearancePct: 100,
      bossDefeated: true,
      tick: 300,
    });
    expect(cleared.cleared).toBe(true);
    expect(cleared.state.zones.ferrofluid_forge.status).toBe('cleared');
  });

  test('One-way floor descent (3/4/5 floors), sealed floor backtrack block, and 120-step final-floor boss summon', () => {
    const runState = createSector2ZoneRunState();
    const deploy = deploySector2Zone(runState, {
      zoneId: 'sodium_lightbox',
      zoneSeed: 777,
      initialHostiles: 2,
      playerPos: { x: 0, z: 0 },
      walkableTiles: WALKABLE_TILES,
    });

    expect(deploy.ok).toBe(true);
    expect(deploy.totalFloors).toBe(3);
    expect(deploy.currentFloor).toBe(1);
    expect(deploy.zoneLevel).toBe(7);
    expect(deploy.bossLevel).toBe(10);
    expect(deploy.bossName).toBe('MONOLITH ARBITER');
    expect(runState.descent?.sealedFloors).toEqual([]);

    // Cannot descend while hostiles remain
    expect(descendSector2Floor(runState, 2)).toEqual([]);
    expect(runState.descent?.currentFloor).toBe(1);

    // Clear Floor 1 -> opens Descent Gate, boss remains dormant
    onSector2HostileDefeated(runState);
    onSector2HostileDefeated(runState);
    expect(runState.descent?.descentGateOpen).toBe(true);
    expect(runState.descent?.activeClearance.bossState).toBe('dormant');

    // Stepping 150 ticks on non-final cleared floor never summons boss
    stepSector2ZoneRun(runState, 150);
    expect(runState.descent?.activeClearance.bossState).toBe('dormant');

    // Descend 1 -> 2; Floor 1 is sealed and backtracking is rejected
    const desc1to2 = descendSector2Floor(runState, 2);
    expect(desc1to2[0]?.type).toBe('floorDescended');
    expect(runState.descent?.currentFloor).toBe(2);
    expect(runState.descent?.sealedFloors).toEqual([1]);
    expect(attemptSector2Backtrack(runState, 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 2,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });
    expect(attemptSector2Backtrack(runState, 3)).toEqual({
      allowed: false,
      targetFloor: 3,
      currentFloor: 2,
      reason: 'FLOOR_NOT_REACHED',
    });

    // Clear Floor 2 and descend 2 -> 3 (final floor)
    onSector2HostileDefeated(runState);
    onSector2HostileDefeated(runState);
    descendSector2Floor(runState, 2);
    expect(runState.descent?.currentFloor).toBe(3);
    expect(runState.descent?.sealedFloors).toEqual([1, 2]);

    // Clear Floor 3 hostiles -> enters exact 120-step boss summon telegraph
    onSector2HostileDefeated(runState);
    const telegraphEvents = onSector2HostileDefeated(runState);
    expect(telegraphEvents[0]?.type).toBe('finalFloorBossTelegraphStarted');
    expect(runState.descent?.floorStatus).toBe('boss_telegraphing');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(BOSS_SUMMON_TELEGRAPH_STEPS);
    expect(BOSS_SUMMON_TELEGRAPH_STEPS).toBe(120);

    // 119 steps -> still telegraphing
    stepSector2ZoneRun(runState, 119);
    expect(runState.descent?.floorStatus).toBe('boss_telegraphing');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(1);

    // Step 120 -> summons final-floor boss
    const summonEvents = stepSector2ZoneRun(runState, 1);
    expect(summonEvents.some((e) => e.type === 'finalFloorBossSummoned')).toBe(true);
    expect(runState.descent?.floorStatus).toBe('boss_active');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(0);

    // Defeating final-floor boss opens extraction gate and marks zone cleared
    const bossKill = defeatSector2FinalFloorBoss(runState);
    expect(bossKill.ok).toBe(true);
    expect(runState.descent?.extractionGateOpen).toBe(true);
    expect(runState.progress.zones.sodium_lightbox.status).toBe('cleared');
    expect(isSector2ZoneUnlocked(runState.progress, 'ferrofluid_forge')).toBe(true);
  });

  test('Extract checkpoint saves/resumes floor and player death resets active zone checkpoint to Floor 1', () => {
    let progress = markSector2ZoneCleared(createSector2ProgressState(), 'sodium_lightbox').state;
    expect(getSector2FloorCheckpoint(progress, 'ferrofluid_forge')).toBe(1);

    // Direct pure helpers clamp to fixed 3 / 4 / 5 floor ceilings
    progress = saveSector2FloorCheckpoint(progress, 'sodium_lightbox', 99);
    expect(getSector2FloorCheckpoint(progress, 'sodium_lightbox')).toBe(3);

    const runState = createSector2ZoneRunState(progress);
    const deploy1 = deploySector2Zone(runState, {
      zoneId: 'ferrofluid_forge',
      zoneSeed: 901,
      initialHostiles: 1,
    });
    expect(deploy1.totalFloors).toBe(4);
    expect(deploy1.currentFloor).toBe(1);

    // Clear Floor 1 & 2 -> descend to Floor 3, then extract
    onSector2HostileDefeated(runState);
    descendSector2Floor(runState, 1);
    onSector2HostileDefeated(runState);
    descendSector2Floor(runState, 2);
    expect(runState.descent?.currentFloor).toBe(3);

    const extracted = extractSector2Zone(runState);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(3);
    expect(getSector2FloorCheckpoint(runState.progress, 'ferrofluid_forge')).toBe(3);
    expect(runState.activeZoneId).toBeNull();

    // Next deployment into ferrofluid_forge resumes directly at Floor 3
    const resumed = deploySector2Zone(runState, {
      zoneId: 'ferrofluid_forge',
      zoneSeed: 902,
      initialHostiles: 2,
    });
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(3);
    expect(resumed.descent?.sealedFloors).toEqual([1, 2]);

    // Player death resets ferrofluid_forge checkpoint back to Floor 1, preserving sodium_lightbox checkpoint
    const death = onSector2PlayerDeath(runState);
    expect(death.ok).toBe(true);
    expect(death.zoneId).toBe('ferrofluid_forge');
    expect(death.resetFloor).toBe(1);
    expect(getSector2FloorCheckpoint(runState.progress, 'ferrofluid_forge')).toBe(1);
    expect(getSector2FloorCheckpoint(runState.progress, 'sodium_lightbox')).toBe(3);

    // Re-deploying after death starts back at Floor 1
    const afterDeath = deploySector2Zone(runState, {
      zoneId: 'ferrofluid_forge',
      zoneSeed: 903,
      initialHostiles: 2,
    });
    expect(afterDeath.currentFloor).toBe(1);
    expect(afterDeath.descent?.sealedFloors).toEqual([]);

    // Direct death helper is also safe and isolated per zone
    const manualSave = saveSector2FloorCheckpoint(runState.progress, 'ferrofluid_forge', 4);
    expect(getSector2FloorCheckpoint(manualSave, 'ferrofluid_forge')).toBe(4);
    const manualReset = resetSector2FloorCheckpointOnDeath(manualSave, 'ferrofluid_forge');
    expect(getSector2FloorCheckpoint(manualReset, 'ferrofluid_forge')).toBe(1);
  });

  test('Clearing 3rd Sector 2 zone enters awaiting_exit_lore; completing Outpost II lore opens Outpost III (hub_gallery)', () => {
    let state = createSector2ProgressState();

    // Travel to Outpost I & II allowed; Outpost III and later hubs blocked
    expect(canTravelFromSector2ToHub(state, OUTPOST_1_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector2ToHub(state, OUTPOST_2_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector2ToHub(state, OUTPOST_3_HUB_ID)).toEqual({
      allowed: false,
      hubId: 'hub_gallery',
      remainingZoneIds: ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
      reason: 'Outpost III locked until Sector 2 zones clear: sodium_lightbox, ferrofluid_forge, amber_dew',
    });
    expect(canTravelFromSector2ToHub(state, 'hub_bleach').allowed).toBe(false);
    expect(canTravelFromSector2ToHub(state, 'unknown_hub').allowed).toBe(false);

    // Authorizing lore early before 3/3 zones clear never opens Outpost III
    const earlyAuth = authorizeOutpost3Exit(state, { tick: 10 });
    expect(earlyAuth.state.foundryTransitAuthorized).toBe(true);
    expect(earlyAuth.state.foundryTelemetrySealSigned).toBe(true);
    expect(earlyAuth.state.outpost3GateState).toBe('locked_zones');
    expect(earlyAuth.state.canAccessOutpost3).toBe(false);

    // Clear Zone 1 -> Zone 2 -> Zone 3 without lore flags
    state = markSector2ZoneCleared(state, 'sodium_lightbox', { tick: 100 }).state;
    expect(state.outpost3GateState).toBe('locked_zones');
    state = markSector2ZoneCleared(state, 'ferrofluid_forge', { tick: 200 }).state;
    expect(state.outpost3GateState).toBe('locked_zones');

    const third = markSector2ZoneCleared(state, 'amber_dew', { tick: 360 });
    expect(third.changed).toBe(true);
    expect(third.cleared).toBe(true);
    expect(third.state.outpost3GateState).toBe('awaiting_exit_lore');
    expect(third.state.canAccessOutpost3).toBe(false);
    expect(third.state.unlockedHubs).not.toContain('hub_gallery');
    expect(third.nextHubUnlocked).toBeNull();
    expect(third.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'amber_dew',
        bossDefeated: true,
        tick: 360,
      },
    ]);

    // While awaiting_exit_lore, hub_gallery travel returns AWAITING_EXIT_LORE + prompt
    expect(canTravelFromSector2ToHub(third.state, 'hub_gallery')).toEqual({
      allowed: false,
      hubId: 'hub_gallery',
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
    });

    // Step 1: Foundry transit authorization alone stays awaiting_exit_lore
    const afterTransit = authorizeFoundryTransit(third.state, { tick: 400 });
    expect(afterTransit.changed).toBe(true);
    expect(afterTransit.authorized).toBe(false);
    expect(afterTransit.outpost3GateState).toBe('awaiting_exit_lore');
    expect(afterTransit.nextHubUnlocked).toBeNull();

    // Step 2: Signing foundry telemetry seal transitions to authorized_open and emits nextHubUnlocked
    const afterSeal = signFoundryTelemetrySeal(afterTransit.state, { tick: 420 });
    expect(afterSeal.changed).toBe(true);
    expect(afterSeal.authorized).toBe(true);
    expect(afterSeal.outpost3GateState).toBe('authorized_open');
    expect(afterSeal.state.canAccessOutpost3).toBe(true);
    expect(afterSeal.state.unlockedHubs).toContain('hub_gallery');
    expect(afterSeal.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_gallery',
      triggeredByZoneId: 'amber_dew',
      tick: 420,
    });
    expect(canTravelFromSector2ToHub(afterSeal.state, 'hub_gallery')).toEqual({
      allowed: true,
      hubId: 'hub_gallery',
      remainingZoneIds: [],
      reason: null,
    });

    // Idempotent against duplicate calls
    expect(signFoundryTelemetrySeal(afterSeal.state, { tick: 450 }).changed).toBe(false);
    expect(markSector2ZoneCleared(afterSeal.state, 'amber_dew', { tick: 460 }).changed).toBe(false);

    // Reverse order (seal then transit) + single-call authorizeOutpost3Exit also work
    const sealFirst = signFoundryTelemetrySeal(third.state, { tick: 500 });
    expect(sealFirst.outpost3GateState).toBe('awaiting_exit_lore');
    const transitSecond = authorizeFoundryTransit(sealFirst.state, { tick: 510 });
    expect(transitSecond.outpost3GateState).toBe('authorized_open');
    expect(transitSecond.nextHubUnlocked?.hubId).toBe('hub_gallery');

    const singleCall = authorizeOutpost3Exit(third.state, { tick: 520 });
    expect(singleCall.authorized).toBe(true);
    expect(singleCall.outpost3GateState).toBe('authorized_open');

    const overview = getSector2Overview(singleCall.state);
    expect(overview.summaryLabel).toBe('3 / 3 ZONES CLEARED');
    expect(overview.allCleared).toBe(true);
    expect(overview.zones.map((z) => z.label)).toEqual([
      SECTOR2_ZONE_LABELS.sodium_lightbox,
      SECTOR2_ZONE_LABELS.ferrofluid_forge,
      SECTOR2_ZONE_LABELS.amber_dew,
    ]);
  });

  test('Sector2ProgressSchema supports defaults, tampering guards, legacy migration, and validation', () => {
    expect(Sector2ProgressSchema.parse(undefined)).toEqual(createSector2ProgressState());
    expect(Sector2ProgressSchema.parse({})).toEqual(createSector2ProgressState());
    expect(parseSector2Progress(null)).toEqual(createSector2ProgressState());

    // Tampered canAccessOutpost3 cannot bypass incomplete zones
    const tampered = Sector2ProgressSchema.parse({
      zones: {
        sodium_lightbox: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost3: true,
    });
    expect(tampered.outpost3GateState).toBe('locked_zones');
    expect(tampered.canAccessOutpost3).toBe(false);
    expect(tampered.unlockedHubs).toEqual(['projection_sanctuary', 'hub_foundry']);

    // All 3 cleared without lore flags enters awaiting_exit_lore
    const awaiting = Sector2ProgressSchema.parse({
      zones: {
        sodium_lightbox: { status: 'cleared', bossDefeated: true },
        ferrofluid_forge: { status: 'cleared', bossDefeated: true },
        amber_dew: { status: 'cleared', bossDefeated: true },
      },
    });
    expect(awaiting.outpost3GateState).toBe('awaiting_exit_lore');
    expect(awaiting.canAccessOutpost3).toBe(false);

    // Legacy save with all 3 cleared and canAccessOutpost3: true migrates cleanly to authorized_open
    const legacy = Sector2ProgressSchema.parse({
      zones: {
        sodium_lightbox: { status: 'cleared', bossDefeated: true },
        ferrofluid_forge: { status: 'cleared', bossDefeated: true },
        amber_dew: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost3: true,
      floorCheckpoints: { amber_dew: 4 },
    });
    expect(legacy.outpost3GateState).toBe('authorized_open');
    expect(legacy.foundryTransitAuthorized).toBe(true);
    expect(legacy.foundryTelemetrySealSigned).toBe(true);
    expect(legacy.canAccessOutpost3).toBe(true);
    expect(legacy.unlockedHubs).toContain('hub_gallery');
    expect(legacy.floorCheckpoints).toEqual({ amber_dew: 4 });

    // Invalid payloads rejected by parseSector2Progress and safely defaulted by parseSector2ProgressOrDefault
    const badInput = { zones: { sodium_lightbox: { status: 'bogus_status' } } };
    expect(parseSector2Progress(badInput)).toBeNull();
    expect(parseSector2ProgressOrDefault(badInput)).toEqual(createSector2ProgressState());
  });
});
