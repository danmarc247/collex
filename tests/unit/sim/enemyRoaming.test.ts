/**
 * Unit tests for pure-sim Enemy Roaming.
 * Covers all scenarios in openspec/changes/enemy-logarithmic-movement-and-roaming-rules.
 */
import { describe, expect, test } from 'vitest';
import {
  advanceCorridorPatrol,
  createFixedPostState,
  createRoomPackMemberState,
  createSmallCorridorState,
  propagatePackAggro,
  ROAMING_STEP_S,
  stepFixedPost,
  stepRoomPack,
  stepSmallCorridor,
  validateCorridorWaypoints,
} from '../../../src/sim/ai/enemyRoaming';

const DT = ROAMING_STEP_S;

describe('enemyRoaming: fixed_post behavior', () => {
  test('Enemy patrols around fixed anchor with subtle scan sweeps when unaggressed', () => {
    let state = createFixedPostState({
      anchor: { x: 20, z: 20 },
      baseHeading: 0,
    });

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

  test('Guard pursues beyond six meters and returns only after losing the target', () => {
    let state = createFixedPostState({
      anchor: { x: 0, z: 0 },
      aggroRadiusM: 12,
      moveSpeed: 4,
      returnSpeed: 3,
    });

    const farTarget = { x: 10, z: 0 };
    for (let i = 0; i < 145; i++) {
      const res = stepFixedPost(state, { target: farTarget, targetDetected: true }, DT);
      state = res.state;
      expect(state.phase).toBe('chase');
      expect(res.disengagedThisStep).toBe(false);
    }
    expect(state.position.x).toBeGreaterThan(9);
    const lost = stepFixedPost(state, { target: null }, DT);
    expect(lost.disengagedThisStep).toBe(true);
    state = lost.state;
    for (let i = 0; i < 300; i++) state = stepFixedPost(state, { target: null }, DT).state;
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

  test.each(['ping_pong', 'loop'] as const)(
    'live %s patrol matches the immutable API through turns and rests',
    (patrolMode) => {
      const live = createSmallCorridorState({
        waypoints: [
          { x: 0, z: 0 },
          { x: 5, z: 1 },
          { x: 10, z: 0 },
        ],
        patrolMode,
      });
      let state = structuredClone(live);
      for (let i = 0; i < 720; i++) {
        const previous = structuredClone(state);
        const next = stepSmallCorridor(state, DT);
        expect(state).toEqual(previous);
        advanceCorridorPatrol(live, DT);
        expect(live).toEqual(next.state);
        state = next.state;
      }
      expect(live.completedEndpoints).toBeGreaterThan(0);
    },
  );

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
