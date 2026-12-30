/** The own models in the level: in the hero's hand and on the floor, and what the level compiles beforehand. */
import type * as THREE from 'three/webgpu';
import type { ItemSlot } from '../../../../../sim/items';
import { observeWorld } from '../../../../../sim/observations';
import type { Sim } from '../../../../../sim/world/sim';
import { wornOwn } from '../../../../contracts/impossibleArmour';
import { impossibleOf } from '../../../../contracts/impossibleArsenal';
import type { ViewContext } from '../../../types';
import type { HeroVisual } from '../../heroMesh';
import { FloorFigures } from './floor';
import { WeaponHolder } from './holder';
import { figureMaker, releaseImpossible } from './models';
import { warmImpossible } from './warm';
import { runningWearer } from './wearers';
import { type Wearer, WornCast } from './worn';

export function uncannyHand(ctx: ViewContext, scene: THREE.Object3D) {
  const warm = warmImpossible(scene);
  const make = figureMaker((texture) => ctx.renderer.initTexture(texture));
  const holder = new WeaponHolder(make);
  const floor = new FloorFigures(make, scene, () => ctx.reducedMotion);
  const cast = new WornCast(make);
  const slots = new Map<ItemSlot, string>();
  let wearer: Wearer | null = null;
  return {
    floor,
    /** Slots that show an armour model of their own. */
    worn: cast.own as ReadonlySet<ItemSlot>,
    /** After the joints have moved: `hero` in their armour of the two highest tiers. */
    wear(hero: HeroVisual | null, sim: Sim, time: number, dt: number): void {
      wornOwn(observeWorld(sim).inventory?.equipped, slots);
      if (!hero || slots.size === 0) wearer = null;
      else {
        if (wearer?.root !== hero.skeleton.root) wearer = runningWearer(hero.skeleton);
        hero.skeleton.root.updateWorldMatrix(true, true);
      }
      const calm = ctx.reducedMotion;
      cast.wear(wearer, slots, calm ? null : dt, calm ? null : time);
      if (hero) cast.shadow(hero.mesh.castShadow);
    },
    /** `anchor`: the model of the class in the hand, if any. */
    hold(anchor: THREE.Object3D | null, sim: Sim, time: number): void {
      const id = anchor && impossibleOf(observeWorld(sim).inventory?.equipped.weapon);
      holder.hold(anchor, id, ctx.reducedMotion ? null : time);
    },
    dispose(): void {
      holder.dispose();
      cast.dispose();
      floor.dispose();
      warm.dispose();
      releaseImpossible();
    },
  };
}
