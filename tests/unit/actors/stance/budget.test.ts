/**
 * What the pose of a crowd may cost. Work is counted, not timed: a count is the same on a busy machine.
 * openspec: art-direction-overhaul, minor-figure-look "Menacing stance".
 */
import v8 from 'node:v8';
import vm from 'node:vm';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createJointPoseCache } from '../../../../src/game/view/actors/vatCrowd';
import { reactor } from '../../fixtures/reactionPuppet';
import { puppet, ROLES } from '../../fixtures/stancePuppet';

afterEach(() => vi.restoreAllMocks());

describe('the pose of one figure', () => {
  test('never makes Euler angles that nobody reads', async () => {
    const { p, r } = await reactor('enforcer');
    const angles = vi.spyOn(THREE.Euler.prototype, 'setFromRotationMatrix');
    r.struck({ amount: 60, crit: true, dirX: 0, dirZ: -1 }, 0, 'halberd');
    p.play('chase', 10, { speed: 3 });
    expect(angles).not.toHaveBeenCalled();
  });

  test('takes one matrix a limb: the frames of the T-pose are made once', async () => {
    const p = await puppet('standin');
    p.play('chase', 5, { speed: 3 });
    const turns = vi.spyOn(THREE.Quaternion.prototype, 'setFromRotationMatrix');
    p.play('chase', 10, { speed: 3 });
    // Two bones for each of two arms and two legs.
    expect(turns.mock.calls.length / 10).toBeLessThanOrEqual(8);
  });

  test('does not ask where the clip has its joints while the stance covers it whole', async () => {
    const p = await puppet('standin');
    p.play('chase', 60, { speed: 3 });
    const joined = vi.spyOn(THREE.Quaternion.prototype, 'multiplyQuaternions');
    p.stance.update(1 / 60, 1);
    // The torso, the limbs and the feet of the stance itself. The 14 joints of the clip would come on top.
    expect(joined.mock.calls.length).toBeLessThanOrEqual(20);
  });

  test('pays for the cache of its joints only when a frame uses it', () => {
    const lean = new THREE.Group();
    const bone = new THREE.Bone();
    lean.add(bone);
    const parts = [{ node: bone }];
    const cache = createJointPoseCache();
    const inverted = vi.spyOn(THREE.Matrix4.prototype, 'invert');
    for (let i = 0; i < 5; i++) {
      bone.position.x = i;
      lean.updateMatrixWorld(true);
      cache.capture(lean, parts, null);
    }
    expect(inverted).not.toHaveBeenCalled();
    for (let i = 1; i < 4; i++) cache.apply(new THREE.Matrix4().makeTranslation(0, i, 0));
    expect(inverted).toHaveBeenCalledTimes(1);
    expect(bone.matrixWorld.elements.slice(12, 15)).toEqual([4, 3, 0]);
  });
});

test('a crowd leaves next to nothing to be collected', async () => {
  v8.setFlagsFromString('--expose-gc');
  const collect = vm.runInNewContext('gc') as () => void;
  const crowd = await Promise.all(
    Array.from({ length: 24 }, (_, i) =>
      puppet(ROLES[i % ROLES.length] as (typeof ROLES)[number], { seed: i / 24 }),
    ),
  );
  for (const [i, p] of crowd.entries()) p.play('chase', 1, { speed: i % 3 ? 3 : 0 });
  const frames = (n: number) => {
    for (let f = 0; f < n; f++)
      for (const { stance } of crowd) {
        stance.update(1 / 60, 1);
        stance.seal();
      }
  };
  frames(600);
  let least = Number.POSITIVE_INFINITY;
  for (let block = 0; block < 6; block++) {
    collect();
    const before = process.memoryUsage().heapUsed;
    frames(60);
    least = Math.min(least, (process.memoryUsage().heapUsed - before) / 60 / crowd.length);
  }
  // It was 2000 bytes with a few small helpers made anew for each figure.
  expect(least).toBeLessThan(900);
});
