/** Puts the own model of a weapon where the model of its class is, once it is ready. */
import type * as THREE from 'three/webgpu';

import type { Feelers } from './evade';
import type { Movement } from './motion';

export interface Figure {
  readonly root: THREE.Object3D;
  /** The moving parts, and how each of them moves. */
  readonly parts: readonly THREE.Object3D[];
  readonly moves: readonly Movement[];
  /** Armour: the points of each part that must stay out of the body. */
  readonly feelers?: readonly Feelers[];
  /** Seconds of the game, or null to stand still. */
  pose(time: number | null): void;
  shadow(cast: boolean): void;
  dispose(): void;
}

export class WeaponHolder {
  private anchor: THREE.Object3D | null = null;
  private id: string | null = null;
  private figure: Figure | null = null;

  /** `make` gives null while the model is on its way; it is asked again with every picture. */
  constructor(private readonly make: (id: string) => Figure | null) {}

  /**
   * `anchor`: the model of the class in its slot. It stays there unseen, because grips and left hand are found
   * by it. True if what is seen has changed.
   */
  hold(anchor: THREE.Object3D | null, id: string | null, time: number | null): boolean {
    let changed = false;
    if (anchor !== this.anchor || id !== this.id) {
      changed = this.drop();
      this.anchor = anchor;
      this.id = id;
    }
    if (!anchor?.parent || !id) return changed;
    if (!this.figure) {
      this.figure = this.make(id);
      if (!this.figure) return changed;
      const { root } = this.figure;
      root.position.copy(anchor.position);
      root.quaternion.copy(anchor.quaternion);
      root.scale.copy(anchor.scale);
      anchor.parent.add(root);
      anchor.visible = false;
      changed = true;
    }
    this.figure.shadow(anchor.castShadow);
    this.figure.pose(time);
    return changed;
  }

  private drop(): boolean {
    if (!this.figure) return false;
    this.figure.root.removeFromParent();
    this.figure.dispose();
    this.figure = null;
    if (this.anchor) this.anchor.visible = true;
    return true;
  }

  dispose(): void {
    this.drop();
    this.anchor = this.id = null;
  }
}
