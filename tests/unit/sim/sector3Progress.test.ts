import { describe, expect, test } from 'vitest';
import {
  attemptSector3Backtrack,
  authorizeGalleryTransit,
  authorizeOutpost3ForSector3,
  authorizeOutpost4Exit,
  canTravelFromSector3ToHub,
  completeSector3PreExitBriefing,
  createSector3ProgressState,
  createSector3ZoneRunState,
  defeatSector3FinalFloorBoss,
  deploySector3Zone,
  descendSector3Floor,
  extractSector3Zone,
  getSector3FloorCheckpoint,
  getSector3Overview,
  getSector3ZoneConfig,
  getSector3ZoneFloorCount,
  isSector3ZoneUnlocked,
  markSector3ZoneCleared,
  markSector3ZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
  OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
  onSector3HostileDefeated,
  onSector3PlayerDeath,
  parseSector3Progress,
  parseSector3ProgressOrDefault,
  resetSector3FloorCheckpointOnDeath,
  resolveSector3BossLevel,
  resolveSector3ZoneLevel,
  SECTOR3_CODE,
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_ID,
  SECTOR3_NAME,
  SECTOR3_ZONE_CONFIGS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LABELS,
  SECTOR3_ZONE_MAX_FLOORS,
  Sector3ProgressSchema,
  saveSector3FloorCheckpoint,
  serializeSector3Progress,
  signGalleryTelemetrySeal,
  stepSector3ZoneRun,
  syncSector3ZoneFromSectorClearance,
} from '../../../src/sim/systems/sector3Progress';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';

const WALKABLE_TILES = [
  { x: 0, z: 0, walkable: true },
  { x: 12, z: 0, walkable: true },
  { x: 16, z: 4, walkable: true },
];

