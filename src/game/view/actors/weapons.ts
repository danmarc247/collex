/**
 * Weapon props, built in code and attached to the `handslot.r` bone. Lengths are in metres; the
 * attach step divides out the bone's world scale so a 2 m halberd is 2 m on any figure.
 * The prop's long axis is +Y from the grip (KayKit hand slots hold weapons along +Y).
 *
 * Player classes follow Player.weaponClass; enemies get cheap cardboard-and-steel props by kind.
 * Emissive parts glow in the paint colours of GAME.md.
 */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items/types';
import type { EnemyKind } from '../../../sim/level/schema';
import { GeoBuilder } from './prop-geo';

const STEEL = 0x2b3036;
const DARK = 0x111316;
const RUST = 0x4a2e1c;
const CYAN = 0x18e0d0;
const AMBER = 0xffb347;
const MAGENTA = 0xff2e88;
const UV = 0x7a3cff;
const CRIMSON = 0xd1123f;
const CARD = 0x8a6a42;
const TAPE = 0x0b0b0b;

function halberd(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.024, 0.026, 2.05, 6, RUST, 0, { p: [0, 0.55, 0] });
  for (let i = 0; i < 9; i++) b.cyl(0.034, 0.034, 0.025, 6, STEEL, 0, { p: [0, -0.3 + i * 0.2, 0] });
  // Wiring wrapped along the pole, one live wire.
  b.cyl(0.008, 0.008, 1.5, 3, DARK, 0, { p: [0.03, 0.55, 0.01], r: [0, 0, 0.02] });
  b.cyl(0.006, 0.006, 1.3, 3, CYAN, 2.5, { p: [-0.028, 0.6, 0.012], r: [0, 0, -0.02] });
  // Brutal blade: a heavy cleaver plate with a glowing edge, and a back spike.
  b.extrude(
    [
      [0, 0],
      [0.36, -0.12],
      [0.42, 0.18],
      [0.34, 0.42],
      [0, 0.3],
    ],
    0.03,
    STEEL,
    0,
    { p: [0.02, 1.25, 0] },
  );
  b.box(0.03, 0.5, 0.036, CYAN, 4, { p: [0.4, 1.4, 0], r: [0, 0, 0.12] });
  b.box(0.22, 0.04, 0.04, STEEL, 0, { p: [-0.12, 1.4, 0], r: [0, 0, 0.35] });
  b.cyl(0.0, 0.03, 0.22, 4, STEEL, 0, { p: [0, 1.66, 0] });
  b.box(0.08, 0.1, 0.08, DARK, 0, { p: [0, 1.3, 0] });
  return b.build();
}

function baton(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.022, 0.026, 0.22, 6, DARK, 0, { p: [0, 0.02, 0] });
  b.cyl(0.018, 0.018, 0.5, 6, STEEL, 0, { p: [0, 0.35, 0] });
  for (let i = 0; i < 6; i++)
    b.torus(0.03, 0.008, 8, 0x3d8bff, 3.5, { p: [0, 0.32 + i * 0.05, 0], r: [Math.PI / 2, 0, 0] });
  b.sphere(0.035, 6, 0x9fd0ff, 5, { p: [0, 0.62, 0] });
  b.box(0.08, 0.02, 0.05, STEEL, 0, { p: [0, 0.13, 0] });
  return b.build();
}

function shotgun(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.04, 0.04, 0.75, 8, STEEL, 0, { p: [0.03, 0.42, 0] });
  b.cyl(0.035, 0.035, 0.7, 8, DARK, 0, { p: [-0.045, 0.4, 0] });
  b.cyl(0.07, 0.07, 0.24, 8, RUST, 0, { p: [0, 0.2, 0.08], r: [Math.PI / 2, 0, 0] });
  b.cyl(0.03, 0.03, 0.1, 6, AMBER, 3, { p: [0, 0.2, 0.22], r: [Math.PI / 2, 0, 0] });
  b.torus(0.05, 0.012, 10, AMBER, 3.5, { p: [0.03, 0.8, 0], r: [Math.PI / 2, 0, 0] });
  b.box(0.06, 0.24, 0.1, DARK, 0, { p: [0, -0.05, 0] });
  return b.build();
}

