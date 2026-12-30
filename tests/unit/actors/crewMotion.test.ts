/** openspec: art-direction-overhaul, outpost-operators. Work, heads and loose ends of the walking crew. */
import * as THREE from 'three/webgpu';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import {
  createHubNpcView,
  disposeSharedHubNpcCache,
  type HubNpcPose,
} from '../../../src/game/view/actors/hubNpcView';
import { ATTENTION } from '../../../src/game/view/actors/hubNpcView/attention';
import { CREW_PIECES } from '../../../src/game/view/actors/hubNpcView/crewBodies';
import { createCrewPose, crewWork } from '../../../src/game/view/actors/hubNpcView/crewWork';
import { createSway, SWAY, swing } from '../../../src/game/view/actors/people/sway';
import { HUB_CREW_CAST, HUB_CREW_IDS } from '../../../src/sim/npc/crewCast';
import { crewFromDisk } from '../fixtures/crewFiles';

const FRAME = 1 / 60;
const FAR = { x: 100, z: 100 };
beforeAll(crewFromDisk);
afterEach(disposeSharedHubNpcCache);

const values = (p: ReturnType<typeof createCrewPose>) => [
  p.bend,
  p.twist,
  p.nod,
  p.look,
  p.lift,
  ...Object.values(p.left),
  ...Object.values(p.right),
];

// Scenario: The crew works while it stands
describe.each(HUB_CREW_IDS)('work of %s', (id) => {
  test('begins at rest, moves, never jumps and stays within reach', () => {
    const pose = createCrewPose();
    let before = values(crewWork(id, 0, pose));
    for (const v of before) expect(v).toBeCloseTo(0, 6);
    let most = 0;
    for (let i = 1; i < 1800; i++) {
      const now = values(crewWork(id, i * FRAME, pose));
      now.forEach((v, k) => {
        expect(Math.abs(v - (before[k] ?? 0)), `${k} at ${i}`).toBeLessThan(0.04);
        most = Math.max(most, Math.abs(v));
      });
      before = now;
      for (const hand of [pose.left, pose.right])
        expect(Math.hypot(hand.x, hand.y, hand.z)).toBeLessThan(0.45);
    }
    expect(most).toBeGreaterThan(0.07);
  });
});

const crew = (over: Partial<HubNpcPose> = {}, who = 'sweeper_0'): HubNpcPose[] =>
  HUB_CREW_CAST.map(({ npcId }, i) => ({
    id: npcId,
    x: 6 * i,
    z: 0,
    yaw: 0,
    state: 'walk',
    braced: false,
    ...(npcId === who ? over : {}),
  }));
const placeOf = (npcId: string) => HUB_CREW_CAST.findIndex((c) => c.npcId === npcId);
const PIECE = { trunk: 0, leg: 2, forearm: 7, head: 9, gear: 10 } as const;

function watch(npcId: string) {
  const view = createHubNpcView();
  const first = placeOf(npcId) * CREW_PIECES;
  const m = new THREE.Matrix4();
  return {
    view,
    run(seconds: number, npc: Partial<HubNpcPose>, player: { x: number; z: number } | null, still = false) {
      for (let t = 0; t < seconds; t += FRAME) view.sync(crew(npc, npcId), null, FRAME, null, player, still);
    },
    /** Turn of a piece as a quaternion. */
    turn(piece: number) {
      view.silhouetteBatch.getMatrixAt(first + piece, m);
      return new THREE.Quaternion().setFromRotationMatrix(m.extractRotation(m));
    },
  };
}
const yawOf = (q: THREE.Quaternion) => new THREE.Euler().setFromQuaternion(q, 'YXZ').y;

test('the sweeper sweeps while standing, and the feet stay where they are', () => {
  const w = watch('sweeper_0');
  const x = 6 * placeOf('sweeper_0');
  const trunk: number[] = [];
  const leg: number[] = [];
  for (let i = 0; i < 40; i++) {
    w.run(0.1, { x }, FAR);
    trunk.push(yawOf(w.turn(PIECE.trunk)));
    leg.push(yawOf(w.turn(PIECE.leg)));
  }
  const range = (v: number[]) => Math.max(...v) - Math.min(...v);
  expect(range(trunk)).toBeGreaterThan(0.45);
  expect(range(leg)).toBeLessThan(0.25);
  w.view.dispose();
});