describe('Sector 3 progression, canonical levels, descent, checkpoints, boss summon, Outpost IV gate, and JSON round-trip', () => {
  test('Sector 3 zones start uncleared with canonical configs, Outpost III unauthorized, and Outpost IV locked', () => {
    const state = createSector3ProgressState();

    expect(SECTOR3_ID).toBe(3);
    expect(SECTOR3_CODE).toBe('III');
    expect(SECTOR3_NAME).toBe('SECTOR III — GALLERY & OPTIC');
    expect(state.outpost3Authorized).toBe(false);
    expect(state.outpost4GateState).toBe('locked_zones');
    expect(state.galleryTransitAuthorized).toBe(false);
    expect(state.galleryTelemetrySealSigned).toBe(false);
    expect(state.canAccessOutpost4).toBe(false);
    expect(state.floorCheckpoints).toEqual({});
    expect(state.unlockedHubs).toEqual([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
    expect(SECTOR3_ZONE_IDS).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);

    for (const zoneId of SECTOR3_ZONE_IDS) {
      expect(state.zones[zoneId]).toEqual({
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      });
    }

    const overview = getSector3Overview(state);
    expect(overview.clearedCount).toBe(0);
    expect(overview.inProgressCount).toBe(0);
    expect(overview.unclearedCount).toBe(3);
    expect(overview.totalCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);
    expect(overview.allCleared).toBe(false);
    expect(overview.outpost3Authorized).toBe(false);
    expect(overview.outpost4GateState).toBe('locked_zones');
    expect(overview.canAccessOutpost4).toBe(false);
    expect(overview.summaryLabel).toBe('0 / 3 ZONES CLEARED');
  });

  test('Canonical fixed Zone levels (13 / 15 / 17), +3 bosses (16 / 18 / 20), and fixed 3 / 4 / 5 floors', () => {
    expect(SECTOR3_ZONE_MAX_FLOORS).toEqual({
      bloom_gallery: 3,
      triptych_monolith: 4,
      polarized_prism: 5,
    });
    expect(SECTOR3_FIXED_ZONE_LEVELS).toEqual({
      bloom_gallery: 13,
      triptych_monolith: 15,
      polarized_prism: 17,
    });
    expect(SECTOR3_ZONE_LABELS).toEqual({
      bloom_gallery: 'BLOOM GALLERY',
      triptych_monolith: 'TRIPTYCH MONOLITH',
      polarized_prism: 'POLARIZED PRISM',
    });

    expect(getSector3ZoneFloorCount('bloom_gallery')).toBe(3);
    expect(getSector3ZoneFloorCount('triptych_monolith')).toBe(4);
    expect(getSector3ZoneFloorCount('polarized_prism')).toBe(5);

    expect(SECTOR3_ZONE_CONFIGS.bloom_gallery).toEqual(getSector3ZoneConfig('bloom_gallery'));
    expect(getSector3ZoneConfig('bloom_gallery')).toMatchObject({
      campaignZoneNumber: 7,
      floors: 3,
      fixedZoneLevel: 13,
      bossId: 'ultraviolet_choreographer',
      bossName: 'ULTRAVIOLET CHOREOGRAPHER',
      fixedBossLevel: 16,
    });
    expect(getSector3ZoneConfig('triptych_monolith')).toMatchObject({
      campaignZoneNumber: 8,
      floors: 4,
      fixedZoneLevel: 15,
      bossId: 'three_panel_warden',
      bossName: 'THE THREE-PANEL WARDEN',
      fixedBossLevel: 18,
    });
    expect(getSector3ZoneConfig('polarized_prism')).toMatchObject({
      campaignZoneNumber: 9,
      floors: 5,
      fixedZoneLevel: 17,
      bossId: 'ruby_chevron_prime',
      bossName: 'RUBY CHEVRON PRIME',
      fixedBossLevel: 20,
    });

    // Dynamic scaling OFF by default during initial campaign pass (ignores playerLevel)
    expect(resolveSector3ZoneLevel('bloom_gallery', { playerLevel: 24 })).toBe(13);
    expect(resolveSector3BossLevel('bloom_gallery', { playerLevel: 24 })).toBe(16);
    expect(resolveSector3ZoneLevel('triptych_monolith', { dynamicScaling: false, playerLevel: 30 })).toBe(15);
    expect(resolveSector3BossLevel('polarized_prism', { dynamicScaling: false, playerLevel: 30 })).toBe(20);

    // Dynamic scaling ON (post-15-zones mode) scales to playerLevel (+3 boss)
    expect(resolveSector3ZoneLevel('bloom_gallery', { dynamicScaling: true, playerLevel: 29 })).toBe(29);
    expect(resolveSector3BossLevel('bloom_gallery', { dynamicScaling: true, playerLevel: 29 })).toBe(32);
  });

  test('Sequential unlock enforces Outpost III -> bloom_gallery -> triptych_monolith -> polarized_prism', () => {
    let state = createSector3ProgressState();

    // All Sector 3 zones locked before Outpost III is authorized
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    const lockedRun = createSector3ZoneRunState(state);
    const outpostLockedDeploy = deploySector3Zone(lockedRun, {
      zoneId: 'bloom_gallery',
      zoneSeed: 301,
      initialHostiles: 3,
    });
    expect(outpostLockedDeploy.ok).toBe(false);
    expect(outpostLockedDeploy.reason).toBe('outpost3_locked');
    expect(outpostLockedDeploy.descent).toBeNull();

    // Authorizing Outpost III unlocks bloom_gallery only
    state = authorizeOutpost3ForSector3(state);
    expect(state.outpost3Authorized).toBe(true);
    expect(state.unlockedHubs).toContain(OUTPOST_3_HUB_ID);
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // In-progress bloom_gallery does not unlock triptych_monolith
    state = markSector3ZoneInProgress(state, 'bloom_gallery').state;
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    const runState = createSector3ZoneRunState(state);
    const lockedDeploy = deploySector3Zone(runState, {
      zoneId: 'triptych_monolith',
      zoneSeed: 302,
      initialHostiles: 4,
    });
    expect(lockedDeploy.ok).toBe(false);
    expect(lockedDeploy.reason).toBe('zone_locked');
    expect(lockedDeploy.descent).toBeNull();

    // Clearing bloom_gallery boss unlocks triptych_monolith only
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // Clearing triptych_monolith boss unlocks polarized_prism
    state = markSector3ZoneCleared(state, 'triptych_monolith', { tick: 200 }).state;
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(true);
  });

  test('Zone transitions to in_progress and cleared only upon mapEmptied and bossDefeated', () => {
    const initial = createSector3ProgressState({ outpost3Authorized: true });

    const started = markSector3ZoneInProgress(initial, 'bloom_gallery');
    expect(started.changed).toBe(true);
    expect(started.cleared).toBe(false);
    expect(started.state.zones.bloom_gallery.status).toBe('in_progress');
    expect(initial.zones.bloom_gallery.status).toBe('uncleared');

    // Emptying map without defeating boss keeps zone in_progress
    const mapOnly = markSector3ZoneCleared(started.state, 'bloom_gallery', {
      mapEmptied: true,
      bossDefeated: false,
      tick: 50,
    });
    expect(mapOnly.cleared).toBe(false);
    expect(mapOnly.state.zones.bloom_gallery).toEqual({
      status: 'in_progress',
      mapEmptied: true,
      bossDefeated: false,
    });
    expect(mapOnly.events).toEqual([]);

    // Defeating boss completes clearance
    const completed = markSector3ZoneCleared(mapOnly.state, 'bloom_gallery', {
      bossDefeated: true,
      tick: 120,
    });
    expect(completed.changed).toBe(true);
    expect(completed.cleared).toBe(true);
    expect(completed.state.zones.bloom_gallery).toEqual({
      status: 'cleared',
      mapEmptied: true,
      bossDefeated: true,
    });
    expect(completed.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'bloom_gallery',
        bossDefeated: true,
        tick: 120,
      },
    ]);

    // Idempotent and monotonic against regression
    expect(markSector3ZoneCleared(completed.state, 'bloom_gallery', { tick: 150 }).changed).toBe(false);
    expect(markSector3ZoneInProgress(completed.state, 'bloom_gallery').changed).toBe(false);

    // syncSector3ZoneFromSectorClearance bridges remainingHostiles + bossDefeated
    let synced = completed.state;
    const partial = syncSector3ZoneFromSectorClearance(synced, {
      zoneId: 'triptych_monolith',
      remainingHostiles: 3,
      clearancePct: 70,
      bossDefeated: false,
      tick: 200,
    });
    synced = partial.state;
    expect(synced.zones.triptych_monolith.status).toBe('in_progress');

    const cleared = syncSector3ZoneFromSectorClearance(synced, {
      zoneId: 'triptych_monolith',
      remainingHostiles: 0,
      clearancePct: 100,
      bossDefeated: true,
      tick: 300,
    });
    expect(cleared.cleared).toBe(true);
    expect(cleared.state.zones.triptych_monolith.status).toBe('cleared');
  });

  test('One-way floor descent (3/4/5 floors), sealed floor backtrack block, and 120-step final-floor boss summon', () => {
    const runState = createSector3ZoneRunState();
    const deploy = deploySector3Zone(runState, {
      zoneId: 'bloom_gallery',
      zoneSeed: 3777,
      initialHostiles: 2,
      playerPos: { x: 0, z: 0 },
      walkableTiles: WALKABLE_TILES,
    });

    expect(deploy.ok).toBe(true);
    expect(deploy.totalFloors).toBe(3);
    expect(deploy.currentFloor).toBe(1);
    expect(deploy.zoneLevel).toBe(13);
    expect(deploy.bossLevel).toBe(16);
    expect(deploy.bossName).toBe('ULTRAVIOLET CHOREOGRAPHER');
    expect(runState.descent?.sealedFloors).toEqual([]);

    // Cannot descend while hostiles remain
    expect(descendSector3Floor(runState, 2)).toEqual([]);
    expect(runState.descent?.currentFloor).toBe(1);

    // Clear Floor 1 -> opens Descent Gate, boss remains dormant
    onSector3HostileDefeated(runState);
    onSector3HostileDefeated(runState);
    expect(runState.descent?.descentGateOpen).toBe(true);
    expect(runState.descent?.activeClearance.bossState).toBe('dormant');

    // Stepping 150 ticks on non-final cleared floor never summons boss
    stepSector3ZoneRun(runState, 150);
    expect(runState.descent?.activeClearance.bossState).toBe('dormant');

    // Descend 1 -> 2; Floor 1 is sealed and backtracking is rejected
    const desc1to2 = descendSector3Floor(runState, 2);
    expect(desc1to2[0]?.type).toBe('floorDescended');
    expect(runState.descent?.currentFloor).toBe(2);
    expect(runState.descent?.sealedFloors).toEqual([1]);
    expect(attemptSector3Backtrack(runState, 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 2,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });
    expect(attemptSector3Backtrack(runState, 3)).toEqual({
      allowed: false,
      targetFloor: 3,
      currentFloor: 2,
      reason: 'FLOOR_NOT_REACHED',
    });

    // Clear Floor 2 and descend 2 -> 3 (final floor)
    onSector3HostileDefeated(runState);
    onSector3HostileDefeated(runState);
    descendSector3Floor(runState, 2);
    expect(runState.descent?.currentFloor).toBe(3);
    expect(runState.descent?.sealedFloors).toEqual([1, 2]);

    // Clear Floor 3 hostiles -> enters exact 120-step boss summon telegraph
    onSector3HostileDefeated(runState);
    const telegraphEvents = onSector3HostileDefeated(runState);
    expect(telegraphEvents[0]?.type).toBe('finalFloorBossTelegraphStarted');
    expect(runState.descent?.floorStatus).toBe('boss_telegraphing');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(BOSS_SUMMON_TELEGRAPH_STEPS);
    expect(BOSS_SUMMON_TELEGRAPH_STEPS).toBe(120);

    // 119 steps -> still telegraphing
    stepSector3ZoneRun(runState, 119);
    expect(runState.descent?.floorStatus).toBe('boss_telegraphing');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(1);

    // Step 120 -> summons final-floor boss
    const summonEvents = stepSector3ZoneRun(runState, 1);
    expect(summonEvents.some((e) => e.type === 'finalFloorBossSummoned')).toBe(true);
    expect(runState.descent?.floorStatus).toBe('boss_active');
    expect(runState.descent?.activeClearance.bossSummonTelegraph).toBe(0);

    // Defeating final-floor boss opens extraction gate and marks zone cleared
    const bossKill = defeatSector3FinalFloorBoss(runState);
    expect(bossKill.ok).toBe(true);
    expect(runState.descent?.extractionGateOpen).toBe(true);
    expect(runState.progress.zones.bloom_gallery.status).toBe('cleared');
    expect(isSector3ZoneUnlocked(runState.progress, 'triptych_monolith')).toBe(true);

    // Verify 4-floor descent on triptych_monolith and 5-floor descent on polarized_prism
    const deployZone2 = deploySector3Zone(runState, {
      zoneId: 'triptych_monolith',
      zoneSeed: 3888,
      initialHostiles: 1,
      playerPos: { x: 0, z: 0 },
      walkableTiles: WALKABLE_TILES,
    });
    expect(deployZone2.ok).toBe(true);
    expect(deployZone2.totalFloors).toBe(4);
    for (let floor = 1; floor < 4; floor++) {
      onSector3HostileDefeated(runState);
      descendSector3Floor(runState, 1);
    }
    expect(runState.descent?.currentFloor).toBe(4);
    expect(runState.descent?.sealedFloors).toEqual([1, 2, 3]);
    onSector3HostileDefeated(runState);
    stepSector3ZoneRun(runState, BOSS_SUMMON_TELEGRAPH_STEPS);
    expect(defeatSector3FinalFloorBoss(runState).ok).toBe(true);

    const deployZone3 = deploySector3Zone(runState, {
      zoneId: 'polarized_prism',
      zoneSeed: 3999,
      initialHostiles: 1,
      playerPos: { x: 0, z: 0 },
      walkableTiles: WALKABLE_TILES,
    });
    expect(deployZone3.ok).toBe(true);
    expect(deployZone3.totalFloors).toBe(5);
    expect(deployZone3.zoneLevel).toBe(17);
    expect(deployZone3.bossLevel).toBe(20);
    for (let floor = 1; floor < 5; floor++) {
      onSector3HostileDefeated(runState);
      descendSector3Floor(runState, 1);
    }
    expect(runState.descent?.currentFloor).toBe(5);
    expect(runState.descent?.sealedFloors).toEqual([1, 2, 3, 4]);
    expect(attemptSector3Backtrack(runState, 4).reason).toBe('NO_BACKTRACKING_SEALED_FLOOR');
    onSector3HostileDefeated(runState);
    stepSector3ZoneRun(runState, BOSS_SUMMON_TELEGRAPH_STEPS);
    const z3BossKill = defeatSector3FinalFloorBoss(runState);
    expect(z3BossKill.ok).toBe(true);
    expect(runState.progress.outpost4GateState).toBe('awaiting_exit_lore');
  });

  test('Extract checkpoint saves/resumes floor and player death resets active zone checkpoint to Floor 1', () => {
    let progress = markSector3ZoneCleared(
      createSector3ProgressState({ outpost3Authorized: true }),
      'bloom_gallery',
    ).state;
    expect(getSector3FloorCheckpoint(progress, 'triptych_monolith')).toBe(1);

    // Direct pure helpers clamp to fixed 3 / 4 / 5 floor ceilings
    progress = saveSector3FloorCheckpoint(progress, 'bloom_gallery', 99);
    expect(getSector3FloorCheckpoint(progress, 'bloom_gallery')).toBe(3);

    const runState = createSector3ZoneRunState(progress);
    const deploy1 = deploySector3Zone(runState, {
      zoneId: 'triptych_monolith',
      zoneSeed: 901,
      initialHostiles: 1,
    });
    expect(deploy1.totalFloors).toBe(4);
    expect(deploy1.currentFloor).toBe(1);

    // Clear Floor 1 & 2 -> descend to Floor 3, then extract
    onSector3HostileDefeated(runState);
    descendSector3Floor(runState, 1);
    onSector3HostileDefeated(runState);
    descendSector3Floor(runState, 2);
    expect(runState.descent?.currentFloor).toBe(3);

    const extracted = extractSector3Zone(runState);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(3);
    expect(getSector3FloorCheckpoint(runState.progress, 'triptych_monolith')).toBe(3);
    expect(runState.activeZoneId).toBeNull();

    // Next deployment into triptych_monolith resumes directly at Floor 3 with Floors 1 & 2 sealed
    const resumed = deploySector3Zone(runState, {
      zoneId: 'triptych_monolith',
      zoneSeed: 902,
      initialHostiles: 2,
    });
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(3);
    expect(resumed.descent?.sealedFloors).toEqual([1, 2]);
    expect(attemptSector3Backtrack(runState, 2).reason).toBe('NO_BACKTRACKING_SEALED_FLOOR');

    // Player death resets triptych_monolith checkpoint back to Floor 1, preserving bloom_gallery checkpoint
    const death = onSector3PlayerDeath(runState);
    expect(death.ok).toBe(true);
    expect(death.zoneId).toBe('triptych_monolith');
    expect(death.resetFloor).toBe(1);
    expect(getSector3FloorCheckpoint(runState.progress, 'triptych_monolith')).toBe(1);
    expect(getSector3FloorCheckpoint(runState.progress, 'bloom_gallery')).toBe(3);

    // Re-deploying after death starts back at Floor 1
    const afterDeath = deploySector3Zone(runState, {
      zoneId: 'triptych_monolith',
      zoneSeed: 903,
      initialHostiles: 2,
    });
    expect(afterDeath.currentFloor).toBe(1);
    expect(afterDeath.descent?.sealedFloors).toEqual([]);

    // Direct death helper is also safe and isolated per zone
    const manualSave = saveSector3FloorCheckpoint(runState.progress, 'triptych_monolith', 4);
    expect(getSector3FloorCheckpoint(manualSave, 'triptych_monolith')).toBe(4);
    const manualReset = resetSector3FloorCheckpointOnDeath(manualSave, 'triptych_monolith');
    expect(getSector3FloorCheckpoint(manualReset, 'triptych_monolith')).toBe(1);
  });

  test('Clearing 3rd Sector 3 zone enters awaiting_exit_lore; completing Pre-Exit Briefing opens Outpost IV (hub_bleach)', () => {
    let state = createSector3ProgressState();

    // Before Outpost III is authorized, hub_gallery travel is blocked
    expect(canTravelFromSector3ToHub(state, OUTPOST_1_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_2_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_3_HUB_ID)).toEqual({
      allowed: false,
      hubId: 'hub_gallery',
      remainingZoneIds: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
      reason: 'OUTPOST3_NOT_AUTHORIZED',
    });

    // Authorize Outpost III entry
    state = authorizeOutpost3ForSector3(state);
    expect(canTravelFromSector3ToHub(state, OUTPOST_3_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_4_HUB_ID)).toEqual({
      allowed: false,
      hubId: 'hub_bleach',
      remainingZoneIds: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
      reason:
        'Outpost IV locked until Sector 3 zones clear: bloom_gallery, triptych_monolith, polarized_prism',
    });
    expect(canTravelFromSector3ToHub(state, 'hub_collapse').allowed).toBe(false);
    expect(canTravelFromSector3ToHub(state, 'unknown_hub').allowed).toBe(false);

    // Authorizing briefing early before 3/3 zones clear never opens Outpost IV
    const earlyAuth = authorizeOutpost4Exit(state, { tick: 10 });
    expect(earlyAuth.state.galleryTransitAuthorized).toBe(true);
    expect(earlyAuth.state.galleryTelemetrySealSigned).toBe(true);
    expect(earlyAuth.state.outpost4GateState).toBe('locked_zones');
    expect(earlyAuth.state.canAccessOutpost4).toBe(false);

    // Clear Zone 1 -> Zone 2 -> Zone 3 without briefing flags
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    expect(state.outpost4GateState).toBe('locked_zones');
    state = markSector3ZoneCleared(state, 'triptych_monolith', { tick: 200 }).state;
    expect(state.outpost4GateState).toBe('locked_zones');

    const third = markSector3ZoneCleared(state, 'polarized_prism', { tick: 360 });
    expect(third.changed).toBe(true);
    expect(third.cleared).toBe(true);
    expect(third.state.outpost4GateState).toBe('awaiting_exit_lore');
    expect(third.state.canAccessOutpost4).toBe(false);
    expect(third.state.unlockedHubs).not.toContain('hub_bleach');
    expect(third.nextHubUnlocked).toBeNull();
    expect(third.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'polarized_prism',
        bossDefeated: true,
        tick: 360,
      },
    ]);

    // While awaiting_exit_lore, hub_bleach travel returns AWAITING_EXIT_LORE + prompt
    expect(canTravelFromSector3ToHub(third.state, 'hub_bleach')).toEqual({
      allowed: false,
      hubId: 'hub_bleach',
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
    });

    // Step 1: Gallery transit authorization alone stays awaiting_exit_lore
    const afterTransit = authorizeGalleryTransit(third.state, { tick: 400 });
    expect(afterTransit.changed).toBe(true);
    expect(afterTransit.authorized).toBe(false);
    expect(afterTransit.outpost4GateState).toBe('awaiting_exit_lore');
    expect(afterTransit.nextHubUnlocked).toBeNull();

    // Step 2: Signing optic telemetry seal transitions to authorized_open and emits nextHubUnlocked
    const afterSeal = signGalleryTelemetrySeal(afterTransit.state, { tick: 420 });
    expect(afterSeal.changed).toBe(true);
    expect(afterSeal.authorized).toBe(true);
    expect(afterSeal.outpost4GateState).toBe('authorized_open');
    expect(afterSeal.state.canAccessOutpost4).toBe(true);
    expect(afterSeal.state.unlockedHubs).toContain('hub_bleach');
    expect(afterSeal.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_bleach',
      triggeredByZoneId: 'polarized_prism',
      tick: 420,
    });
    expect(canTravelFromSector3ToHub(afterSeal.state, 'hub_bleach')).toEqual({
      allowed: true,
      hubId: 'hub_bleach',
      remainingZoneIds: [],
      reason: null,
    });

    // Idempotent against duplicate calls
    expect(signGalleryTelemetrySeal(afterSeal.state, { tick: 450 }).changed).toBe(false);
    expect(markSector3ZoneCleared(afterSeal.state, 'polarized_prism', { tick: 460 }).changed).toBe(false);

    // Reverse order (seal then transit) + single-call completeSector3PreExitBriefing also work
    const sealFirst = signGalleryTelemetrySeal(third.state, { tick: 500 });
    expect(sealFirst.outpost4GateState).toBe('awaiting_exit_lore');
    const transitSecond = authorizeGalleryTransit(sealFirst.state, { tick: 510 });
    expect(transitSecond.outpost4GateState).toBe('authorized_open');
    expect(transitSecond.nextHubUnlocked?.hubId).toBe('hub_bleach');

    const singleCall = completeSector3PreExitBriefing(third.state, { tick: 520 });
    expect(singleCall.authorized).toBe(true);
    expect(singleCall.outpost4GateState).toBe('authorized_open');

    const overview = getSector3Overview(singleCall.state);
    expect(overview.summaryLabel).toBe('3 / 3 ZONES CLEARED');
    expect(overview.allCleared).toBe(true);
    expect(overview.zones.map((z) => z.label)).toEqual([
      SECTOR3_ZONE_LABELS.bloom_gallery,
      SECTOR3_ZONE_LABELS.triptych_monolith,
      SECTOR3_ZONE_LABELS.polarized_prism,
    ]);
  });

  test('Sector3ProgressSchema validation, tampering guards, legacy migration, and JSON save round-trip', () => {
    expect(Sector3ProgressSchema.parse(undefined)).toEqual(createSector3ProgressState());
    expect(Sector3ProgressSchema.parse({})).toEqual(createSector3ProgressState());
    expect(parseSector3Progress(null)).toEqual(createSector3ProgressState());

    // Tampered canAccessOutpost4 cannot bypass incomplete zones
    const tampered = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost4: true,
    });
    expect(tampered.outpost4GateState).toBe('locked_zones');
    expect(tampered.canAccessOutpost4).toBe(false);
    expect(tampered.unlockedHubs).not.toContain('hub_bleach');

    // All 3 cleared without briefing flags enters awaiting_exit_lore
    const awaiting = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
        triptych_monolith: { status: 'cleared', bossDefeated: true },
        polarized_prism: { status: 'cleared', bossDefeated: true },
      },
    });
    expect(awaiting.outpost4GateState).toBe('awaiting_exit_lore');
    expect(awaiting.canAccessOutpost4).toBe(false);

    // Legacy save with all 3 cleared and canAccessOutpost4: true migrates cleanly to authorized_open
    const legacy = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
        triptych_monolith: { status: 'cleared', bossDefeated: true },
        polarized_prism: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost4: true,
      floorCheckpoints: { polarized_prism: 4 },
    });
    expect(legacy.outpost3Authorized).toBe(true);
    expect(legacy.outpost4GateState).toBe('authorized_open');
    expect(legacy.galleryTransitAuthorized).toBe(true);
    expect(legacy.galleryTelemetrySealSigned).toBe(true);
    expect(legacy.canAccessOutpost4).toBe(true);
    expect(legacy.unlockedHubs).toContain('hub_gallery');
    expect(legacy.unlockedHubs).toContain('hub_bleach');
    expect(legacy.floorCheckpoints).toEqual({ polarized_prism: 4 });

    // Full JSON save round-trip via serializeSector3Progress -> parseSector3ProgressOrDefault
    let state = createSector3ProgressState({ outpost3Authorized: true });
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    state = markSector3ZoneInProgress(state, 'triptych_monolith', { mapEmptied: false }).state;
    state = saveSector3FloorCheckpoint(state, 'triptych_monolith', 3);

    const serialized = serializeSector3Progress(state);
    expect(typeof serialized).toBe('string');
    const restoredFromJson = parseSector3ProgressOrDefault(serialized);
    expect(restoredFromJson).toEqual(state);
    expect(parseSector3Progress(JSON.parse(serialized))).toEqual(state);

    // Invalid payloads and malformed JSON rejected by parseSector3Progress and safely defaulted
    const badInput = { zones: { bloom_gallery: { status: 'bogus_status' } } };
    expect(parseSector3Progress(badInput)).toBeNull();
    expect(parseSector3ProgressOrDefault(badInput)).toEqual(createSector3ProgressState());
    expect(parseSector3Progress('{not-valid-json')).toBeNull();
    expect(parseSector3ProgressOrDefault('{not-valid-json')).toEqual(createSector3ProgressState());
    expect(parseSector3Progress('[]')).toBeNull();
    expect(parseSector3ProgressOrDefault('[]')).toEqual(createSector3ProgressState());
  });
});
