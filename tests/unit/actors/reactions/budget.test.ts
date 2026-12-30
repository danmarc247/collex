/**
 * Processor time and memory of reactions and hanging parts for a full crowd.
 * openspec: art-direction-overhaul, minor-figure-look "Hanging parts follow".
 */
import v8 from 'node:v8';
import vm from 'node:vm';
import * as THREE from 'three/webgpu';
import { beforeAll, describe, expect, test } from 'vitest';
import { Reactions } from '../../../../src/game/view/actors/reactions';
import { Floating } from '../../../../src/game/view/actors/reactions/floating';
import { Lag } from '../../../../src/game/view/actors/secondary/lag';
import { FROM, HARD, LIGHT } from '../../fixtures/reactionPuppet';
import { puppet } from '../../fixtures/stancePuppet';

const CROWD = 60;
const LIMIT_MS = 0.3;
const ROLES = ['standin', 'runner', 'enforcer', 'heretic'] as const;
const calm = () => false;

type Figure = { reactions: Reactions; lag: Lag; hips: THREE.Object3D; root: THREE.Object3D };
let crowd: Figure[] = [];
let frame = 0;

beforeAll(async () => {
  crowd = await Promise.all(
    Array.from({ length: CROWD }, async (_, i) => {
      const role = ROLES[i % ROLES.length] as (typeof ROLES)[number];
      const { rig } = await puppet(role);
      const reactions = new Reactions(rig, role, (i + 1) / 61, true, calm);
      reactions.follow('chase', true, 100);
      const bone = (name: string) =>
        rig.bones.find((b) => b.name.replaceAll('.', '') === name) as THREE.Object3D;
      const bones = ['hips', 'chest', 'lowerarml', 'lowerarmr'].map(bone);
      const lag = new Lag(bones.map((b) => b.matrixWorld));
      return { reactions, lag, hips: bones[0] as THREE.Object3D, root: new THREE.Object3D() };
    }),
  );
});

/** Every figure in full detail and near the camera. Each is struck once in `every` frames, never when 0. */
function run(frames: number, every: number): void {
  for (let n = 0; n < frames; n++, frame++) {
    for (let i = 0; i < crowd.length; i++) {
      const { reactions, lag, hips, root } = crowd[i] as Figure;
      if (every && (frame + i) % every === 0)
        reactions.struck(i % 2 ? { ...HARD, ...FROM.front } : { ...LIGHT, ...FROM.left }, 0, 'halberd');
      reactions.update(1 / 60);
      root.position.set(0, 0, 0);
      reactions.place(root);
      hips.matrixWorld.elements[12] = Math.sin(frame / 20 + i);
      lag.follow(frame / 60, 9, false);
    }
  }
}

// Scenario: Sixty enemies stay in budget
describe('sixty enemies in a fight', () => {
  test('take at most 0.3 ms of a frame', () => {
    run(600, 40);
    // Other programs only ever make a block slower, so the fastest of many is the cost of the code.
    let best = Number.POSITIVE_INFINITY;
    for (let block = 0; block < 20; block++) {
      const start = performance.now();
      run(60, 40);
      best = Math.min(best, (performance.now() - start) / 60);
    }
    expect(best).toBeLessThan(LIMIT_MS);
  });

  test('leave nothing behind to be collected', () => {
    v8.setFlagsFromString('--expose-gc');
    const collect = vm.runInNewContext('gc') as () => void;
    const floating = new Floating(calm);
    const hang = { pitch: 0, roll: 0, lift: 0 };
    run(600, 40);
    let least = Number.POSITIVE_INFINITY;
    for (let block = 0; block < 5; block++) {
      // Still swinging from the last blows, without new ones.
      run(40, 40);
      floating.struck({ ...HARD, ...FROM.front }, 0);
      collect();
      const before = process.memoryUsage().heapUsed;
      run(300, 0);
      for (let i = 0; i < 300; i++) floating.add(hang, 1 / 60, 0);
      least = Math.min(least, (process.memoryUsage().heapUsed - before) / 300 / CROWD);
    }
    // One object or vector would be 40 bytes and more for each figure.
    expect(least).toBeLessThan(16);
  });
});
