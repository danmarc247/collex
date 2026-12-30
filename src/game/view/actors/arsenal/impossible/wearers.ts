/** Two who can wear the armour: K-04 in the level, and the standing figure of the character screen. */
import * as THREE from 'three/webgpu';
import type { HeroBoneName, HeroSkeleton } from '../../hero-rig';
import poses from '../../heroPose.json';
import type { Wearer } from './worn';

const world = new THREE.Matrix4();

export function runningWearer(hero: HeroSkeleton): Wearer {
  return {
    root: hero.root,
    joint(name, out) {
      const i = hero.i(name as HeroBoneName);
      out.multiplyMatrices(
        (hero.bones[i] as THREE.Bone).matrixWorld,
        hero.skeleton.boneInverses[i] as THREE.Matrix4,
      );
      return out.premultiply(world.copy(hero.root.matrixWorld).invert());
    },
  };
}

export const standingWearer = (root: THREE.Object3D): Wearer => ({
  root,
  joint: (name, out) => out.fromArray(poses[name as HeroBoneName].pose),
});
