/** The flat pass over the bones of a figure must give what three gives, also after the weapon is another one. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { FlatPose } from '../../../src/game/view/actors/flatPose';
import { puppet } from '../fixtures/stancePuppet';

const worlds = (root: THREE.Object3D) => {
  const all: number[] = [];
  root.traverse((o) => {
    if (!(o as THREE.SkinnedMesh).isSkinnedMesh) all.push(...o.matrixWorld.elements);
  });
  return all;
};

test('every node of a figure lies where three would put it', async () => {
  const { rig, step } = await puppet('enforcer');
  const flat = new FlatPose();
  const parts = {};
  const { root, lean } = rig;
  root.position.set(3, 0.2, -7);
  root.rotation.y = 1.1;
  lean.rotation.set(0.2, 0, -0.1);
  const hand = rig.handR as THREE.Object3D;
  const compare = (weapon: THREE.Object3D | null) => {
    root.updateMatrixWorld(true);
    const wanted = worlds(root);
    lean.traverse((o) => {
      if (o !== lean) o.matrixWorld.identity();
    });
    flat.update(lean, parts, weapon);
    const got = worlds(root);
    expect(got).toHaveLength(wanted.length);
    let worst = 0;
    for (let i = 0; i < got.length; i++)
      worst = Math.max(worst, Math.abs((got[i] as number) - (wanted[i] as number)));
    expect(worst).toBeLessThan(1e-9);
  };
  step();
  compare(null);
  const weapon = new THREE.Object3D();
  weapon.scale.set(1.3, 0.8, 2);
  weapon.position.set(0.1, 0.4, 0);
  weapon.add(new THREE.Object3D());
  hand.add(weapon);
  compare(weapon);
  weapon.removeFromParent();
  step();
  compare(null);
});
