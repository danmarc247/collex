/** The hero's hand in the level: which model lies in it, its movement, and what the level compiles beforehand. */
import type * as THREE from 'three/webgpu';
import { observeWorld } from '../../../../../sim/observations';
import type { Sim } from '../../../../../sim/world/sim';
import { impossibleOf } from '../../../../contracts/impossibleArsenal';
import type { ViewContext } from '../../../types';
import { WeaponHolder } from './holder';
import { figureMaker, releaseImpossible } from './models';
import { warmImpossible } from './warm';

export function uncannyHand(ctx: ViewContext, scene: THREE.Object3D) {
  const warm = warmImpossible(scene);
  const holder = new WeaponHolder(figureMaker((texture) => ctx.renderer.initTexture(texture)));
  return {
    /** `anchor`: the model of the class in the hand, if any. */
    hold(anchor: THREE.Object3D | null, sim: Sim, time: number): void {
      const id = anchor && impossibleOf(observeWorld(sim).inventory?.equipped.weapon);
      holder.hold(anchor, id, ctx.reducedMotion ? null : time);
    },
    dispose(): void {
      holder.dispose();
      warm.dispose();
      releaseImpossible();
    },
  };
}
