import { describe, expect, it } from 'vitest';
import type { SpawnCandidate } from '../../../src/sim/ai/enemyRoaming';
import {
  BOSS_SPAWN_MIN_DISTANCE_M,
  BOSS_SUMMON_TELEGRAPH_STEPS,
  type WalkableTileCandidate,
} from '../../../src/sim/systems/sectorClearance';
import {
  AWAITING_EXIT_LORE_PROMPT,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  type Sector1ZoneId,
} from '../../../src/sim/systems/sectorProgress';
import {
  applyZonePlayerDamage,
  authorizeCoordinatorKrollTransit,
  createSectorRunCoordinator,
  defeatLocalBoss,
  descendZoneFloor,
  extractZoneRun,
  signCoordinatorTelemetrySeal,
  snapshotSectorRunCoordinator,
  startSector1ZoneRun,
  stepSector1ZoneRun,
  tryDeployToHub,
} from '../../../src/sim/systems/sectorRunCoordinator';

function makeZoneWalkableTiles(entry: { x: number; z: number }): WalkableTileCandidate[] {
  const tiles: WalkableTileCandidate[] = [];
  for (let dz = -14; dz <= 14; dz += 2) {
    for (let dx = -14; dx <= 14; dx += 2) {
      tiles.push({ x: entry.x + dx, z: entry.z + dz, walkable: true });
    }
  }
  return tiles;
}

function makeStandardZoneCandidates(prefix: string, entry: { x: number; z: number }): SpawnCandidate[] {
  return [
    // Inside < 10 m safe buffer -> MUST be dropped
    { id: `${prefix}-too-close-1`, kind: 'runner', x: entry.x + 4, z: entry.z + 2 },
    { id: `${prefix}-too-close-2`, kind: 'drone', x: entry.x - 6, z: entry.z + 3 },
    // Entry perimeter (10..18 m): up to 2 common scouts allowed; 3rd scout, non-scout, and rare must be dropped
    { id: `${prefix}-scout-1`, kind: 'runner', x: entry.x + 12, z: entry.z },
    { id: `${prefix}-scout-2`, kind: 'drone', x: entry.x, z: entry.z + 14 },
    { id: `${prefix}-scout-3-excess`, kind: 'standin', x: entry.x - 13, z: entry.z },
    { id: `${prefix}-perimeter-heavy`, kind: 'heavy', x: entry.x + 15, z: entry.z, isScout: false },
    {
      id: `${prefix}-perimeter-rare`,
      kind: 'runner',
      x: entry.x,
      z: entry.z - 15,
      rare: true,
      rarity: 'rare',
    },
    // Beyond 18 m perimeter -> accepted (4 common + 1 rare = 5 total with the 2 perimeter scouts -> 7 total)
    { id: `${prefix}-deep-1`, kind: 'runner', x: entry.x + 22, z: entry.z },
    { id: `${prefix}-deep-2`, kind: 'heavy', x: entry.x + 24, z: entry.z + 4 },
    { id: `${prefix}-deep-3`, kind: 'drone', x: entry.x - 22, z: entry.z + 6 },
    { id: `${prefix}-deep-4`, kind: 'standin', x: entry.x + 26, z: entry.z - 6 },
    { id: `${prefix}-deep-rare`, kind: 'heavy', x: entry.x + 30, z: entry.z + 2, rare: true, rarity: 'rare' },
  ];
}

