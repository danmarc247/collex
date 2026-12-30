/**
 * Weapon props, built in Blender and attached to the right hand slot. Lengths are in metres; the
 * attach step divides out the slot's world scale so a 1.6 m pole-cannon is 1.6 m on any figure.
 * The prop's long axis is +Y from the grip (KayKit hand slots hold weapons along +Y).
 *
 * The player's set is industrial, after ref-49 (no blades, no medieval shapes):
 * - halberd class: Sonic Hammer, an ochre and gunmetal acoustic emitter on a truss pole
 * - baton class: Arc-Baton, insulated grip, copper coils, a high-voltage tip
 * - shotgun class: Twin-Chamber Pneumatic Shotgun, two barrels over two pressure chambers
 * - rifle class: Telephoto Rail-Rifle, twin rails under a long optical lens
 * - proptool class: Rigged Floodlight, a stage lamp with barn doors on a stand pole
 * Two-handed props list their fore-grip in WEAPON_GRIP (the hero's left hand goes there).
 *
 * All of them are baked in Blender and share one sheet of maps (arsenal/). On what enemies carry the game
 * colours the lit seams (arsenal/seam.ts).
 */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items';
import type { EnemyKind } from '../../../sim/level';
import { castWith, shadowFaces } from '../detail/subpixel';
import { withContour } from '../ink/edges';
import { twoFinishes } from '../ink/finishes';
import { contoursOn } from '../ink/look';
import { castArsenal } from './arsenal/arsenal';

/**
 * Fore-grip of two-handed props: where the hero's left hand goes, as a distance (m) along an axis
 * of the right hand slot. Melee poles run along +Y; guns point along +X (the slot's forward in the
 * aiming clips). One-handed props are absent.
 */
export const WEAPON_GRIP: Record<string, { axis: readonly [number, number, number]; dist: number }> = {
  halberd: { axis: [0, 1, 0], dist: 0.36 },
  shotgun: { axis: [1, 0, 0], dist: 0.25 },
  rifle: { axis: [1, 0, 0], dist: 0.26 },
};

export const PLAYER_WEAPONS: Record<WeaponClass, () => THREE.BufferGeometry> = {
  halberd: () => castArsenal('halberd'),
  baton: () => castArsenal('baton'),
  shotgun: () => castArsenal('shotgun'),
  rifle: () => castArsenal('rifle'),
  proptool: () => castArsenal('proptool'),
};

export const ENEMY_WEAPONS: Partial<Record<EnemyKind, () => THREE.BufferGeometry>> = {
  standin: () => castArsenal('rebar'),
  runner: () => castArsenal('shiv'),
  enforcer: () => castArsenal('maul'),
  heretic: () => castArsenal('canister'),
  understudy: () => castArsenal('mast'),
};

const mountPosition = new THREE.Vector3();
const mountRotation = new THREE.Quaternion();
const mountScale = new THREE.Vector3();

function mountInSlot<T extends THREE.Object3D>(obj: T, key: string, slot: THREE.Object3D, mul: number): T {
  obj.name = `weapon_${key}`;
  slot.updateWorldMatrix(true, false);
  slot.matrixWorld.decompose(mountPosition, mountRotation, mountScale);
  // Metres in world space at the actor's current size (attach after the root is scaled).
  obj.scale.setScalar(mul / Math.max(1e-4, mountScale.x));
  slot.add(obj);
  return obj;
}

/** Cache of built weapon geometries by key; disposed with the view. */
export class WeaponLibrary {
  private geos = new Map<string, THREE.BufferGeometry>();
  /** What casts the shadow of a weapon that is drawn by itself. */
  private shadows = new WeakMap<THREE.BufferGeometry, THREE.BufferAttribute>();
  constructor(
    /** For what enemies carry. */
    private enemy: THREE.Material,
    private own: THREE.Material = enemy,
  ) {}

  geometry(key: string): THREE.BufferGeometry | null {
    let g = this.geos.get(key);
    if (g) return g;
    const make =
      (PLAYER_WEAPONS as Record<string, (() => THREE.BufferGeometry) | undefined>)[key] ??
      (ENEMY_WEAPONS as Record<string, (() => THREE.BufferGeometry) | undefined>)[key.replace(/^enemy:/, '')];
    if (!make) return null;
    g = make();
    const shadow = key.startsWith('enemy:') ? null : shadowFaces(g);
    if (shadow) this.shadows.set(g, shadow);
    const lamp = g.getAttribute('glow');
    const skip = (i: number) => lamp.getX(i) > 0;
    twoFinishes(g, { name: 'pbr', skip });
    if (contoursOn()) withContour(g, { skip, crowd: key.startsWith('enemy:') });
    this.geos.set(key, g);
    return g;
  }

  /** A mesh for `key` parented to `slot`, sized in metres. */
  attach(key: string, slot: THREE.Object3D, mul = 1): THREE.Mesh | null {
    const g = this.geometry(key);
    if (!g) return null;
    const mesh = new THREE.Mesh(g, key.startsWith('enemy:') ? this.enemy : this.own);
    const shadow = this.shadows.get(g);
    if (shadow) castWith(mesh, shadow);
    return mountInSlot(mesh, key, slot, mul);
  }

  /** Like `attach`, but an empty node: the weapon itself is drawn instanced (FigureBatches). */
  attachNode(key: string, slot: THREE.Object3D, mul = 1): THREE.Object3D | null {
    if (!this.geometry(key)) return null;
    return mountInSlot(new THREE.Object3D(), key, slot, mul);
  }

  dispose(): void {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
  }
}