function rifle(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.box(0.06, 0.5, 0.08, DARK, 0, { p: [0, 0.15, 0] });
  b.cyl(0.05, 0.06, 0.9, 10, STEEL, 0, { p: [0, 0.85, 0] });
  b.cyl(0.075, 0.075, 0.12, 10, DARK, 0, { p: [0, 1.25, 0] });
  b.cyl(0.06, 0.06, 0.02, 10, 0xe8f6ff, 5, { p: [0, 1.32, 0] });
  b.cyl(0.025, 0.025, 0.3, 6, DARK, 0, { p: [0, 0.4, 0.09] });
  b.box(0.01, 0.6, 0.01, CYAN, 2.5, { p: [0.05, 0.8, 0] });
  return b.build();
}

function proptool(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.02, 0.02, 0.9, 6, STEEL, 0, { p: [0, 0.35, 0] });
  b.cyl(0.11, 0.07, 0.16, 8, DARK, 0, { p: [0, 0.86, 0] });
  b.cyl(0.1, 0.1, 0.01, 8, MAGENTA, 5, { p: [0, 0.95, 0] });
  return b.build();
}

export const PLAYER_WEAPONS: Record<WeaponClass, () => THREE.BufferGeometry> = {
  halberd,
  baton,
  shotgun,
  rifle,
  proptool,
};

function cardboardSword(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.box(0.12, 0.8, 0.02, CARD, 0, { p: [0, 0.5, 0] });
  b.box(0.13, 0.05, 0.025, TAPE, 0, { p: [0, 0.3, 0] });
  b.box(0.13, 0.05, 0.025, TAPE, 0, { p: [0, 0.65, 0] });
  b.box(0.04, 0.2, 0.04, STEEL, 0, { p: [0, 0.02, 0] });
  return b.build();
}
function shiv(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.box(0.03, 0.14, 0.03, DARK, 0, { p: [0, 0.02, 0] });
  b.box(0.02, 0.36, 0.06, MAGENTA, 2.6, { p: [0, 0.27, 0] });
  return b.build();
}
function maul(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.03, 0.03, 1.1, 6, DARK, 0, { p: [0, 0.4, 0] });
  b.box(0.36, 0.2, 0.2, STEEL, 0, { p: [0, 0.95, 0] });
  b.box(0.04, 0.06, 0.21, AMBER, 4, { p: [0.15, 0.95, 0] });
  b.box(0.04, 0.06, 0.21, AMBER, 4, { p: [-0.15, 0.95, 0] });
  return b.build();
}
function canister(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.07, 0.07, 0.22, 8, 0x6a5020, 0, { p: [0, 0.12, 0] });
  b.cyl(0.072, 0.072, 0.03, 8, UV, 3.5, { p: [0, 0.16, 0] });
  return b.build();
}
function stageHalberd(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.03, 0.03, 2.0, 6, DARK, 0, { p: [0, 0.6, 0] });
  b.box(0.5, 0.4, 0.03, CARD, 0, { p: [0.2, 1.45, 0] });
  b.box(0.04, 0.45, 0.04, CRIMSON, 4, { p: [0.45, 1.45, 0] });
  return b.build();
}

export const ENEMY_WEAPONS: Partial<Record<EnemyKind, () => THREE.BufferGeometry>> = {
  standin: cardboardSword,
  runner: shiv,
  enforcer: maul,
  heretic: canister,
  understudy: stageHalberd,
};

/** Cache of built weapon geometries by key; disposed with the view. */
export class WeaponLibrary {
  private geos = new Map<string, THREE.BufferGeometry>();
  constructor(private material: THREE.Material) {}

  geometry(key: string): THREE.BufferGeometry | null {
    let g = this.geos.get(key);
    if (g) return g;
    const make =
      (PLAYER_WEAPONS as Record<string, (() => THREE.BufferGeometry) | undefined>)[key] ??
      (ENEMY_WEAPONS as Record<string, (() => THREE.BufferGeometry) | undefined>)[key.replace(/^enemy:/, '')];
    if (!make) return null;
    g = make();
    this.geos.set(key, g);
    return g;
  }

  /** A mesh for `key` parented to `slot`, sized in metres. */
  attach(key: string, slot: THREE.Object3D, mul = 1): THREE.Mesh | null {
    const g = this.geometry(key);
    if (!g) return null;
    const mesh = new THREE.Mesh(g, this.material);
    mesh.name = `weapon_${key}`;
    slot.updateWorldMatrix(true, false);
    const s = new THREE.Vector3();
    slot.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    // Metres in world space at the actor's current size (attach after the root is scaled).
    mesh.scale.setScalar(mul / Math.max(1e-4, s.x));
    slot.add(mesh);
    return mesh;
  }

  dispose(): void {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
  }
}
