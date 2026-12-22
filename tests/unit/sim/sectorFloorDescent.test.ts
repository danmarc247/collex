import { describe, expect, it } from 'vitest';
import {
  BOSS_SUMMON_ALERT_TEXT,
  BOSS_SUMMON_FOLEY_CUE,
  BOSS_SUMMON_TELEGRAPH_STEPS,
  type HostileTrackingInput,
  type WalkableTileCandidate,
} from '../../../src/sim/systems/sectorClearance';
import {
  attemptBacktrackToFloor,
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  DEFAULT_SECTOR_FLOORS,
  deriveFloorSeed,
  descendToNextFloor,
  FINAL_FLOOR_ALERT,
  FLOOR_DESCENT_FOLEY_CUE,
  FLOOR_DESCENT_GATE_ALERT,
  getSectorFloorDescentHudSnapshot,
  MAX_SECTOR_FLOORS,
  MIN_SECTOR_FLOORS,
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  resolveZoneFloorCount,
  SECTOR1_FIXED_FLOORS,
  stepSectorFloorDescent,
} from '../../../src/sim/systems/sectorFloorDescent';
import { readModuleSource } from '../fixtures/moduleSource';

function makeRoomTiles(): WalkableTileCandidate[] {
  const tiles: WalkableTileCandidate[] = [];
  for (let z = -12; z <= 12; z += 2) {
    for (let x = -12; x <= 12; x += 2) {
      tiles.push({ x, z, walkable: true });
    }
  }
  return tiles;
}

