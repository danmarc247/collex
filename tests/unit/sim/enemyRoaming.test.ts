/**
 * Unit tests for pure-sim Enemy Roaming, Entry-Zone Safety Caps & Rare-Spawn Restrictions.
 * Covers all scenarios in openspec/changes/enemy-logarithmic-movement-and-roaming-rules.
 */
import { describe, expect, test } from 'vitest';
import {
  createFixedPostState,
  createRoomPackMemberState,
  createSmallCorridorState,
  createWholeMapRoamerState,
  filterSafeGlobalWaypoints,
  isCommonScoutCandidate,
  isRareOrEliteCandidate,
  pickNextWholeMapWaypoint,
  propagatePackAggro,
  ROAMING_STEP_S,
  ROAMING_TUNING,
  resolveRareSpawnPolicy,
  type SpawnCandidate,
  stepFixedPost,
  stepRoomPack,
  stepSmallCorridor,
  stepWholeMapRoamers,
  validateAndEnforceSpawns,
  validateCorridorWaypoints,
  type WholeMapWaypoint,
  type ZoneSpawnMetadata,
} from '../../../src/sim/ai/enemyRoaming';
import { createRng } from '../../../src/sim/rng';

const DT = ROAMING_STEP_S;

describe('enemyRoaming: fixed_post behavior', () => {
  test('Enemy patrols around fixed anchor with subtle scan sweeps when unaggressed', () => {
    let state = createFixedPostState({
      anchor: { x: 20, z: 20 },
      baseHeading: 0,
      leashRadiusM: 12, // Must clamp to <= 6 m.
    });

    expect(state.leashRadiusM).toBeLessThanOrEqual(ROAMING_TUNING.fixedPostMaxLeashM);
    expect(state.leashRadiusM).toBe(6);

    const headings: number[] = [];
    for (let i = 0; i < 180; i++) {
      const res = stepFixedPost(state, { target: null }, DT);
      state = res.state;
      headings.push(res.heading);
      expect(res.distanceFromAnchor).toBeLessThanOrEqual(state.postToleranceM);
      expect(res.state.phase).toBe('idle_scan');
    }

    const minHeading = Math.min(...headings);
    const maxHeading = Math.max(...headings);
    expect(minHeading).toBeLessThan(-0.15);
    expect(maxHeading).toBeGreaterThan(0.15);
  });

  test('Enemy disengages when target exceeds 6m leash and smoothly returns to post', () => {
    let state = createFixedPostState({
      anchor: { x: 0, z: 0 },
      leashRadiusM: 6,
      aggroRadiusM: 12,
      moveSpeed: 4,
      returnSpeed: 3,
    });

    const farTarget = { x: 10, z: 0 };
    let sawChase = false;
    let sawDisengage = false;

    for (let i = 0; i < 240; i++) {
      const res = stepFixedPost(state, { target: farTarget, targetDetected: true }, DT);
      state = res.state;
      if (state.phase === 'chase') sawChase = true;
      if (res.disengagedThisStep) sawDisengage = true;
      expect(res.distanceFromAnchor).toBeLessThanOrEqual(6 + 4 * DT + 1e-6);
      if (sawDisengage && state.phase === 'idle_scan') {
        break;
      }
    }

    expect(sawChase).toBe(true);
    expect(sawDisengage).toBe(true);

    // Ensure it completes smooth return to anchor even while target remains far away.
    for (let i = 0; i < 300; i++) {
      const res = stepFixedPost(state, { target: farTarget, targetDetected: true }, DT);
      state = res.state;
      if (state.phase === 'idle_scan') break;
    }

    expect(state.phase).toBe('idle_scan');
    expect(Math.hypot(state.position.x, state.position.z)).toBeLessThanOrEqual(state.postToleranceM);
  });
});