test('work stops for a player who comes close, while walking and with reduced motion', () => {
  const x = 6 * placeOf('smoker_2');
  const w = watch('smoker_2');
  const work = () => (w.view.getSlot('smoker_2') as unknown as { work: number }).work;
  w.run(2, { x }, FAR);
  expect(work()).toBe(1);
  w.run(1, { x }, { x: x + ATTENTION.stop - 0.4, z: 0 });
  expect(work()).toBe(0);
  w.run(2, { x }, FAR);
  expect(work()).toBe(1);
  w.run(1, { x }, FAR, true);
  expect(work()).toBe(0);
  w.view.dispose();
});

// Scenario: Heads turn to the player
test('a head turns to a player who is near, not to one far away or behind', () => {
  const x = 6 * placeOf('courier_1');
  const look = (player: { x: number; z: number }) => {
    const w = watch('courier_1');
    w.run(2, { x }, player, true);
    const yaw = yawOf(w.turn(PIECE.trunk).invert().multiply(w.turn(PIECE.head)));
    w.view.dispose();
    return yaw;
  };
  expect(look({ x: x + 2, z: 2 })).toBeGreaterThan(0.6);
  expect(look({ x: x - 2, z: 2 })).toBeLessThan(-0.6);
  expect(Math.abs(look({ x: x + 6, z: 6 }))).toBeLessThan(0.05);
  expect(Math.abs(look({ x, z: -2.5 }))).toBeLessThan(0.05);
  expect(look({ x: x + 3, z: 0 })).toBeLessThanOrEqual(ATTENTION.turn + 0.01);
});

// Scenario: Heads turn to the player
test('the head turns back when the player is gone', () => {
  const x = 6 * placeOf('courier_1');
  const w = watch('courier_1');
  const yaw = () => yawOf(w.turn(PIECE.trunk).invert().multiply(w.turn(PIECE.head)));
  w.run(2, { x }, { x: x + 2, z: 2 }, true);
  expect(yaw()).toBeGreaterThan(0.6);
  w.run(2, { x }, FAR, true);
  expect(Math.abs(yaw())).toBeLessThan(0.05);
  w.view.dispose();
});

// Scenario: Loose ends follow late
test('however hard a person sets off and turns about, a line never passes half a radian', () => {
  const sway = createSway();
  let most = 0;
  // Sprint, about turn, then a dead stop: each one swings the line past where it was heading.
  for (const [left, ahead] of [
    [6, 8],
    [-6, -8],
    [6, 8],
    [0, 0],
  ] as const)
    for (let i = 0; i < 90; i++) {
      swing(sway, left, ahead, FRAME);
      most = Math.max(most, Math.abs(sway.back), Math.abs(sway.side));
    }
  expect(most).toBeGreaterThan(0.45);
  expect(most).toBeLessThanOrEqual(0.5);
});

test('hoses lag behind a start, swing on after a stop and come to rest', () => {
  const sway = createSway();
  swing(sway, 0, 1.4, FRAME);
  expect(sway.back).toBeGreaterThan(0);
  expect(sway.back).toBeLessThan(0.02);
  for (let i = 0; i < 240; i++) swing(sway, 0, 1.4, FRAME);
  expect(sway.back).toBeCloseTo(1.4 * SWAY.drag, 2);
  let least = 1;
  for (let i = 0; i < 60; i++) {
    swing(sway, 0, 0, FRAME);
    least = Math.min(least, sway.back);
  }
  expect(least).toBeLessThan(-0.05);
  for (let i = 0; i < 300; i++) swing(sway, 0, 0, FRAME);
  expect(sway.back).toBeCloseTo(0, 2);
});

test.each([10, 30, 144])('at %i pictures per second a line hangs as far as at 60', (rate) => {
  const at = (fps: number) => {
    const sway = createSway();
    for (let i = 0; i < fps * 3; i++) swing(sway, 0.4, 1.4, 1 / fps);
    return sway;
  };
  expect(at(rate).back).toBeCloseTo(at(60).back, 2);
  expect(Math.abs(at(rate).side)).toBeLessThanOrEqual(SWAY.most);
});

test('the gear of a walking person moves against the trunk that carries it', () => {
  const w = watch('sweeper_0');
  const from = 6 * placeOf('sweeper_0');
  let most = 0;
  for (let i = 0; i < 60; i++) {
    w.run(FRAME * 0.5, { x: from, z: (i * 1.4) / 60 }, FAR);
    const q = w.turn(PIECE.trunk).invert().multiply(w.turn(PIECE.gear));
    most = Math.max(most, 2 * Math.acos(Math.min(1, Math.abs(q.w))));
  }
  expect(most).toBeGreaterThan(0.12);
  w.view.dispose();
});