describe('Sector 1 Unified Run Coordinator', () => {
  it('filters spawns via entry safe buffer, scout cap, and rareSpawnPolicy and initializes dormant clearance', () => {
    const coord = createSectorRunCoordinator({ seed: 17, initialScrip: 50 });
    const entryPoint = { x: 10, z: 10 };
    const candidates = makeStandardZoneCandidates('cn', entryPoint);

    const run = startSector1ZoneRun(coord, 'corroded_noir', candidates, entryPoint, {
      walkableTiles: makeZoneWalkableTiles(entryPoint),
    });

    const acceptedIds = run.acceptedHostiles.map((c) => c.id);
    expect(acceptedIds).toEqual([
      'cn-scout-1',
      'cn-scout-2',
      'cn-deep-1',
      'cn-deep-2',
      'cn-deep-3',
      'cn-deep-4',
      'cn-deep-rare',
    ]);
    expect(run.spawnEvaluation.stats.safeBufferCount).toBe(0);
    expect(run.spawnEvaluation.stats.perimeterScoutCount).toBe(2);
    expect(run.spawnEvaluation.rejected.map((r) => [r.candidate.id, r.reason])).toEqual([
      ['cn-too-close-1', 'entry_safe_buffer'],
      ['cn-too-close-2', 'entry_safe_buffer'],
      ['cn-scout-3-excess', 'entry_perimeter_scout_cap'],
      ['cn-perimeter-heavy', 'entry_perimeter_non_scout'],
      ['cn-perimeter-rare', 'rare_spawn_forbidden'],
    ]);

    expect(run.clearance.bossState).toBe('dormant');
    expect(run.clearance.exitGateUnlocked).toBe(false);
    expect(run.clearance.remainingHostiles).toBe(7);
    expect(run.clearance.stragglerPingsActive).toBe(false);
    expect(run.progress.zones.corroded_noir.status).toBe('in_progress');
    expect(coord.hubLoop.phase).toBe('deployed');

    // Entry-only zones forbid all rare/elite spawns even beyond 18 m
    const entryCoord = createSectorRunCoordinator({ seed: 18 });
    const entryRun = startSector1ZoneRun(entryCoord, 'corroded_noir', candidates, entryPoint, {
      isEntryZone: true,
    });
    expect(entryRun.spawnEvaluation.rareSpawnPolicy).toBe('never');
    expect(entryRun.acceptedHostiles.some((c) => c.id === 'cn-deep-rare')).toBe(false);
  });

  it('tracks straggler pings when <= 5 remain, summons local boss after 120 telegraph steps, and enforces boss defeat gate', () => {
    const coord = createSectorRunCoordinator({ seed: 42 });
    const entryPoint = { x: 0, z: 0 };
    const tiles = makeZoneWalkableTiles(entryPoint);
    const candidates = makeStandardZoneCandidates('z1', entryPoint);

    const started = startSector1ZoneRun(coord, 'corroded_noir', candidates, entryPoint, {
      walkableTiles: tiles,
    });
    expect(started.clearance.remainingHostiles).toBe(7);

    // Defeat 1 -> 6 remaining -> straggler pings still inactive
    const s1 = stepSector1ZoneRun(coord, { defeatedHostileIds: ['z1-scout-1'] });
    expect(s1.ok).toBe(true);
    expect(s1.stragglerPingsActive).toBe(false);
    expect(s1.stragglerPings).toEqual([]);

    // Defeat 1 more -> 5 remaining -> straggler pings activate
    const s2 = stepSector1ZoneRun(coord, { defeatedHostileIds: ['z1-scout-2'] });
    expect(s2.stragglerPingsActive).toBe(true);
    expect(s2.stragglerPings).toHaveLength(5);

    // Cannot defeat local boss prematurely
    const prematureBoss = defeatLocalBoss(coord);
    expect(prematureBoss.ok).toBe(false);
    expect(prematureBoss.reason).toBe('boss_not_active');
    expect(prematureBoss.exitGateUnlocked).toBe(false);

    // Defeat 4 more -> 1 straggler left, live coordinates update via aliveHostiles
    stepSector1ZoneRun(coord, {
      defeatedHostileIds: ['z1-deep-1', 'z1-deep-2', 'z1-deep-3', 'z1-deep-4'],
    });
    const movedStraggler = stepSector1ZoneRun(coord, {
      aliveHostiles: [{ id: 'z1-deep-rare', x: 31.5, z: 4.5 }],
    });
    expect(movedStraggler.stragglerPingsActive).toBe(true);
    expect(movedStraggler.stragglerPings).toEqual([{ id: 'z1-deep-rare', x: 31.5, z: 4.5 }]);

    // Defeat final straggler -> enters 120-step telegraphing phase
    const emptied = stepSector1ZoneRun(coord, {
      defeatedHostileIds: ['z1-deep-rare'],
      playerPos: entryPoint,
      walkableTiles: tiles,
    });
    expect(emptied.stragglerPingsActive).toBe(false);
    expect(emptied.stragglerPings).toEqual([]);
    expect(emptied.bossState).toBe('telegraphing');
    expect(emptied.bossSummonTelegraph).toBe(BOSS_SUMMON_TELEGRAPH_STEPS);
    expect(emptied.clearanceEvents.some((e) => e.type === 'sectorCleared')).toBe(true);
    expect(emptied.exitGateUnlocked).toBe(false);

    // 119 steps -> still telegraphing, boss not active yet
    const midTelegraph = stepSector1ZoneRun(coord, { steps: 119 });
    expect(midTelegraph.bossState).toBe('telegraphing');
    expect(midTelegraph.bossSummonTelegraph).toBe(1);
    expect(midTelegraph.exitGateUnlocked).toBe(false);
    expect(defeatLocalBoss(coord).ok).toBe(false);

    // 120th step -> localBossSummoned & boss_active
    const summoned = stepSector1ZoneRun(coord);
    expect(summoned.bossState).toBe('boss_active');
    expect(summoned.bossSummonTelegraph).toBe(0);
    expect(summoned.clearanceEvents).toHaveLength(1);
    expect(summoned.clearanceEvents[0]).toMatchObject({
      type: 'localBossSummoned',
      hudMode: 'boss_banner',
    });
    expect(coord.activeClearance?.bossSpawnTile?.distanceM).toBeGreaterThanOrEqual(BOSS_SPAWN_MIN_DISTANCE_M);

    // Defeating active local boss unlocks exit gate & clears zone
    const bossDefeat = defeatLocalBoss(coord);
    expect(bossDefeat.ok).toBe(true);
    expect(bossDefeat.exitGateUnlocked).toBe(true);
    expect(bossDefeat.guaranteedBossLootAwarded).toBe(true);
    expect(bossDefeat.clearanceEvents.some((e) => e.type === 'exitGateUnlocked')).toBe(true);
    expect(bossDefeat.progressEvents).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'corroded_noir',
        bossDefeated: true,
        tick: coord.tick,
      },
    ]);
    expect(bossDefeat.nextHubUnlocked).toBeNull();
    expect(bossDefeat.canAccessOutpost2).toBe(false);
  });

  it('completes a full 3-zone Sector 1 campaign and unlocks Outpost II (hub_foundry)', () => {
    const coord = createSectorRunCoordinator({ seed: 99, initialScrip: 100 });
    const entryPoint = { x: 0, z: 0 };
    const tiles = makeZoneWalkableTiles(entryPoint);

    // Outpost II is initially blocked
    const initialHubAttempt = tryDeployToHub(coord, OUTPOST_2_HUB_ID);
    expect(initialHubAttempt.ok).toBe(false);
    expect(initialHubAttempt.allowed).toBe(false);
    expect(initialHubAttempt.remainingZoneIds).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);
    expect(coord.currentHubId).toBe(OUTPOST_1_HUB_ID);

    const playZone = (zoneId: Sector1ZoneId) => {
      const candidates: SpawnCandidate[] = [
        { id: `${zoneId}-e1`, kind: 'runner', x: 12, z: 0 },
        { id: `${zoneId}-e2`, kind: 'drone', x: 0, z: 14 },
        { id: `${zoneId}-e3`, kind: 'heavy', x: 24, z: 6 },
      ];
      startSector1ZoneRun(coord, zoneId, candidates, entryPoint, { walkableTiles: tiles });
      stepSector1ZoneRun(coord, {
        defeatedHostileIds: [`${zoneId}-e1`, `${zoneId}-e2`, `${zoneId}-e3`],
        haul: { scrip: 40, raresNeutralized: 1 },
      });
      const summonStep = stepSector1ZoneRun(coord, { steps: BOSS_SUMMON_TELEGRAPH_STEPS });
      expect(summonStep.bossState).toBe('boss_active');
      return defeatLocalBoss(coord);
    };

    // Zone 1: corroded_noir
    const res1 = playZone('corroded_noir');
    expect(res1.ok).toBe(true);
    expect(res1.exitGateUnlocked).toBe(true);
    expect(res1.nextHubUnlocked).toBeNull();
    expect(res1.canAccessOutpost2).toBe(false);
    expect(res1.overview.clearedCount).toBe(1);

    // Still blocked from hub_foundry, allowed back to projection_sanctuary
    const blockedAfter1 = tryDeployToHub(coord, OUTPOST_2_HUB_ID);
    expect(blockedAfter1.allowed).toBe(false);
    expect(blockedAfter1.remainingZoneIds).toEqual(['subdeck_media', 'cyanotype_vault']);
    expect(tryDeployToHub(coord, OUTPOST_1_HUB_ID).allowed).toBe(true);

    // Zone 2: subdeck_media
    const res2 = playZone('subdeck_media');
    expect(res2.ok).toBe(true);
    expect(res2.nextHubUnlocked).toBeNull();
    expect(res2.canAccessOutpost2).toBe(false);
    expect(res2.overview.clearedCount).toBe(2);

    const blockedAfter2 = tryDeployToHub(coord, OUTPOST_2_HUB_ID);
    expect(blockedAfter2.allowed).toBe(false);
    expect(blockedAfter2.remainingZoneIds).toEqual(['cyanotype_vault']);

    // Zone 3: cyanotype_vault -> transitions to awaiting_exit_lore (Outpost II stays locked until Kroll + seal)
    const res3 = playZone('cyanotype_vault');
    expect(res3.ok).toBe(true);
    expect(res3.overview.allCleared).toBe(true);
    expect(res3.overview.clearedCount).toBe(3);
    expect(res3.overview.outpost2GateState).toBe('awaiting_exit_lore');
    expect(res3.canAccessOutpost2).toBe(false);
    expect(res3.nextHubUnlocked).toBeNull();
    expect(res3.progressEvents).toHaveLength(1);
    expect(coord.hubLoop.runsCompleted).toBe(1);
    expect(coord.hubLoop.bossDefeated).toBe(true);
    expect(coord.hubLoop.hubStorage.scrip).toBeGreaterThan(100);

    // Transit lift returns AWAITING_EXIT_LORE + diegetic prompt while awaiting_exit_lore
    const awaitingAttempt = tryDeployToHub(coord, OUTPOST_2_HUB_ID);
    expect(awaitingAttempt).toEqual({
      ok: false,
      allowed: false,
      hubId: OUTPOST_2_HUB_ID,
      currentHubId: OUTPOST_1_HUB_ID,
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: AWAITING_EXIT_LORE_PROMPT,
    });

    // Complete Kroll transit authorization + Outpost-04 telemetry seal -> opens Outpost II
    const krollAuth = authorizeCoordinatorKrollTransit(coord);
    expect(krollAuth.authorized).toBe(false);
    expect(krollAuth.outpost2GateState).toBe('awaiting_exit_lore');

    const sealAuth = signCoordinatorTelemetrySeal(coord);
    expect(sealAuth.authorized).toBe(true);
    expect(sealAuth.outpost2GateState).toBe('authorized_open');
    expect(sealAuth.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: OUTPOST_2_HUB_ID,
      triggeredByZoneId: 'cyanotype_vault',
      tick: coord.tick,
    });

    // Now hub_foundry deployment succeeds!
    const unlockedHubAttempt = tryDeployToHub(coord, OUTPOST_2_HUB_ID);
    expect(unlockedHubAttempt.ok).toBe(true);
    expect(unlockedHubAttempt.allowed).toBe(true);
    expect(unlockedHubAttempt.remainingZoneIds).toEqual([]);
    expect(unlockedHubAttempt.reason).toBeNull();
    expect(coord.currentHubId).toBe(OUTPOST_2_HUB_ID);
    expect(coord.hubLoop.phase).toBe('hub');
  });

  it('enforces sequential Sector 1 zone unlock (A1) in startSector1ZoneRun', () => {
    const coord = createSectorRunCoordinator({ seed: 21 });
    const entryPoint = { x: 0, z: 0 };
    const tiles = makeZoneWalkableTiles(entryPoint);
    const candidates: SpawnCandidate[] = [{ id: 'e1', kind: 'runner', x: 14, z: 0 }];

    // Initially subdeck_media & cyanotype_vault are locked
    const lockedSubdeck = startSector1ZoneRun(coord, 'subdeck_media', candidates, entryPoint, {
      walkableTiles: tiles,
    });
    expect(lockedSubdeck.ok).toBe(false);
    expect(lockedSubdeck.reason).toBe('zone_locked');
    expect(coord.activeZoneId).toBeNull();
    expect(coord.sectorProgress.zones.subdeck_media.status).toBe('uncleared');

    const lockedVault = startSector1ZoneRun(coord, 'cyanotype_vault', candidates, entryPoint, {
      walkableTiles: tiles,
    });
    expect(lockedVault.ok).toBe(false);
    expect(lockedVault.reason).toBe('zone_locked');

    // Clear corroded_noir -> unlocks subdeck_media, keeps cyanotype_vault locked
    const startedCorroded = startSector1ZoneRun(coord, 'corroded_noir', candidates, entryPoint, {
      walkableTiles: tiles,
    });
    expect(startedCorroded.ok).toBe(true);
    expect(startedCorroded.totalFloors).toBe(3);
    stepSector1ZoneRun(coord, { defeatedHostileIds: ['e1'] });
    stepSector1ZoneRun(coord, { steps: BOSS_SUMMON_TELEGRAPH_STEPS });
    defeatLocalBoss(coord);

    expect(
      startSector1ZoneRun(coord, 'cyanotype_vault', candidates, entryPoint, { walkableTiles: tiles }).ok,
    ).toBe(false);

    const startedSubdeck = startSector1ZoneRun(coord, 'subdeck_media', candidates, entryPoint, {
      walkableTiles: tiles,
    });
    expect(startedSubdeck.ok).toBe(true);
    expect(startedSubdeck.totalFloors).toBe(4);
  });

  it('uses fixed 3/4/5 floors, saves floor checkpoint on extraction, and resets to Floor 1 on death (A2)', () => {
    const coord = createSectorRunCoordinator({ seed: 33, initialScrip: 100 });
    const entryPoint = { x: 0, z: 0 };
    const tiles = makeZoneWalkableTiles(entryPoint);

    // Clear corroded_noir (3 floors) first so subdeck_media (4 floors) unlocks
    const r1 = startSector1ZoneRun(
      coord,
      'corroded_noir',
      [{ id: 'c1', kind: 'runner', x: 14, z: 0 }],
      entryPoint,
      {
        walkableTiles: tiles,
      },
    );
    expect(r1.totalFloors).toBe(3);
    expect(r1.currentFloor).toBe(1);
    stepSector1ZoneRun(coord, { defeatedHostileIds: ['c1'] });
    stepSector1ZoneRun(coord, { steps: BOSS_SUMMON_TELEGRAPH_STEPS });
    defeatLocalBoss(coord);

    // Enter subdeck_media (4 floors) at Floor 1 -> descend to Floor 3 -> extract
    const r2 = startSector1ZoneRun(
      coord,
      'subdeck_media',
      [{ id: 's1', kind: 'runner', x: 14, z: 0 }],
      entryPoint,
      {
        walkableTiles: tiles,
      },
    );
    expect(r2.ok).toBe(true);
    expect(r2.totalFloors).toBe(4);
    expect(r2.currentFloor).toBe(1);

    expect(descendZoneFloor(coord, [{ id: 's2', kind: 'runner', x: 14, z: 0 }]).toFloor).toBe(2);
    expect(descendZoneFloor(coord, [{ id: 's3', kind: 'runner', x: 14, z: 0 }]).toFloor).toBe(3);
    expect(coord.activeFloor).toBe(3);

    const extracted = extractZoneRun(coord);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(3);
    expect(coord.sectorProgress.floorCheckpoints.subdeck_media).toBe(3);
    expect(coord.activeZoneId).toBeNull();

    // Next deployment into subdeck_media resumes at Floor 3!
    const resumed = startSector1ZoneRun(
      coord,
      'subdeck_media',
      [{ id: 's3b', kind: 'runner', x: 14, z: 0 }],
      entryPoint,
      {
        walkableTiles: tiles,
      },
    );
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(3);
    expect(resumed.totalFloors).toBe(4);

    // Death resets subdeck_media checkpoint back to Floor 1!
    const death = applyZonePlayerDamage(coord, 999);
    expect(death.isDead).toBe(true);
    expect(coord.sectorProgress.floorCheckpoints.subdeck_media).toBe(1);

    const afterDeath = startSector1ZoneRun(
      coord,
      'subdeck_media',
      [{ id: 's1b', kind: 'runner', x: 14, z: 0 }],
      entryPoint,
      {
        walkableTiles: tiles,
      },
    );
    expect(afterDeath.ok).toBe(true);
    expect(afterDeath.currentFloor).toBe(1);
  });

  it('preserves cleared zones across player death and remains strictly deterministic', () => {
    const runDeterministicCampaign = () => {
      const coord = createSectorRunCoordinator({ seed: 7, initialScrip: 100 });
      const entryPoint = { x: 2, z: 2 };
      const tiles = makeZoneWalkableTiles(entryPoint);

      // Clear corroded_noir
      startSector1ZoneRun(coord, 'corroded_noir', [{ id: 'c1', kind: 'runner', x: 14, z: 2 }], entryPoint, {
        walkableTiles: tiles,
      });
      stepSector1ZoneRun(coord, { defeatedHostileIds: ['c1'] });
      stepSector1ZoneRun(coord, { steps: BOSS_SUMMON_TELEGRAPH_STEPS });
      defeatLocalBoss(coord);

      // Start subdeck_media and take lethal damage -> returns to Outpost I Med-Bay
      startSector1ZoneRun(coord, 'subdeck_media', [{ id: 's1', kind: 'runner', x: 16, z: 2 }], entryPoint, {
        walkableTiles: tiles,
      });
      const dmg = applyZonePlayerDamage(coord, 999);
      expect(dmg.isDead).toBe(true);
      expect(coord.hubLoop.deaths).toBe(1);
      expect(coord.hubLoop.spawnZone).toBe('med_bay');
      // Already cleared zone stays cleared; Outpost II still locked
      expect(coord.sectorProgress.zones.corroded_noir.status).toBe('cleared');
      expect(coord.sectorProgress.zones.subdeck_media.status).toBe('in_progress');
      expect(tryDeployToHub(coord, OUTPOST_2_HUB_ID).allowed).toBe(false);

      // Re-entering corroded_noir does not regress its cleared state
      const replay = startSector1ZoneRun(
        coord,
        'corroded_noir',
        [{ id: 'c2', kind: 'runner', x: 14, z: 2 }],
        entryPoint,
      );
      expect(replay.progress.zones.corroded_noir.status).toBe('cleared');

      return snapshotSectorRunCoordinator(coord);
    };

    expect(runDeterministicCampaign()).toEqual(runDeterministicCampaign());
  });
});