describe('enemyRoaming: small_corridor behavior', () => {
  test('validates 2 to 4 waypoints spanning 6 to 14 meters', () => {
    expect(validateCorridorWaypoints([{ x: 0, z: 0 }]).valid).toBe(false);
    expect(
      validateCorridorWaypoints([
        { x: 0, z: 0 },
        { x: 2, z: 0 },
        { x: 4, z: 0 },
        { x: 6, z: 0 },
        { x: 8, z: 0 },
      ]).valid,
    ).toBe(false);
    expect(
      validateCorridorWaypoints([
        { x: 0, z: 0 },
        { x: 3, z: 0 },
      ]).valid,
    ).toBe(false);
    expect(
      validateCorridorWaypoints([
        { x: 0, z: 0 },
        { x: 20, z: 0 },
      ]).valid,
    ).toBe(false);

    const validRoute = validateCorridorWaypoints([
      { x: 0, z: 0 },
      { x: 5, z: 0 },
      { x: 10, z: 2 },
    ]);
    expect(validRoute.valid).toBe(true);
    expect(validRoute.waypointCount).toBe(3);
  });

  test('Enemy patrols corridor waypoints with fluid heading adjustments and endpoint dwell pauses', () => {
    let state = createSmallCorridorState({
      waypoints: [
        { x: 0, z: 0 },
        { x: 5, z: 0 },
        { x: 10, z: 0 },
      ],
      endpointDwellS: 0.75,
      moveSpeed: 3.0,
      validateSpan: true,
    });

    let sawDwell = false;
    let maxHeadingTurnPerStep = 0;
    let prevHeading = state.heading;

    for (let i = 0; i < 600; i++) {
      const res = stepSmallCorridor(state, DT);
      state = res.state;
      if (state.phase === 'dwell') {
        sawDwell = true;
        expect(res.wishVelocity).toEqual({ x: 0, z: 0 });
      }
      const rawDiff = Math.abs(res.heading - prevHeading);
      const stepTurn = rawDiff > Math.PI ? Math.PI * 2 - rawDiff : rawDiff;
      if (stepTurn > maxHeadingTurnPerStep) maxHeadingTurnPerStep = stepTurn;
      prevHeading = res.heading;

      if (state.completedEndpoints >= 2 && state.phase === 'patrol') break;
    }

    expect(sawDwell).toBe(true);
    expect(state.completedEndpoints).toBeGreaterThanOrEqual(2);
    // Heading rotates smoothly rather than snapping 180 degrees in a single step.
    expect(maxHeadingTurnPerStep).toBeLessThanOrEqual(state.turnRateRadPerSec * DT + 1e-6);
  });
});

