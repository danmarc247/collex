/** The own models in the level: in the hero's hand and on the floor, and what the level compiles beforehand. */
import type * as THREE from 'three/webgpu';
import { observeWorld } from '../../../../../sim/observations';
import type { Sim } from '../../../../../sim/world/sim';
import { impossibleOf } from '../../../../contracts/impossibleArsenal';
import type { ViewContext } from '../../../types';
import { FloorFigures } from './floor';
import { WeaponHolder } from './holder';
import { figureMaker, releaseImpossible } from './models';
import { warmImpossible } from './warm';

export function uncannyHand(ctx: ViewContext, scene: THREE.Object3D) {
  const warm = warmImpossible(scene);
  const make = figureMaker((texture) => ctx.renderer.initTexture(texture));
  const holder = new WeaponHolder(make);
  const floor = new FloorFigures(make, scene, () => ctx.reducedMotion);
  return {
    floor,
    /** `anchor`: the model of the class in the hand, if any. */
    hold(anchor: THREE.Object3D | null, sim: Sim, time: number): void {
      const id = anchor && impossibleOf(observeWorld(sim).inventory?.equipped.weapon);
      holder.hold(anchor, id, ctx.reducedMotion ? null : time);
    },
    dispose(): void {
      holder.dispose();
      floor.dispose();
      warm.dispose();
      releaseImpossible();
    },
  };
}
