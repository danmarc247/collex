/** A boss moves by what the simulation reports about it: walk, attack, phase change, fall. */
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { BOSS_MODELS } from '../../../src/game/view/actors/bossModels';
import {
  BOSS_CLIPS,
  BOSS_MOTION,
  BossMotion,
  type BossSigns,
  bossPose,
} from '../../../src/game/view/actors/bossMotion';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';
import { BOSS_PHASE_SHIFT_INVULN_TICKS } from '../../../src/sim/systems/bossChoreography';
import { BOSS_ATTACKS, ENEMY, ENEMY_STATS } from '../../../src/sim/tuning';

const signs = (over: Partial<BossSigns> = {}): BossSigns => ({
  state: 'chase',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: -1,
  ...over,
});
const LEG = 1.9;
const at = (over: Partial<BossSigns>) => bossPose(signs(over), LEG);

test('it stands, and walks with steps as long as the ground it covers', () => {
  expect(at({}).clip).toBe('Idle');
  const { speed } = ENEMY_STATS.understudy;
  const walk = at({ speed });
  expect(walk.clip).toBe('Walk');
  // While a foot stands, it moves back from `step` leg lengths ahead of the hip to as far behind it.
  const { step, duty, seconds } = BOSS_MOTION.walk;
  expect(((2 * LEG * step) / (duty * seconds)) * walk.tempo).toBeCloseTo(speed, 1);
  expect(at({ speed: speed * 3 }).clip).toBe('Run');
});

test.each(BOSS_ATTACKS.map((a, i) => [a.name, i, a] as const))('own attack %s', (_name, attack, a) => {
  const share = (state: BossSigns['state'], steps: number) => at({ state, steps, attack }).share as number;
  expect(at({ state: 'windup', attack }).clip).toBe('Attack');
  expect(share('windup', 0)).toBe(0);
  // Most of the way back early, then held: the raised arm is the warning.
  expect(share('windup', a.windup / 2)).toBeGreaterThan(BOSS_MOTION.strikeFrom * 0.7);
  expect(share('windup', a.windup)).toBeCloseTo(BOSS_MOTION.strikeFrom);
  // The arm is through within a few steps of the hit, however long the attack stays active.
  expect(share('strike', 0)).toBeCloseTo(BOSS_MOTION.strikeFrom);
  expect(share('strike', Math.min(a.active, BOSS_MOTION.strikeSteps))).toBeGreaterThanOrEqual(
    a.active < BOSS_MOTION.strikeSteps ? BOSS_MOTION.strikeFrom : BOSS_MOTION.strikeTo - 1e-6,
  );
  expect(share('recover', 0)).toBeCloseTo(BOSS_MOTION.strikeTo);
  expect(share('recover', a.recover)).toBe(1);
});

test('a warning of another length moves the arm at another pace, and it still ends with the hit', () => {
  expect(at({ state: 'windup', steps: 90, windup: 90 }).share).toBeCloseTo(BOSS_MOTION.strikeFrom);
  expect(at({ state: 'windup', steps: 40, windup: 90 }).share).toBeLessThan(BOSS_MOTION.strikeFrom);
});

test('a Sector attack raises the arm with its warning and strikes when it hits', () => {
  expect(at({ cast: { progress: 0.5, struck: -1 }, speed: 2 }).clip).toBe('Attack');
  expect(at({ cast: { progress: 0.5, struck: -1 } }).share).toBeLessThan(BOSS_MOTION.strikeFrom);
  expect(at({ cast: { progress: 1, struck: 0 } }).share).toBeCloseTo(BOSS_MOTION.strikeFrom);
  expect(at({ cast: { progress: 1, struck: BOSS_MOTION.strikeSteps } }).share).toBeCloseTo(
    BOSS_MOTION.strikeTo,
  );
});

test('a phase change throws it back, before anything else it does', () => {
  const hit = at({ shifted: 6, state: 'windup', cast: { progress: 0.5, struck: -1 } });
  expect(hit.clip).toBe('Hit_A');
  expect(at({ shifted: BOSS_PHASE_SHIFT_INVULN_TICKS, state: 'windup' }).clip).toBe('Attack');
  expect(at({ state: 'stagger', steps: ENEMY.staggerSteps / 2 }).clip).toBe('Hit_A');
});

test('it falls when it dies, and stays down', () => {
  expect(at({ dead: 0, shifted: 3 })).toMatchObject({ clip: 'Death_A', share: 0 });
  expect(at({ dead: 40 }).share).toBeGreaterThan(0.2);
  expect(at({ dead: 500 }).share).toBe(1);
});