describe('enemyRoaming: room_pack behavior', () => {
  test('Pack members maintain loose territorial spacing inside room when unaggressed', () => {
    let members = [
      createRoomPackMemberState({
        id: 'pack-a',
        packId: 1,
        roomCenter: { x: 30, z: 30 },
        roomRadiusM: 8,
        position: { x: 30, z: 30 },
        territorialSpacingM: 3.0,
      }),
      createRoomPackMemberState({
        id: 'pack-b',
        packId: 1,
        roomCenter: { x: 30, z: 30 },
        roomRadiusM: 8,
        position: { x: 30.2, z: 30 },
        territorialSpacingM: 3.0,
      }),
      createRoomPackMemberState({
        id: 'pack-c',
        packId: 1,
        roomCenter: { x: 30, z: 30 },
        roomRadiusM: 8,
        position: { x: 30, z: 30.3 },
        territorialSpacingM: 3.0,
      }),
    ];

    for (let i = 0; i < 120; i++) {
      members = stepRoomPack(members, { playerPos: null }, DT);
    }

    const [m0, m1, m2] = members;
    if (!m0 || !m1 || !m2) throw new Error('Expected 3 pack members');

    const dAB = Math.hypot(m0.position.x - m1.position.x, m0.position.z - m1.position.z);
    const dAC = Math.hypot(m0.position.x - m2.position.x, m0.position.z - m2.position.z);
    const dBC = Math.hypot(m1.position.x - m2.position.x, m1.position.z - m2.position.z);

    expect(dAB).toBeGreaterThan(2.0);
    expect(dAC).toBeGreaterThan(2.0);
    expect(dBC).toBeGreaterThan(2.0);
    for (const m of members) {
      expect(Math.hypot(m.position.x - 30, m.position.z - 30)).toBeLessThanOrEqual(8);
    }
  });

  test('Pack members instantly propagate squad aggro within territorial cluster only', () => {
    const members = [
      createRoomPackMemberState({
        id: 'p1-a',
        packId: 1,
        roomCenter: { x: 20, z: 20 },
        roomRadiusM: 8,
        position: { x: 16, z: 20 },
        detectionRadiusM: 6,
      }),
      createRoomPackMemberState({
        id: 'p1-b',
        packId: 1,
        roomCenter: { x: 20, z: 20 },
        roomRadiusM: 8,
        position: { x: 25, z: 20 },
        detectionRadiusM: 6,
      }),
      createRoomPackMemberState({
        id: 'p2-other',
        packId: 2,
        roomCenter: { x: 40, z: 40 },
        roomRadiusM: 8,
        position: { x: 40, z: 40 },
        detectionRadiusM: 6,
      }),
    ];

    // Player is within detectionRadius (6m) of p1-a only, far from p1-b (12m) and p2-other.
    const propagated = propagatePackAggro(members, { playerPos: { x: 13, z: 20 } });
    const [p0, p1, p2] = propagated;
    if (!p0 || !p1 || !p2) throw new Error('Expected 3 propagated pack members');

    expect(p0.alerted).toBe(true);
    expect(p0.phase).toBe('aggro');
    expect(p1.alerted).toBe(true);
    expect(p1.phase).toBe('aggro');
    expect(p1.aggroSourceId).toBe('p1-a');
    expect(p2.alerted).toBe(false);
    expect(p2.phase).toBe('patrol');
  });
});

