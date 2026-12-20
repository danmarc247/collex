import { describe, expect, it } from 'vitest';
import {
  BOSS_SPAWN_MIN_DISTANCE_M,
  BOSS_SUMMON_ALERT_TEXT,
  BOSS_SUMMON_FOLEY_CUE,
  BOSS_SUMMON_TELEGRAPH_STEPS,
  computeClearancePct,
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
  onHostileDefeated,
  onLocalBossDefeated,
  type SectorClearanceEvent,
  selectBossSpawnTile,
  shouldRevealStragglerPings,
  stepSectorClearance,
  type WalkableTileCandidate,
  walkableTilesFromNavGrid,
} from '../../../src/sim/systems/sectorClearance';

function makeLargeRoomTiles(): WalkableTileCandidate[] {
  const tiles: WalkableTileCandidate[] = [];
  for (let z = -12; z <= 12; z += 2) {
    for (let x = -12; x <= 12; x += 2) {
      tiles.push({ x, z, walkable: true });
    }
  }
  return tiles;
}

describe('Sector Clearance Gauge & Local Boss Summoning', () => {
  it('guarantees zero pre-spawned local boss and locked exit gate on sector boot', () => {
    const state = createSectorClearanceState({
      initialHostiles: 10,
      playerPos: { x: 0, z: 0 },
      walkableTiles: makeLargeRoomTiles(),
    });

    expect(state.bossState).toBe('dormant');
    expect(state.initialHostiles).toBe(10);
    expect(state.defeatedHostiles).toBe(0);
    expect(state.remainingHostiles).toBe(10);
    expect(state.clearancePct).toBe(0);
    expect(state.sectorCleared).toBe(false);
    expect(state.bossSummonTelegraph).toBe(0);
    expect(state.bossSpawnTile).toBeNull();
    expect(state.telegraphBeacon).toBeNull();
    expect(state.exitGateUnlocked).toBe(false);
    expect(state.guaranteedBossLootAwarded).toBe(false);
    expect(state.stragglerPingsActive).toBe(false);
    expect(state.stragglerPings).toEqual([]);
  });

  it('tracks defeatedHostiles, remainingHostiles, and clearancePct deterministically', () => {
    const hostiles = Array.from({ length: 8 }, (_, idx) => ({
      id: `h-${idx + 1}`,
      x: 2 + idx,
      z: 3,
    }));
    const state = createSectorClearanceState({ hostiles, walkableTiles: makeLargeRoomTiles() });

    expect(state.remainingHostiles).toBe(8);
    expect(state.clearancePct).toBe(0);

    onHostileDefeated(state, { hostileId: 'h-1' });
    expect(state.defeatedHostiles).toBe(1);
    expect(state.remainingHostiles).toBe(7);
    expect(state.clearancePct).toBe(12.5);

    // Duplicate defeat of the same hostile ID is idempotent.
    onHostileDefeated(state, { hostileId: 'h-1' });
    expect(state.defeatedHostiles).toBe(1);
    expect(state.remainingHostiles).toBe(7);

    onHostileDefeated(state, { count: 3 });
    expect(state.defeatedHostiles).toBe(4);
    expect(state.remainingHostiles).toBe(4);
    expect(state.clearancePct).toBe(50);

    expect(computeClearancePct(0, 0)).toBe(100);
    expect(computeClearancePct(10, 15)).toBe(100);
  });

  it('reveals exact straggler minimap pings only when 1 <= remainingHostiles <= 5', () => {
    const hostiles = [
      { id: 'e1', x: 1.5, z: 2.5 },
      { id: 'e2', x: 4.0, z: -1.0 },
      { id: 'e3', x: -3.5, z: 6.0 },
      { id: 'e4', x: 7.0, z: 7.0 },
      { id: 'e5', x: -6.0, z: -4.0 },
      { id: 'e6', x: 9.0, z: 1.0 },
    ];
    const state = createSectorClearanceState({ hostiles, walkableTiles: makeLargeRoomTiles() });

    // 6 remaining -> straggler pings inactive
    expect(shouldRevealStragglerPings(6)).toBe(false);
    expect(state.stragglerPingsActive).toBe(false);
    expect(state.stragglerPings).toEqual([]);

    // Drop to 5 -> pings activate
    onHostileDefeated(state, { hostileId: 'e6' });
    expect(state.remainingHostiles).toBe(5);
    expect(state.stragglerPingsActive).toBe(true);
    expect(state.stragglerPings).toHaveLength(5);

    // Drop to 3 -> exact straggler coordinates published
    onHostileDefeated(state, { hostileId: 'e4' });
    onHostileDefeated(state, { hostileId: 'e5' });
    expect(state.remainingHostiles).toBe(3);
    expect(state.stragglerPingsActive).toBe(true);
    expect(state.stragglerPings).toEqual([
      { id: 'e1', x: 1.5, z: 2.5 },
      { id: 'e2', x: 4.0, z: -1.0 },
      { id: 'e3', x: -3.5, z: 6.0 },
    ]);

    // Step sync updates straggler coordinates live as enemies move
    stepSectorClearance(state, {
      aliveHostiles: [
        { id: 'e1', x: 2.25, z: 2.75 },
        { id: 'e2', x: 4.5, z: -0.5 },
        { id: 'e3', x: -3.0, z: 5.5 },
      ],
    });
    expect(state.stragglerPings).toEqual([
      { id: 'e1', x: 2.25, z: 2.75 },
      { id: 'e2', x: 4.5, z: -0.5 },
      { id: 'e3', x: -3.0, z: 5.5 },
    ]);

    // Drop to 0 -> straggler pings turn off
    stepSectorClearance(state, { aliveHostiles: [] });
    expect(state.remainingHostiles).toBe(0);
    expect(state.stragglerPingsActive).toBe(false);
    expect(state.stragglerPings).toEqual([]);
  });

  it('triggers a 120-step telegraph on zero hostiles and summons the local boss on completion', () => {
    const tiles = makeLargeRoomTiles();
    const state = createSectorClearanceState({
      initialHostiles: 2,
      playerPos: { x: 0, z: 0 },
      walkableTiles: tiles,
    });

    const ev1 = onHostileDefeated(state);
    expect(ev1).toEqual([]);
    expect(state.bossState).toBe('dormant');
    expect(state.exitGateUnlocked).toBe(false);

    const ev2 = onHostileDefeated(state, { playerPos: { x: 0, z: 0 }, walkableTiles: tiles });
    expect(ev2).toHaveLength(1);
    expect(ev2[0]).toMatchObject({
      type: 'sectorCleared',
      initialHostiles: 2,
      defeatedHostiles: 2,
      telegraphSteps: BOSS_SUMMON_TELEGRAPH_STEPS,
      hudAlert: BOSS_SUMMON_ALERT_TEXT,
      foleyCue: BOSS_SUMMON_FOLEY_CUE,
    });

    expect(state.sectorCleared).toBe(true);
    expect(state.bossState).toBe('telegraphing');
    expect(state.bossSummonTelegraph).toBe(120);
    expect(state.hudAlert).toBe(BOSS_SUMMON_ALERT_TEXT);
    expect(state.foleyCue).toBe(BOSS_SUMMON_FOLEY_CUE);
    expect(state.telegraphBeacon).not.toBeNull();
    expect(state.bossSpawnTile).not.toBeNull();
    expect(state.bossSpawnTile?.distanceM).toBeGreaterThanOrEqual(BOSS_SPAWN_MIN_DISTANCE_M);
    expect(state.exitGateUnlocked).toBe(false);

    // Step 119 times: still telegraphing
    for (let i = 0; i < 119; i++) {
      const stepEvents = stepSectorClearance(state);
      expect(stepEvents).toEqual([]);
      expect(state.bossState).toBe('telegraphing');
      expect(state.bossSummonTelegraph).toBe(119 - i);
      expect(state.exitGateUnlocked).toBe(false);
    }

    // Step 120: telegraph finishes, boss_active + localBossSummoned emitted
    const finalEvents = stepSectorClearance(state);
    expect(finalEvents).toHaveLength(1);
    expect(finalEvents[0]).toMatchObject({
      type: 'localBossSummoned',
      tick: 120,
      spawnTile: state.bossSpawnTile,
      hudMode: 'boss_banner',
    });
    expect(state.bossState).toBe('boss_active');
    expect(state.bossSummonTelegraph).toBe(0);
    expect(state.telegraphBeacon).toBeNull();
    expect(state.exitGateUnlocked).toBe(false);
  });

  it('selects a walkable tile >= 8 m from K-04 in large rooms and falls back to farthest tile in small rooms', () => {
    const playerPos = { x: 0, z: 0 };

    // Large room with non-walkable tiles and walkable tiles >= 8 m
    const largeRoom: WalkableTileCandidate[] = [
      { x: 2, z: 0, walkable: true },
      { x: 6, z: 0, walkable: true },
      { x: 8, z: 0, walkable: false }, // blocked! must be skipped
      { x: 0, z: 9, walkable: true },
      { x: 12, z: 12, walkable: true },
    ];
    const largeChoice = selectBossSpawnTile(largeRoom, playerPos);
    expect(largeChoice.usedFallback).toBe(false);
    expect(largeChoice.distanceM).toBeGreaterThanOrEqual(8);
    expect(largeChoice.x).toBe(0);
    expect(largeChoice.z).toBe(9);

    // Small room where every walkable tile is < 8 m away
    const smallRoom: WalkableTileCandidate[] = [
      { x: 1, z: 1, walkable: true },
      { x: 3, z: 4, walkable: true }, // dist = 5 m
      { x: 4, z: 5, walkable: true }, // dist = sqrt(41) ~= 6.403 m (farthest)
      { x: 7, z: 7, walkable: false }, // blocked, must NOT be picked
    ];
    const fallbackChoice = selectBossSpawnTile(smallRoom, playerPos);
    expect(fallbackChoice.usedFallback).toBe(true);
    expect(fallbackChoice.x).toBe(4);
    expect(fallbackChoice.z).toBe(5);
    expect(fallbackChoice.distanceM).toBeCloseTo(Math.hypot(4, 5), 6);

    // Nav grid conversion helper produces walkable-only tiles
    const navTiles = walkableTilesFromNavGrid({
      w: 3,
      h: 2,
      walk: new Uint8Array([1, 0, 1, 0, 1, 0]),
    });
    expect(navTiles).toHaveLength(3);
    expect(navTiles.every((t) => t.walkable)).toBe(true);
  });

  it('keeps exitGateUnlocked === false until onLocalBossDefeated() unlocks it and emits exitGateUnlocked', () => {
    const tiles = makeLargeRoomTiles();
    const state = createSectorClearanceState({
      initialHostiles: 1,
      playerPos: { x: 0, z: 0 },
      walkableTiles: tiles,
    });

    // Cannot defeat boss before it is summoned
    expect(onLocalBossDefeated(state)).toEqual([]);
    expect(state.exitGateUnlocked).toBe(false);
    expect(state.bossState).toBe('dormant');

    // Clear sector -> telegraphing
    onHostileDefeated(state);
    expect(state.bossState).toBe('telegraphing');
    expect(onLocalBossDefeated(state)).toEqual([]);
    expect(state.exitGateUnlocked).toBe(false);

    // Complete 120-step telegraph -> boss_active
    for (let i = 0; i < 120; i++) stepSectorClearance(state);
    expect(state.bossState).toBe('boss_active');
    expect(state.exitGateUnlocked).toBe(false);
    expect(getSectorClearanceHudSnapshot(state).hudMode).toBe('boss_banner');

    // Defeat local boss -> unlocks exit gate and awards guaranteed boss loot
    const defeatEvents = onLocalBossDefeated(state);
    expect(defeatEvents).toHaveLength(1);
    expect(defeatEvents[0]).toMatchObject({
      type: 'exitGateUnlocked',
      exitGateUnlocked: true,
    });
    expect(state.bossState).toBe('defeated');
    expect(state.exitGateUnlocked).toBe(true);
    expect(state.guaranteedBossLootAwarded).toBe(true);
    expect(state.bossLootPayout).not.toBeNull();
    expect(getSectorClearanceHudSnapshot(state).hudMode).toBe('exit_unlocked');

    // Repeat call is idempotent
    expect(onLocalBossDefeated(state)).toEqual([]);
  });

  it('is strictly deterministic across repeated runs with identical inputs', () => {
    const runScenario = (): { events: SectorClearanceEvent[]; finalTick: number; spawn: unknown } => {
      const tiles = makeLargeRoomTiles();
      const events: SectorClearanceEvent[] = [];
      const state = createSectorClearanceState({
        hostiles: [
          { id: 'a', x: 2, z: 2 },
          { id: 'b', x: -3, z: 4 },
        ],
        playerPos: { x: 1, z: 1 },
        walkableTiles: tiles,
      });

      events.push(...onHostileDefeated(state, { hostileId: 'a' }));
      events.push(...stepSectorClearance(state, { eventSink: undefined }));
      events.push(...onHostileDefeated(state, { hostileId: 'b' }));
      for (let i = 0; i < 120; i++) {
        stepSectorClearance(state, { eventSink: events });
      }
      events.push(...onLocalBossDefeated(state));
      return { events, finalTick: state.tick, spawn: state.bossSpawnTile };
    };

    expect(runScenario()).toEqual(runScenario());
  });
});