function makeHostiles(prefix: string, count: number): HostileTrackingInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-h-${idx + 1}`,
    x: 2 + idx,
    z: 3 - idx * 0.5,
  }));
}

describe('Sector Floor Descent (3–5 Sequential One-Way Floors)', () => {
  it('exports expected floor bounds and alert/cue constants', () => {
    expect(MIN_SECTOR_FLOORS).toBe(3);
    expect(MAX_SECTOR_FLOORS).toBe(5);
    expect(DEFAULT_SECTOR_FLOORS).toBe(4);
    expect(FLOOR_DESCENT_GATE_ALERT).toBe('FLOOR CLEARED — DESCENT GATE OPEN (NO BACKTRACK)');
    expect(FINAL_FLOOR_ALERT).toBe('FINAL DECK — CLEAR HOSTILES TO SUMMON LOCAL BOSS');
    expect(FLOOR_DESCENT_FOLEY_CUE).toBe('sector_floor_descent_gate_open');
  });

  it('returns fixed 3 / 4 / 5 floor counts for Sector 1 zones and deterministic 3–5 for other zones', () => {
    expect(SECTOR1_FIXED_FLOORS).toEqual({
      corroded_noir: 3,
      subdeck_media: 4,
      cyanotype_vault: 5,
    });

    for (let seed = 1; seed <= 40; seed++) {
      expect(resolveZoneFloorCount(seed, 'corroded_noir')).toBe(3);
      expect(resolveZoneFloorCount(seed, 'subdeck_media')).toBe(4);
      expect(resolveZoneFloorCount(seed, 'cyanotype_vault')).toBe(5);
    }

    const counts = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const c1 = resolveZoneFloorCount(seed, 'foundry_smelter');
      const c2 = resolveZoneFloorCount(seed, 'foundry_smelter');
      expect(c1).toBe(c2);
      expect(c1).toBeGreaterThanOrEqual(MIN_SECTOR_FLOORS);
      expect(c1).toBeLessThanOrEqual(MAX_SECTOR_FLOORS);
      counts.add(c1);
    }
    // Over 40 seeds we should observe all 3, 4, 5 floor counts for non-Sector-1 zones
    expect(counts).toEqual(new Set([3, 4, 5]));

    // Overrides are clamped to [3, 5]
    expect(resolveZoneFloorCount(7, 'corroded_noir', 1)).toBe(3);
    expect(resolveZoneFloorCount(7, 'corroded_noir', 3)).toBe(3);
    expect(resolveZoneFloorCount(7, 'corroded_noir', 4)).toBe(4);
    expect(resolveZoneFloorCount(7, 'corroded_noir', 5)).toBe(5);
    expect(resolveZoneFloorCount(7, 'corroded_noir', 9)).toBe(5);

    // Per-floor seeds are deterministic and distinct across floors 1..5
    const seeds = [1, 2, 3, 4, 5].map((f) => deriveFloorSeed(4242, f));
    expect(new Set(seeds).size).toBe(5);
    for (let f = 1; f <= 5; f++) {
      expect(deriveFloorSeed(4242, f)).toBe(seeds[f - 1]);
    }

    // All floors in a descent preserve the same regional tilesetId
    const state = createSectorFloorDescent({
      zoneId: 'corroded_noir',
      tilesetId: 'tileset_corroded_noir',
      zoneSeed: 4242,
      totalFloors: 3,
      hostiles: makeHostiles('f1', 1),
      walkableTiles: makeRoomTiles(),
    });
    expect(state.tilesetId).toBe('tileset_corroded_noir');
    expect(state.currentFloorSeed).toBe(deriveFloorSeed(4242, 1));

    onFloorHostileDefeated(state, 'f1-h-1');
    const [descendedTo2] = descendToNextFloor(state, makeHostiles('f2', 1));
    expect(descendedTo2).toMatchObject({
      type: 'floorDescended',
      floorSeed: deriveFloorSeed(4242, 2),
      tilesetId: 'tileset_corroded_noir',
    });
    expect(state.tilesetId).toBe('tileset_corroded_noir');
  });

  it('computes monotonically increasing difficulty escalation across floors 1..N', () => {
    for (const total of [3, 4, 5]) {
      const profiles = Array.from({ length: total }, (_, idx) =>
        computeFloorDifficultyProfile(idx + 1, total),
      );

      for (let i = 0; i < profiles.length; i++) {
        const p = profiles[i];
        if (!p) throw new Error(`Missing profile at index ${i}`);
        expect(p.floorIndex).toBe(i + 1);
        expect(p.totalFloors).toBe(total);
        expect(p.isFinalFloor).toBe(i + 1 === total);

        if (i > 0) {
          const prev = profiles[i - 1];
          if (!prev) throw new Error(`Missing previous profile at index ${i - 1}`);
          expect(p.enemyHpMultiplier).toBeGreaterThan(prev.enemyHpMultiplier);
          expect(p.lootTierBonus).toBeGreaterThan(prev.lootTierBonus);
        }
      }
    }
  });

  it('opens the one-way Descent Gate on non-final floor clear and NEVER summons the local boss early', () => {
    const tiles = makeRoomTiles();
    const state = createSectorFloorDescent({
      zoneId: 'subdeck_media',
      tilesetId: 'tileset_subdeck_media',
      zoneSeed: 77,
      totalFloors: 4,
      hostiles: makeHostiles('f1', 3),
      playerPos: { x: 0, z: 0 },
      walkableTiles: tiles,
    });

    expect(state.currentFloor).toBe(1);
    expect(state.sealedFloors).toEqual([]);
    expect(state.descentGateOpen).toBe(false);
    expect(state.extractionGateOpen).toBe(false);
    expect(state.floorStatus).toBe('clearing');
    expect(state.activeClearance.bossState).toBe('dormant');

    // Kill 1 of 3
    expect(onFloorHostileDefeated(state, 'f1-h-1')).toEqual([]);
    // Duplicate kill is idempotent
    expect(onFloorHostileDefeated(state, 'f1-h-1')).toEqual([]);
    expect(state.activeClearance.remainingHostiles).toBe(2);
    expect(state.totalHostilesDefeatedAcrossFloors).toBe(1);

    // Kill 2 of 3
    expect(onFloorHostileDefeated(state, 'f1-h-2')).toEqual([]);
    expect(state.descentGateOpen).toBe(false);

    // Kill final hostile on Floor 1 -> opens Descent Gate, NO boss telegraph or summon
    const events = onFloorHostileDefeated(state, 'f1-h-3', { x: 0, z: 0 }, tiles);
    expect(events).toEqual([
      {
        type: 'floorDescentGateOpened',
        tick: 0,
        floorIndex: 1,
        nextFloorIndex: 2,
        totalFloors: 4,
        alert: FLOOR_DESCENT_GATE_ALERT,
        foleyCue: FLOOR_DESCENT_FOLEY_CUE,
      },
    ]);
    expect(state.descentGateOpen).toBe(true);
    expect(state.floorStatus).toBe('descent_gate_open');
    expect(state.extractionGateOpen).toBe(false);
    expect(state.totalHostilesDefeatedAcrossFloors).toBe(3);
    expect(state.activeClearance.bossState).toBe('dormant');
    expect(state.activeClearance.bossSummonTelegraph).toBe(0);
    expect(state.activeClearance.bossSpawnTile).toBeNull();

    // Stepping simulation ticks on cleared non-final floor must never summon a boss
    const stepEvents = stepSectorFloorDescent(state, 180);
    expect(stepEvents).toEqual([]);
    expect(state.activeClearance.bossState).toBe('dormant');
    expect(state.floorStatus).toBe('descent_gate_open');
    expect(state.extractionGateOpen).toBe(false);
  });

  it('seals previous floor on descendToNextFloor, advances floor index, and blocks descent if gate is closed', () => {
    const tiles = makeRoomTiles();
    const state = createSectorFloorDescent({
      zoneId: 'cyanotype_vault',
      tilesetId: 'tileset_cyanotype',
      zoneSeed: 99,
      totalFloors: 3,
      hostiles: makeHostiles('f1', 2),
      playerPos: { x: 0, z: 0 },
      walkableTiles: tiles,
    });

    // Gate is closed -> descendToNextFloor is blocked
    const blocked = descendToNextFloor(state, makeHostiles('f2', 2));
    expect(blocked).toEqual([]);
    expect(state.currentFloor).toBe(1);
    expect(state.sealedFloors).toEqual([]);

    // Clear Floor 1 -> descend to Floor 2 (even -> 'cw')
    onFloorHostileDefeated(state, 'f1-h-1');
    onFloorHostileDefeated(state, 'f1-h-2');
    const evTo2 = descendToNextFloor(state, makeHostiles('f2', 2));
    expect(evTo2).toHaveLength(1);
    expect(evTo2[0]).toMatchObject({
      type: 'floorDescended',
      fromFloor: 1,
      toFloor: 2,
      totalFloors: 3,
      floorSeed: deriveFloorSeed(99, 2),
      tilesetId: 'tileset_cyanotype',
      sealedFloors: [1],
      transitionDirection: 'cw',
    });
    expect(state.currentFloor).toBe(2);
    expect(state.sealedFloors).toEqual([1]);
    expect(state.descentGateOpen).toBe(false);
    expect(state.floorStatus).toBe('clearing');
    expect(state.activeClearance.initialHostiles).toBe(2);
    expect(state.activeClearance.remainingHostiles).toBe(2);

    // Clear Floor 2 -> descend to Floor 3 (odd -> 'ccw')
    onFloorHostileDefeated(state, 'f2-h-1');
    onFloorHostileDefeated(state, 'f2-h-2');
    const evTo3 = descendToNextFloor(state, makeHostiles('f3', 2));
    expect(evTo3).toHaveLength(1);
    expect(evTo3[0]).toMatchObject({
      type: 'floorDescended',
      fromFloor: 2,
      toFloor: 3,
      totalFloors: 3,
      floorSeed: deriveFloorSeed(99, 3),
      tilesetId: 'tileset_cyanotype',
      sealedFloors: [1, 2],
      transitionDirection: 'ccw',
    });
    expect(state.currentFloor).toBe(3);
    expect(state.sealedFloors).toEqual([1, 2]);
    expect(state.descentGateOpen).toBe(false);
    expect(state.hudAlert).toBe(FINAL_FLOOR_ALERT);

    // Cannot descend past final floor
    expect(descendToNextFloor(state, makeHostiles('f4', 1))).toEqual([]);
    expect(state.currentFloor).toBe(3);
  });

  it('strictly rejects backtracking to any sealed floor via attemptBacktrackToFloor', () => {
    const state = createSectorFloorDescent({
      zoneId: 'corroded_noir',
      zoneSeed: 123,
      totalFloors: 4,
      hostiles: makeHostiles('f1', 1),
      walkableTiles: makeRoomTiles(),
    });

    // Clear Floor 1 -> descend to Floor 2 -> clear Floor 2 -> descend to Floor 3
    onFloorHostileDefeated(state, 'f1-h-1');
    descendToNextFloor(state, makeHostiles('f2', 1));
    onFloorHostileDefeated(state, 'f2-h-1');
    descendToNextFloor(state, makeHostiles('f3', 1));

    expect(state.currentFloor).toBe(3);
    expect(state.sealedFloors).toEqual([1, 2]);

    expect(attemptBacktrackToFloor(state, 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 3,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });
    expect(attemptBacktrackToFloor(state, 2)).toEqual({
      allowed: false,
      targetFloor: 2,
      currentFloor: 3,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });
    expect(attemptBacktrackToFloor(state, 0)).toEqual({
      allowed: false,
      targetFloor: 0,
      currentFloor: 3,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });
    expect(attemptBacktrackToFloor(state, 3)).toEqual({
      allowed: true,
      targetFloor: 3,
      currentFloor: 3,
      reason: null,
    });
    expect(attemptBacktrackToFloor(state, 4)).toEqual({
      allowed: false,
      targetFloor: 4,
      currentFloor: 3,
      reason: 'FLOOR_NOT_REACHED',
    });
  });

  it('triggers 120-step boss telegraph -> boss active -> boss defeated -> extraction unlocked on final floor', () => {
    const tiles = makeRoomTiles();
    const state = createSectorFloorDescent({
      zoneId: 'corroded_noir',
      tilesetId: 'tileset_corroded_noir',
      zoneSeed: 555,
      totalFloors: 3,
      hostiles: makeHostiles('f1', 1),
      playerPos: { x: 0, z: 0 },
      walkableTiles: tiles,
    });

    // Descend floors 1 -> 2 -> 3
    onFloorHostileDefeated(state, 'f1-h-1');
    descendToNextFloor(state, makeHostiles('f2', 1));
    onFloorHostileDefeated(state, 'f2-h-1');
    descendToNextFloor(state, makeHostiles('f3', 2));

    const snapClearingFinal = getSectorFloorDescentHudSnapshot(state);
    expect(snapClearingFinal).toMatchObject({
      currentFloor: 3,
      totalFloors: 3,
      isFinalFloor: true,
      floorLabel: 'FLOOR 3/3',
      statusBanner: FINAL_FLOOR_ALERT,
      descentGateOpen: false,
      extractionGateOpen: false,
      sealedFloorsCount: 2,
    });

    // Cannot defeat boss before it is active
    expect(onFinalFloorBossDefeated(state)).toEqual([]);
    expect(state.extractionGateOpen).toBe(false);

    // Clear hostiles on final floor -> triggers 120-step boss telegraph
    expect(onFloorHostileDefeated(state, 'f3-h-1')).toEqual([]);
    const telegraphEvents = onFloorHostileDefeated(state, 'f3-h-2', { x: 0, z: 0 }, tiles);
    expect(telegraphEvents).toHaveLength(1);
    expect(telegraphEvents[0]).toMatchObject({
      type: 'finalFloorBossTelegraphStarted',
      floorIndex: 3,
      totalFloors: 3,
      alert: BOSS_SUMMON_ALERT_TEXT,
      foleyCue: BOSS_SUMMON_FOLEY_CUE,
      telegraphSteps: BOSS_SUMMON_TELEGRAPH_STEPS,
    });
    expect(state.floorStatus).toBe('boss_telegraphing');
    expect(state.descentGateOpen).toBe(false);
    expect(state.extractionGateOpen).toBe(false);
    expect(state.activeClearance.bossState).toBe('telegraphing');
    expect(state.activeClearance.bossSummonTelegraph).toBe(120);

    // Advance 119 ticks: still telegraphing
    const preSummonEvents = stepSectorFloorDescent(state, 119);
    expect(preSummonEvents).toEqual([]);
    expect(state.floorStatus).toBe('boss_telegraphing');
    expect(state.activeClearance.bossState).toBe('telegraphing');
    expect(state.activeClearance.bossSummonTelegraph).toBe(1);
    expect(onFinalFloorBossDefeated(state)).toEqual([]);

    // Tick 120: boss becomes active
    const summonEvents = stepSectorFloorDescent(state, 1);
    expect(summonEvents).toHaveLength(1);
    expect(summonEvents[0]).toMatchObject({
      type: 'finalFloorBossSummoned',
      tick: 120,
      floorIndex: 3,
      totalFloors: 3,
    });
    expect(state.floorStatus).toBe('boss_active');
    expect(state.activeClearance.bossState).toBe('boss_active');
    expect(state.extractionGateOpen).toBe(false);

    const snapBossActive = getSectorFloorDescentHudSnapshot(state);
    expect(snapBossActive.clearance.hudMode).toBe('boss_banner');
    expect(snapBossActive.extractionGateOpen).toBe(false);

    // Defeat final boss -> zone cleared & extraction gate unlocked
    const bossDefeatEvents = onFinalFloorBossDefeated(state);
    expect(bossDefeatEvents).toHaveLength(1);
    expect(bossDefeatEvents[0]).toMatchObject({
      type: 'zoneBossDefeatedAndExtractionUnlocked',
      tick: 120,
      floorIndex: 3,
      totalFloors: 3,
      extractionGateOpen: true,
    });
    expect(state.floorStatus).toBe('zone_cleared');
    expect(state.extractionGateOpen).toBe(true);
    expect(state.activeClearance.exitGateUnlocked).toBe(true);
    expect(state.totalHostilesDefeatedAcrossFloors).toBe(4);

    // Duplicate boss defeat is idempotent
    expect(onFinalFloorBossDefeated(state)).toEqual([]);

    const snapCleared = getSectorFloorDescentHudSnapshot(state);
    expect(snapCleared).toMatchObject({
      currentFloor: 3,
      totalFloors: 3,
      isFinalFloor: true,
      floorLabel: 'FLOOR 3/3',
      descentGateOpen: false,
      extractionGateOpen: true,
      sealedFloorsCount: 2,
    });
    expect(snapCleared.clearance.hudMode).toBe('exit_unlocked');
    expect(snapCleared.clearance.exitGateUnlocked).toBe(true);
  });

  it('produces bit-for-bit identical outcomes across identical deterministic input sequences', () => {
    const runScenario = () => {
      const tiles = makeRoomTiles();
      const state = createSectorFloorDescent({
        zoneId: 'subdeck_media',
        tilesetId: 'tileset_subdeck_media',
        zoneSeed: 2026,
        hostiles: makeHostiles('f1', 2),
        playerPos: { x: 0, z: 0 },
        walkableTiles: tiles,
      });

      const recordedEvents = [];
      recordedEvents.push(...onFloorHostileDefeated(state, 'f1-h-1'));
      recordedEvents.push(...stepSectorFloorDescent(state, 5));
      recordedEvents.push(...onFloorHostileDefeated(state, 'f1-h-2'));
      recordedEvents.push(...descendToNextFloor(state, makeHostiles('f2', 2)));
      recordedEvents.push(...onFloorHostileDefeated(state, 'f2-h-1'));
      recordedEvents.push(...onFloorHostileDefeated(state, 'f2-h-2'));

      while (state.currentFloor < state.totalFloors) {
        const nextIdx = state.currentFloor + 1;
        recordedEvents.push(...descendToNextFloor(state, makeHostiles(`f${nextIdx}`, 2)));
        recordedEvents.push(...onFloorHostileDefeated(state, `f${nextIdx}-h-1`));
        recordedEvents.push(...onFloorHostileDefeated(state, `f${nextIdx}-h-2`));
      }

      recordedEvents.push(...stepSectorFloorDescent(state, BOSS_SUMMON_TELEGRAPH_STEPS));
      recordedEvents.push(...onFinalFloorBossDefeated(state));

      return {
        state,
        hud: getSectorFloorDescentHudSnapshot(state),
        recordedEvents,
      };
    };

    const runA = runScenario();
    const runB = runScenario();

    expect(runA).toEqual(runB);
    expect(runA.state.floorStatus).toBe('zone_cleared');
    expect(runA.state.extractionGateOpen).toBe(true);
    expect(runA.hud.sealedFloorsCount).toBe(runA.state.totalFloors - 1);
  });

  it('supports resuming at a checkpointed initialFloor with earlier floors sealed', () => {
    const resumed = createSectorFloorDescent({
      zoneId: 'subdeck_media',
      zoneSeed: 314,
      initialFloor: 3,
      hostiles: makeHostiles('f3', 2),
      walkableTiles: makeRoomTiles(),
    });
    expect(resumed.totalFloors).toBe(4);
    expect(resumed.currentFloor).toBe(3);
    expect(resumed.sealedFloors).toEqual([1, 2]);
    expect(resumed.currentFloorSeed).toBe(deriveFloorSeed(314, 3));
    expect(resumed.hudAlert).toBeNull();

    const resumedFinal = createSectorFloorDescent({
      zoneId: 'cyanotype_vault',
      zoneSeed: 314,
      initialFloor: 5,
      hostiles: makeHostiles('f5', 1),
      walkableTiles: makeRoomTiles(),
    });
    expect(resumedFinal.totalFloors).toBe(5);
    expect(resumedFinal.currentFloor).toBe(5);
    expect(resumedFinal.sealedFloors).toEqual([1, 2, 3, 4]);
    expect(resumedFinal.hudAlert).toBe(FINAL_FLOOR_ALERT);
  });
});

it('floor descent has no direct renderer or browser dependency', () => {
  const source = readModuleSource('src/sim/systems/sectorFloorDescent.ts');
  expect(source).not.toMatch(
    /['"]three(?:\/|['"])|\b(?:document|window|HTMLElement|requestAnimationFrame)\b/,
  );
});