/** One bone that each clip turns to its own angle. */
function figure() {
  const model = new THREE.Group();
  const arm = new THREE.Bone();
  arm.name = 'Arm_R';
  model.add(arm);
  const clips = BOSS_CLIPS.map((name, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((i + 1) * 0.2, 0, 0));
    const track = new THREE.QuaternionKeyframeTrack(
      'Arm_R.quaternion',
      [0, 1],
      [...q.toArray(), ...q.toArray()],
    );
    return new THREE.AnimationClip(name, 1, [track]);
  });
  return { model, arm, clips };
}

describe('the player of the clips', () => {
  test('fades from one clip into the next and ends in the pose of the new one', () => {
    const { model, arm, clips } = figure();
    const motion = new BossMotion(model, clips, LEG);
    const angle = () => new THREE.Euler().setFromQuaternion(arm.quaternion).x;
    motion.follow(signs());
    motion.update(0);
    expect(angle()).toBeCloseTo(0.2);
    motion.follow(signs({ state: 'windup' }));
    motion.update(1 / 60);
    const between = angle();
    expect(between).toBeGreaterThan(0.2);
    expect(between).toBeLessThan(0.8);
    for (let i = 0; i < 30; i++) motion.update(1 / 60);
    expect(angle()).toBeCloseTo((BOSS_CLIPS.indexOf('Attack') + 1) * 0.2);
  });

  test('a frozen boss holds its pose, also in the middle of a fade', () => {
    const { model, arm, clips } = figure();
    const motion = new BossMotion(model, clips, LEG);
    motion.follow(signs());
    motion.update(0);
    motion.follow(signs({ state: 'windup' }));
    motion.update(1 / 60);
    const held = arm.quaternion.clone();
    motion.follow(signs({ state: 'frozen' }));
    for (let i = 0; i < 30; i++) motion.update(1 / 60);
    expect(arm.quaternion.angleTo(held)).toBeCloseTo(0);
  });

  test('a pose takes legs and arms from different clips, and the fight goes on from where it was', () => {
    const { model, arm, clips } = figure();
    const leg = new THREE.Bone();
    leg.name = 'UpLeg_L';
    model.add(leg);
    for (const clip of clips) {
      const own = clip.tracks[0]?.clone() as THREE.KeyframeTrack;
      own.name = 'UpLeg_L.quaternion';
      clip.tracks.push(own);
    }
    const motion = new BossMotion(model, clips, LEG);
    const angle = (bone: THREE.Bone) => new THREE.Euler().setFromQuaternion(bone.quaternion).x;
    const of = (clip: (typeof BOSS_CLIPS)[number]) => (BOSS_CLIPS.indexOf(clip) + 1) * 0.2;
    motion.follow(signs());
    motion.update(0);
    const parts = [
      { clip: 'Attack', half: 'upper', share: 0.6, weight: 1 },
      { clip: 'Run', half: 'legs', share: 0.5, weight: 1 },
    ] as const;
    motion.pose({ parts, weight: 1 });
    motion.update(1 / 60);
    expect(angle(arm)).toBeCloseTo(of('Attack'));
    expect(angle(leg)).toBeCloseTo(of('Run'));
    motion.pose({ parts, weight: 0.5 });
    motion.update(1 / 60);
    expect(angle(arm)).toBeCloseTo((of('Attack') + of('Idle')) / 2, 1);
    motion.pose(null);
    motion.update(0);
    expect(angle(arm)).toBeCloseTo(of('Idle'));
    expect(angle(leg)).toBeCloseTo(of('Idle'));
  });

  test('a model without clips stays still and does not fail', () => {
    const { model } = figure();
    const motion = new BossMotion(model, [], LEG);
    motion.follow(signs({ speed: 2 }));
    expect(() => motion.update(1 / 60)).not.toThrow();
  });
});

test('every boss file holds the six clips', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const files = new Set(TILESET_IDS.map((id) => BOSS_MODELS[id].glbPath));
  await Promise.all(
    [...files].map(async (file) => {
      const root = (await io.read(path.resolve(import.meta.dirname, '../../..', file))).getRoot();
      expect(root.listAnimations().map((a) => a.getName())).toEqual(expect.arrayContaining([...BOSS_CLIPS]));
    }),
  );
  expect(files.size).toBe(6);
});

test.each([45, 60, 96])(
  'a protection of %i steps: the boss stands upright again when it ends',
  (protection) => {
    const share = (shifted: number) => at({ shifted, protection }).share ?? 0;
    expect(at({ shifted: protection - 1, protection }).clip).toBe('Hit_A');
    expect(share(protection - 1)).toBeGreaterThan(0.97);
    expect(share(Math.round(protection / 2))).toBeLessThan(0.75);
    expect(at({ shifted: protection, protection }).clip).not.toBe('Hit_A');
  },
);