describe('enemyRoaming: whole_map behavior', () => {
  const entryPoint = { x: 0, z: 0 };
  const waypoints: WholeMapWaypoint[] = [
    { id: 'wp_entry_unsafe', x: 4, z: 0, roomId: 0, neighbors: ['wp_perim_1', 'wp_mid_a'] },
    { id: 'wp_perim_1', x: 14, z: 0, roomId: 1, neighbors: ['wp_mid_a', 'wp_mid_b'] },
    { id: 'wp_perim_2', x: 0, z: 14, roomId: 1, neighbors: ['wp_mid_b', 'wp_far_1'] },
    { id: 'wp_mid_a', x: 25, z: 5, roomId: 2, neighbors: ['wp_perim_1', 'wp_far_1', 'wp_far_2'] },
    { id: 'wp_mid_b', x: 20, z: 20, roomId: 3, neighbors: ['wp_perim_1', 'wp_perim_2', 'wp_far_2'] },
    { id: 'wp_far_1', x: 40, z: 8, roomId: 4, neighbors: ['wp_mid_a', 'wp_far_2'] },
    { id: 'wp_far_2', x: 38, z: 28, roomId: 5, neighbors: ['wp_mid_a', 'wp_mid_b', 'wp_far_1'] },
  ];

  test('Sector-wide navigation avoids entry safe buffer and entry congestion', () => {
    const safeWaypoints = filterSafeGlobalWaypoints(waypoints, entryPoint);
    expect(safeWaypoints.some((w) => w.id === 'wp_entry_unsafe')).toBe(false);

    const rng = createRng(42);
    let roamers = [
      createWholeMapRoamerState({ id: 'r1', position: { x: 25, z: 5 }, currentWaypointId: 'wp_mid_a' }),
      createWholeMapRoamerState({ id: 'r2', position: { x: 20, z: 20 }, currentWaypointId: 'wp_mid_b' }),
      createWholeMapRoamerState({ id: 'r3', position: { x: 40, z: 8 }, currentWaypointId: 'wp_far_1' }),
      createWholeMapRoamerState({ id: 'r4', position: { x: 38, z: 28 }, currentWaypointId: 'wp_far_2' }),
    ];

    // Pre-occupy entry perimeter with 2 roamers near entry to verify third/fourth bypass entry.
    const crowdedRoamers = [
      createWholeMapRoamerState({
        id: 'c1',
        position: { x: 14, z: 0 },
        currentWaypointId: 'wp_perim_1',
        targetWaypointId: 'wp_perim_1',
      }),
      createWholeMapRoamerState({
        id: 'c2',
        position: { x: 0, z: 14 },
        currentWaypointId: 'wp_perim_2',
        targetWaypointId: 'wp_perim_2',
      }),
      createWholeMapRoamerState({
        id: 'c3',
        position: { x: 25, z: 5 },
        currentWaypointId: 'wp_mid_a',
        targetWaypointId: 'wp_mid_a',
      }),
    ];
    const thirdRoamer = crowdedRoamers[2];
    if (!thirdRoamer) throw new Error('Expected third roamer');
    const picked = pickNextWholeMapWaypoint(thirdRoamer, crowdedRoamers, waypoints, entryPoint, rng);
    expect(picked).not.toBeNull();
    expect(picked?.id).not.toBe('wp_entry_unsafe');
    expect(picked?.id).not.toBe('wp_perim_1');
    expect(picked?.id).not.toBe('wp_perim_2');

    for (let step = 0; step < 600; step++) {
      roamers = stepWholeMapRoamers(roamers, waypoints, entryPoint, DT, rng);
      for (const r of roamers) {
        const distFromEntry = Math.hypot(r.position.x - entryPoint.x, r.position.z - entryPoint.z);
        expect(distFromEntry).toBeGreaterThanOrEqual(ROAMING_TUNING.entrySafeBufferM - 1e-5);
      }
      const perimeterCount = roamers.filter(
        (r) =>
          Math.hypot(r.position.x - entryPoint.x, r.position.z - entryPoint.z) <=
          ROAMING_TUNING.entryPerimeterRadiusM,
      ).length;
      expect(perimeterCount).toBeLessThanOrEqual(ROAMING_TUNING.entryPerimeterMaxScouts);
    }
  });
});

