/** openspec: hero-motion, figure-motion "The hound moves with its back". */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { IMPACT_DEFAULT } from '../../../src/game/view/actors/tuning';

const read = async (name: string) =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(await readFile(`public/assets/characters/${name}.glb`)).buffer, '');

/** Plays a clip and calls back at each share of it. */
async function play(
  name: string,
  count: number,
  each: (t: number, at: (bone: string) => THREE.Vector3) => void,
) {
  const [{ scene }, { animations }] = await Promise.all([read('rig_medium'), read('anim_hound')]);
  const clip = animations.find((c) => c.name === name) as THREE.AnimationClip;
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  for (let i = 0; i < count; i++) {
    mixer.setTime((clip.duration * i) / count);
    scene.updateMatrixWorld(true);
    each(i / count, (bone) =>
      (scene.getObjectByName(bone) as THREE.Object3D).getWorldPosition(new THREE.Vector3()),
    );
  }
}
/** Degrees by which the line from chest to head bends against the one from hips to chest. */
const bend = (at: (bone: string) => THREE.Vector3) => {
  const lower = at('spine').sub(at('hips'));
  const upper = at('head').sub(at('chest'));
  const pitch = (v: THREE.Vector3) => Math.atan2(v.y, v.z) * (180 / Math.PI);
  return pitch(lower) - pitch(upper);
};
const range = (v: number[]) => Math.max(...v) - Math.min(...v);

describe('The hound moves with its back', () => {
  // Scenario: Spine in the gallop
  it('bends its back in the gallop and keeps its head level', async () => {
    const back: number[] = [];
    const head: number[] = [];
    await play('Hound_Run', 40, (_, at) => {
      back.push(bend(at));
      head.push(at('head').y);
    });
    expect(range(back)).toBeGreaterThan(30);
    expect(range(head)).toBeLessThan(0.3);
  });

  // Scenario: Gather and land
  it('gathers low before the pounce and lands on its forelegs', async () => {
    const hips: number[] = [];
    const chest: number[] = [];
    const z: number[] = [];
    await play('Hound_Pounce', 100, (_, at) => {
      hips.push(at('hips').y);
      chest.push(at('chest').y);
      z.push(at('hips').z);
    });
    const gathered = Math.round(IMPACT_DEFAULT * 94);
    const flies = hips.indexOf(Math.max(...hips));
    const lowest = chest.indexOf(Math.min(...chest.slice(flies)));
    expect(hips[gathered]).toBeLessThan((hips[0] as number) * 0.75);
    expect(z[gathered]).toBeLessThan((z[0] as number) - 0.08);
    expect(flies).toBeGreaterThan(gathered);
    // The chest goes down over the forelegs while the rear is still up.
    expect(lowest).toBeGreaterThan(flies);
    expect(chest[lowest]).toBeLessThan((chest[0] as number) - 0.05);
    expect((hips[lowest] as number) - (chest[lowest] as number)).toBeGreaterThan(
      (hips[0] as number) - (chest[0] as number) + 0.05,
    );
  });
});
