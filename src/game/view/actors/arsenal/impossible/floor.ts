/** Weapons with an own model that lie on the floor: they show it in place of the box, a few at a time. */
import * as THREE from 'three/webgpu';
import type { Item } from '../../../../../sim/items';
import { impossibleOf } from '../../../../contracts/impossibleArsenal';
import type { Figure } from './holder';

/** More than this many lie there as boxes: each kind of model costs memory. */
export const MOST_ON_FLOOR = 4;
/** Metres the middle of the weapon is above the place of the box, and how far one end points up. */
const LIFT = 0.3;
const NOSE_UP = 0.3;

interface Lying {
  readonly model: string;
  readonly figure: Figure;
  /** From the grip to the middle of the weapon, and its turn from upright to lying. */
  readonly middle: THREE.Vector3;
  readonly lay: THREE.Quaternion;
  seen: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);
const nose = new THREE.Vector3(Math.cos(NOSE_UP), Math.sin(NOSE_UP), 0);

export class FloorFigures {
  private readonly lying = new Map<number, Lying>();
  private readonly offset = new THREE.Vector3();
  private taken = false;
  /** Metres above the floor where the light of the drop begins, so that it does not hide the weapon. */
  readonly lightFrom = 0.8;

  constructor(
    private readonly make: (model: string) => Figure | null,
    private readonly parent: THREE.Object3D,
    private readonly still: () => boolean,
  ) {}

  /** Where the box of a drop would be drawn now. True if the weapon lies there itself. */
  place(entity: number, item: Item | null, at: THREE.Vector3, turn: THREE.Quaternion, time: number): boolean {
    const model = impossibleOf(item);
    let here = this.lying.get(entity);
    if (here && here.model !== model) {
      this.remove(entity, here);
      here = undefined;
    }
    if (!model) return false;
    here ??= this.take(entity, model);
    if (!here) return false;
    here.seen = true;
    const { root } = here.figure;
    root.quaternion.copy(turn).multiply(here.lay);
    root.position.copy(this.offset.copy(here.middle).applyQuaternion(root.quaternion).negate()).add(at);
    root.position.y += LIFT;
    here.figure.pose(this.still() ? null : time);
    return true;
  }

  /** After the last drop of a picture: what was picked up goes. */
  sweep(): void {
    for (const [entity, here] of this.lying) {
      if (here.seen) here.seen = false;
      else this.remove(entity, here);
    }
    this.taken = false;
  }

  dispose(): void {
    for (const [entity, here] of this.lying) this.remove(entity, here);
  }

  /** One new weapon per picture, so that a rich drop costs no long frame. */
  private take(entity: number, model: string): Lying | undefined {
    if (this.taken || this.lying.size >= MOST_ON_FLOOR) return undefined;
    this.taken = true;
    const figure = this.make(model);
    if (!figure) return undefined;
    figure.shadow(false);
    figure.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(figure.root);
    const size = box.getSize(new THREE.Vector3());
    const along = size.y > size.x ? UP : new THREE.Vector3(1, 0, 0);
    const here: Lying = {
      model,
      figure,
      middle: box.getCenter(new THREE.Vector3()),
      lay: new THREE.Quaternion().setFromUnitVectors(along, nose),
      seen: true,
    };
    this.lying.set(entity, here);
    this.parent.add(figure.root);
    return here;
  }

  private remove(entity: number, here: Lying): void {
    here.figure.root.removeFromParent();
    here.figure.dispose();
    this.lying.delete(entity);
  }
}
