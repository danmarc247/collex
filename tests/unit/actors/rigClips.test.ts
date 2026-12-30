import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { crowdControls, rigClips, tracksOf } from '../../../src/game/view/actors/rigClips';

function bone(name: string, scale = 1) {
  const b = new THREE.Bone();
  b.name = name;
  b.scale.setScalar(scale);
  return b;
}

const scale = (name: string, end = 1) =>
  new THREE.VectorKeyframeTrack(`${name}.scale`, [0, 1], [1, 1, 1, end, end, end]);

test('only removes constant unit scales on bones that already have that scale', () => {
  const tracks = [scale('hips'), scale('arm'), scale('unknown'), scale('leg', 0)];
  const clip = new THREE.AnimationClip('Idle', 2, tracks);
  const additive = new THREE.AnimationClip('Add', 2, tracks, THREE.AdditiveAnimationBlendMode);
  const clips = rigClips([clip, additive], [bone('hips'), bone('arm', 2), bone('leg')]);
  expect(clips.get('Idle')?.tracks).toEqual(tracks.slice(1));
  expect(clips.get('Idle')?.duration).toBe(2);
  expect(clips.get('Add')).toBe(additive);
  expect(clip.tracks).toHaveLength(4);
});

test('blending an animated scale back into idle restores the same pose', () => {
  const idle = new THREE.AnimationClip('Idle', 1, [scale('hips')]);
  const spawn = new THREE.AnimationClip('Spawn', 1, [scale('hips', 0)]);
  const sample = (compact: boolean) => {
    const hips = bone('hips');
    const mixer = new THREE.AnimationMixer(hips);
    const rest = compact ? rigClips([idle], [hips]).get('Idle') : idle;
    if (!rest) throw new Error('missing idle');
    const a = mixer.clipAction(spawn).play();
    const b = mixer.clipAction(rest).play();
    const poses: number[] = [];
    for (const weight of [1, 0.75, 0.25, 0]) {
      a.setEffectiveWeight(weight);
      b.setEffectiveWeight(1 - weight);
      mixer.update(0.2);
      poses.push(hips.scale.x);
    }
    return poses;
  };
  expect(sample(true)).toEqual(sample(false));
});

test('only discards control branches with no attachments or deform descendants', () => {
  const controls = ['handIKl', 'kneeIKr', 'IK-footl', 'heelIKr', 'handl', 'elbowIKr'].map((name) =>
    bone(name),
  );
  controls[2]?.add(controls[4] as THREE.Bone);
  controls[3]?.add(new THREE.Group());
  controls[0]?.add(controls[5] as THREE.Bone);
  const tracks = controls.map((b) => scale(b.name, 2));
  const idle = new THREE.AnimationClip('Idle', 1, tracks);
  const clips = rigClips([idle], controls, tracksOf(crowdControls(controls)));
  // Both ends go: a control with a control below it, and the knee that stands alone.
  expect(clips.get('Idle')?.tracks).toEqual(tracks.slice(2, 5));
  expect(idle.tracks).toHaveLength(6);
});

test('dodge travel belongs to the simulation, with vertical bounce and shared source intact', () => {
  const values = [0, 1, 0, 0.2, 0.6, 0.5, 0.4, 1, 1];
  const track = new THREE.VectorKeyframeTrack('hips.position', [0, 0.5, 1], values);
  const clip = new THREE.AnimationClip('Dodge_Left', 1, [track]);
  const baked = rigClips([clip], [bone('hips')], undefined, true).get(clip.name);
  expect(baked?.tracks[0]?.values).toEqual(new Float32Array([0, 1, 0, 0, 0.6, 0, 0, 1, 0]));
  expect(track.values).toEqual(new Float32Array(values));
  expect(rigClips([clip], [bone('hips')]).get(clip.name)).toBe(clip);
});