describe('enemyRoaming: Entry-zone density caps and rareSpawnPolicy', () => {
  const metadata: ZoneSpawnMetadata = {
    zoneId: 'sector_1_entry',
    zoneKind: 'combat',
    entryPoint: { x: 10, z: 10 },
    allowRareSpawns: true,
  };

  test('Spawn validator restricts entry zone density: 0 inside >=10m buffer, <=2 common scouts in perimeter', () => {
    const candidates: SpawnCandidate[] = [
      // Inside 10 m safe buffer -> MUST be rejected.
      { id: 'too-close-1', kind: 'runner', x: 10, z: 15 },
      { id: 'too-close-2', kind: 'standin', x: 16, z: 16 }, // dist ~8.48 m
      // Inside entry perimeter [10 m, 18 m]: 3 common scouts + 1 non-scout heavy.
      { id: 'perim-scout-1', kind: 'runner', x: 22, z: 10 }, // dist 12 m
      { id: 'perim-scout-2', kind: 'drone', x: 10, z: 24 }, // dist 14 m
      { id: 'perim-heavy', kind: 'enforcer', isScout: false, x: 23, z: 10 }, // dist 13 m (non-scout)
      { id: 'perim-scout-3', kind: 'standin', x: 25, z: 10 }, // dist 15 m (exceeds cap of 2)
      // Outside entry perimeter (> 18 m).
      { id: 'deep-1', kind: 'enforcer', isScout: false, x: 35, z: 10 },
      { id: 'deep-elite', kind: 'enforcer', rarity: 'elite', elite: true, x: 42, z: 10 },
    ];

    const result = validateAndEnforceSpawns(candidates, metadata);

    expect(result.valid).toBe(false);
    expect(result.stats.safeBufferCount).toBe(0);
    expect(result.stats.perimeterScoutCount).toBe(2);
    expect(result.accepted.map((c) => c.id)).toEqual([
      'perim-scout-1',
      'perim-scout-2',
      'deep-1',
      'deep-elite',
    ]);
    expect(result.rejected.map((r) => [r.candidate.id, r.reason])).toEqual([
      ['too-close-1', 'entry_safe_buffer'],
      ['too-close-2', 'entry_safe_buffer'],
      ['perim-heavy', 'entry_perimeter_non_scout'],
      ['perim-scout-3', 'entry_perimeter_scout_cap'],
    ]);
  });

  test('Spawn policy blocks rare/elite placement in entry zones, hubs, and allowRareSpawns: false maps', () => {
    expect(resolveRareSpawnPolicy({ isEntryZone: true })).toBe('never');
    expect(resolveRareSpawnPolicy({ isHub: true })).toBe('never');
    expect(resolveRareSpawnPolicy({ zoneKind: 'hub' })).toBe('never');
    expect(resolveRareSpawnPolicy({ allowRareSpawns: false })).toBe('never');
    expect(
      resolveRareSpawnPolicy({ allowRareSpawns: true, entryPoint: { x: 0, z: 0 } }, { x: 12, z: 0 }),
    ).toBe('never');
    expect(
      resolveRareSpawnPolicy({ allowRareSpawns: true, entryPoint: { x: 0, z: 0 } }, { x: 30, z: 0 }),
    ).toBe('standard');

    expect(isRareOrEliteCandidate({ rarity: 'rare' })).toBe(true);
    expect(isRareOrEliteCandidate({ elite: true })).toBe(true);
    expect(isCommonScoutCandidate({ kind: 'runner', rarity: 'common' })).toBe(true);
    expect(isCommonScoutCandidate({ kind: 'runner', rarity: 'rare' })).toBe(false);

    const forbiddenMeta: ZoneSpawnMetadata = {
      zoneId: 'hub_foundry',
      isHub: true,
      allowRareSpawns: false,
      entryPoint: { x: 0, z: 0 },
    };

    const candidates: SpawnCandidate[] = [
      { id: 'rare-1', kind: 'heretic', rarity: 'rare', x: 25, z: 0 },
      { id: 'elite-1', kind: 'enforcer', elite: true, rarity: 'elite', x: 30, z: 0 },
      { id: 'common-1', kind: 'standin', rarity: 'common', x: 35, z: 0 },
    ];

    // Mode A: leave forbidden slots empty.
    const droppedRes = validateAndEnforceSpawns(candidates, forbiddenMeta, {
      substituteRareWithCommon: false,
    });
    expect(droppedRes.valid).toBe(false);
    expect(droppedRes.rareSpawnPolicy).toBe('never');
    expect(droppedRes.stats.rareOrEliteCount).toBe(0);
    expect(droppedRes.accepted.map((c) => c.id)).toEqual(['common-1']);
    expect(droppedRes.rejected.map((r) => r.reason)).toEqual([
      'rare_spawn_forbidden',
      'rare_spawn_forbidden',
    ]);

    // Mode B: deterministically substitute standard common unit when enabled.
    const subRes = validateAndEnforceSpawns(candidates, forbiddenMeta, {
      substituteRareWithCommon: true,
      fallbackCommonKind: 'standin',
    });
    expect(subRes.valid).toBe(false);
    expect(subRes.stats.rareOrEliteCount).toBe(0);
    expect(subRes.stats.substitutedCount).toBe(2);
    expect(subRes.accepted.every((c) => !isRareOrEliteCandidate(c))).toBe(true);
    expect(subRes.accepted.map((c) => c.kind)).toEqual(['standin', 'standin', 'standin']);
  });
});
