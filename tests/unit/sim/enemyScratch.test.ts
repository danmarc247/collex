/** What the enemy step keeps between steps stays small and never changes a result (Collex-jxca, Collex-jzwq). */
import { expect, test } from 'vitest';
import {
  createFixedPostState,
  createRoomPackMemberState,
  stepFixedPost,
  stepRoomPack,
} from '../../../src/sim/ai/enemyRoaming';
import { createInertiaProfiles, MAX_SIZED_PROFILES } from '../../../src/sim/systems/enemies/inertiaProfile';

test('the profiles of unusual widths have a limit', () => {
  const profiles = createInertiaProfiles();
  for (let i = 0; i < 1000; i++) {
    const radius = 1 + i / 1000;
    expect(profiles.profileFor('runner', radius).radius).toBe(radius);
    expect(profiles.profileFor('runner', radius)).toBe(profiles.profileFor('runner', radius));
  }
  expect(profiles.kept('runner')).toBeLessThanOrEqual(MAX_SIZED_PROFILES);
  expect(profiles.kept('drone')).toBe(0);
});

const pack = () =>
  Array.from({ length: 7 }, (_, i) =>
    createRoomPackMemberState({
      id: String(i),
      packId: 1 + (i % 2),
      roomCenter: { x: 10, z: 10 },
      roomRadiusM: 4,
      // Two members share a place.
      position: { x: 10 + (i % 6) * 0.7, z: 9 + (i % 6) * 0.4 },
      homeOffset: { x: 1 - i, z: i / 2 },
    }),
  );

test.each([
  ['calm', null],
  ['alerted', { x: 12, z: 12 }],
])('a pack that is stepped in place walks like one that is copied: %s', (_name, playerPos) => {
  let copied = pack();
  const own = pack();
  const [first] = own;
  for (let i = 0; i < 200; i++) {
    const before = structuredClone(copied);
    const next = stepRoomPack(copied, { playerPos });
    expect(copied).toEqual(before);
    copied = next;
    expect(stepRoomPack(own, { playerPos }, undefined, true)).toBe(own);
    expect(own).toEqual(copied);
  }
  expect(own[0]).toBe(first);
});

test('a guard that is stepped in place moves like one that is copied', () => {
  const config = { anchor: { x: 5, z: 5 }, position: { x: 7, z: 5 }, baseHeading: 1 };
  let copied = createFixedPostState(config);
  const own = createFixedPostState(config);
  for (let i = 0; i < 300; i++) {
    const target = i > 60 && i < 120 ? { x: 9, z: 9 } : null;
    const before = structuredClone(copied);
    const { state } = stepFixedPost(copied, { target });
    expect(copied).toEqual(before);
    copied = state;
    expect(stepFixedPost(own, { target }, undefined, own).state).toBe(own);
    expect(own).toEqual(copied);
  }
});
