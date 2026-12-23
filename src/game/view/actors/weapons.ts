/**
 * Weapon props, built in code and attached to the right hand slot. Lengths are in metres; the
 * attach step divides out the slot's world scale so a 1.6 m pole-cannon is 1.6 m on any figure.
 * The prop's long axis is +Y from the grip (KayKit hand slots hold weapons along +Y).
 *
 * The player's set is industrial, after ref-49 (no blades, no medieval shapes):
 * - halberd class: Sonic Pole-Cannon, an ochre and gunmetal acoustic emitter on a truss pole
 * - baton class: Arc-Baton, insulated grip, copper coils, a high-voltage tip
 * - shotgun class: Twin-Chamber Pneumatic Cannon, two barrels over two pressure chambers
 * - rifle class: Telephoto Rail-Rifle, twin rails under a long optical lens
 * - proptool class: Rigged Floodlight, a stage lamp with barn doors on a stand pole
 * Two-handed props list their fore-grip in WEAPON_GRIP (the hero's left hand goes there).
 *
 * Shapes keep their own smooth normals (cylinders, lathes, rounded boxes); colours and glow are
 * vertex attributes of the shared prop material (prop-geo.ts). Enemies get cheap props by kind.
 */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items';
import type { EnemyKind } from '../../../sim/level';
import { roundBox } from './hero-geo';
import { GeoBuilder } from './prop-geo';

const STEEL = 0x2b3036;
const GUNMETAL = 0x3a3f47;
const DARK = 0x111316;
const RUST = 0x4a2e1c;
const OCHRE = 0xd0861c;
const SILVER = 0xa8b0ba;
const COPPER = 0xb0643a;
const RUBBER = 0x0b0b0d;
const CYAN = 0x18e0d0;
const ARC = 0x8fd8ff;
const AMBER = 0xffb347;
const MAGENTA = 0xff2e88;
const UV = 0x7a3cff;
const CRIMSON = 0xd1123f;
const TAPE = 0x0b0b0b;
const GLASS = 0x0d1a22;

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

/** Smooth prop builder: indexed shapes with their own normals, prop-material attributes. */
class Prop {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];
  private idx: number[] = [];
  private c = new THREE.Color();

  add(
    g: THREE.BufferGeometry,
    hex: number,
    glow = 0,
    at?: { p?: [number, number, number]; r?: [number, number, number] },
  ): this {
    if (at?.r) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...at.r)));
    if (at?.p) g.translate(...at.p);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position as THREE.BufferAttribute;
    const N = g.attributes.normal as THREE.BufferAttribute;
    const base = this.pos.length / 3;
    this.c.setHex(hex);
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.glow.push(glow);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    g.dispose();
    return this;
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    seg: number,
    hex: number,
    glow = 0,
    at?: Parameters<Prop['add']>[3],
  ): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), hex, glow, at);
  }

  box(
    w: number,
    h: number,
    d: number,
    hex: number,
    glow = 0,
    at?: Parameters<Prop['add']>[3],
    round = 0.35,
  ): this {
    return this.add(
      roundBox(new THREE.Vector3(), new THREE.Vector3(w / 2, h / 2, d / 2), round, 6),
      hex,
      glow,
      at,
    );
  }

  torus(r: number, tube: number, seg: number, hex: number, glow = 0, at?: Parameters<Prop['add']>[3]): this {
    return this.add(new THREE.TorusGeometry(r, tube, 6, seg), hex, glow, at);
  }

  /** Lathe around +Y through [radius, y] points (cones, lenses, lamp cans). */
  lathe(pts: [number, number][], seg: number, hex: number, glow = 0, at?: Parameters<Prop['add']>[3]): this {
    return this.add(
      new THREE.LatheGeometry(
        pts.map(([x, y]) => new THREE.Vector2(x, y)),
        seg,
      ),
      hex,
      glow,
      at,
    );
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('flag', new THREE.Float32BufferAttribute(new Float32Array(this.pos.length / 3), 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const Z90: [number, number, number] = [Math.PI / 2, 0, 0];

/** Sonic Pole-Cannon (halberd class, ref-49): truss pole, fader box at the butt, emitter head. */
function poleCannon(): THREE.BufferGeometry {
  const b = new Prop();
  // Pole: gunmetal tube with a silver side rail and a cyan signal line, rubber grip wraps.
  b.cyl(0.019, 0.021, 1.12, 14, GUNMETAL, 0, { p: [0, 0.36, 0] });
  b.cyl(0.007, 0.007, 0.7, 8, SILVER, 0, { p: [0.03, 0.42, 0] });
  for (const y of [0.1, 0.76]) b.box(0.05, 0.02, 0.026, SILVER, 0, { p: [0.015, y, 0] });
  b.cyl(0.004, 0.004, 0.62, 6, CYAN, 2.6, { p: [-0.021, 0.44, 0.01] });
  for (const [y, h] of [
    [0, 0.16],
    [0.36, 0.15],
  ] as const)
    b.cyl(0.025, 0.025, h, 14, RUBBER, 0, { p: [0, y, 0] });
  // Butt: mixer box with faders and a red record LED.
  b.box(0.075, 0.18, 0.085, DARK, 0, { p: [0, -0.27, 0] });
  b.box(0.08, 0.035, 0.09, OCHRE, 0, { p: [0, -0.17, 0] });
  for (let i = 0; i < 3; i++) {
    b.box(0.008, 0.1, 0.004, SILVER, 0, { p: [-0.02 + i * 0.02, -0.29, 0.044] });
    b.box(0.016, 0.014, 0.01, i === 1 ? AMBER : SILVER, i === 1 ? 1.5 : 0, {
      p: [-0.02 + i * 0.02, -0.31 + i * 0.03, 0.047],
    });
  }
  b.add(new THREE.SphereGeometry(0.008, 10, 6), CRIMSON, 3.2, { p: [0.026, -0.21, 0.044] });
  // Head: ochre housing between gunmetal end plates, speaker cones on both faces, cyan prongs.
  const hy = 1.0;
  b.box(0.16, 0.28, 0.14, OCHRE, 0, { p: [0.03, hy, 0] }, 0.4);
  b.box(0.18, 0.045, 0.16, GUNMETAL, 0, { p: [0.03, hy - 0.15, 0] }, 0.3);
  b.box(0.18, 0.045, 0.16, GUNMETAL, 0, { p: [0.03, hy + 0.15, 0] }, 0.3);
  for (const z of [1, -1]) {
    const cone: [number, number][] = [
      [0.0, -0.006],
      [0.018, -0.004],
      [0.032, -0.016],
      [0.056, -0.028],
      [0.062, -0.004],
      [0.067, 0.0],
    ];
    b.lathe(cone, 24, DARK, 0, {
      p: [0.03, hy, z * 0.07],
      r: z > 0 ? [Math.PI / 2, 0, 0] : [-Math.PI / 2, 0, 0],
    });
    b.torus(0.065, 0.006, 24, SILVER, 0, { p: [0.03, hy, z * 0.072] });
    b.add(new THREE.SphereGeometry(0.015, 12, 8), SILVER, 0, { p: [0.03, hy, z * 0.063] });
  }
  for (const z of [-0.042, 0.042]) b.cyl(0.006, 0.009, 0.16, 8, CYAN, 3.6, { p: [0.03, hy + 0.25, z] });
  b.box(0.012, 0.2, 0.012, CYAN, 3.2, { p: [0.115, hy, 0] }, 0.5);
  return b.build();
}

/** Arc-Baton (baton class): insulated grip, guard, copper coils, a high-voltage tip. */
function arcBaton(): THREE.BufferGeometry {
  const b = new Prop();
  b.cyl(0.021, 0.024, 0.2, 14, RUBBER, 0, { p: [0, 0.02, 0] });
  for (let i = 0; i < 4; i++)
    b.torus(0.023, 0.003, 14, GUNMETAL, 0, { p: [0, -0.05 + i * 0.045, 0], r: Z90 });
  b.cyl(0.032, 0.026, 0.03, 16, GUNMETAL, 0, { p: [0, 0.135, 0] });
  b.cyl(0.015, 0.017, 0.44, 12, STEEL, 0, { p: [0, 0.37, 0] });
  for (let i = 0; i < 7; i++) b.torus(0.024, 0.005, 16, COPPER, 0, { p: [0, 0.25 + i * 0.038, 0], r: Z90 });
  b.cyl(0.006, 0.006, 0.3, 6, ARC, 3.2, { p: [0.019, 0.37, 0] });
  b.cyl(0.022, 0.016, 0.05, 14, GUNMETAL, 0, { p: [0, 0.6, 0] });
  b.add(new THREE.SphereGeometry(0.024, 16, 10), ARC, 5, { p: [0, 0.64, 0] });
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3])
    b.cyl(0.003, 0.004, 0.06, 5, SILVER, 0, {
      p: [Math.cos(a) * 0.026, 0.62, Math.sin(a) * 0.026],
      r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4],
    });
  return b.build();
}

/** Lays a +Y primitive along +X (guns point along the slot's +X). */
const ALONG_X: [number, number, number] = [0, 0, -Math.PI / 2];

/** Twin-Chamber Pneumatic Cannon (shotgun class): two barrels over two pressure chambers. */
function pneumaticCannon(): THREE.BufferGeometry {
  const b = new Prop();
  // Stock behind the hand, pistol grip in it, receiver above it.
  b.box(0.26, 0.06, 0.05, DARK, 0, { p: [-0.2, 0.05, 0] });
  b.box(0.06, 0.12, 0.045, RUBBER, 0, { p: [-0.01, -0.01, 0], r: [0, 0, 0.25] });
  b.box(0.26, 0.085, 0.075, GUNMETAL, 0, { p: [0.06, 0.07, 0] });
  // Twin barrels with muzzle rings.
  for (const z of [-0.022, 0.022]) {
    b.cyl(0.02, 0.02, 0.52, 16, STEEL, 0, { p: [0.42, 0.095, z], r: ALONG_X });
    b.cyl(0.024, 0.024, 0.04, 16, DARK, 0, { p: [0.67, 0.095, z], r: ALONG_X });
    b.cyl(0.013, 0.013, 0.005, 12, AMBER, 2.4, { p: [0.692, 0.095, z], r: ALONG_X });
  }
  b.box(0.04, 0.03, 0.08, DARK, 0, { p: [0.55, 0.095, 0] });
  // Pressure chambers under the barrels with an amber gauge; pump fore-grip.
  for (const z of [-0.026, 0.026]) b.cyl(0.024, 0.024, 0.26, 16, RUST, 0, { p: [0.3, 0.038, z], r: ALONG_X });
  b.cyl(0.03, 0.03, 0.11, 16, RUBBER, 0, { p: [0.25, 0.022, 0], r: ALONG_X });
  b.cyl(0.018, 0.018, 0.012, 14, DARK, 0, { p: [0.14, 0.04, 0.045], r: Z90 });
  b.cyl(0.014, 0.014, 0.004, 14, AMBER, 3, { p: [0.14, 0.04, 0.052], r: Z90 });
  b.cyl(0.006, 0.006, 0.2, 6, SILVER, 0, { p: [0.3, 0.13, 0], r: ALONG_X });
  return b.build();
}

/** Telephoto Rail-Rifle (rifle class): stock, receiver, twin rails and a long optical lens. */
function railRifle(): THREE.BufferGeometry {
  const b = new Prop();
  b.box(0.3, 0.075, 0.045, DARK, 0, { p: [-0.2, 0.04, 0] });
  b.box(0.055, 0.11, 0.04, RUBBER, 0, { p: [-0.01, -0.01, 0], r: [0, 0, 0.25] });
  b.box(0.32, 0.075, 0.06, GUNMETAL, 0, { p: [0.11, 0.06, 0] });
  // Twin rails with a cyan charge line between them.
  for (const z of [-0.018, 0.018]) b.box(0.74, 0.022, 0.012, STEEL, 0, { p: [0.62, 0.06, z] }, 0.2);
  b.box(0.68, 0.006, 0.006, CYAN, 3, { p: [0.62, 0.06, 0] }, 0.5);
  b.cyl(0.028, 0.028, 0.12, 14, RUBBER, 0, { p: [0.26, 0.03, 0], r: ALONG_X });
  b.cyl(0.02, 0.02, 0.05, 12, DARK, 0, { p: [1.0, 0.06, 0], r: ALONG_X });
  // Telephoto lens on top: stepped barrel, focus ring, glass front element.
  const lens: [number, number][] = [
    [0.0, 0.0],
    [0.03, 0.0],
    [0.03, 0.1],
    [0.038, 0.11],
    [0.038, 0.28],
    [0.044, 0.29],
    [0.044, 0.4],
    [0.032, 0.41],
    [0.0, 0.41],
  ];
  b.lathe(lens, 24, GUNMETAL, 0, { p: [0.04, 0.14, 0], r: ALONG_X });
  b.torus(0.04, 0.006, 24, SILVER, 0, { p: [0.28, 0.14, 0], r: [0, Math.PI / 2, 0] });
  b.cyl(0.034, 0.034, 0.004, 24, GLASS, 0.6, { p: [0.452, 0.14, 0], r: ALONG_X });
  b.cyl(0.012, 0.012, 0.005, 16, 0xe8f6ff, 4, { p: [0.455, 0.14, 0], r: ALONG_X });
  b.box(0.05, 0.04, 0.02, GUNMETAL, 0, { p: [0.12, 0.105, 0] });
  return b.build();
}

/** Rigged Floodlight (proptool class): stand pole, lamp can with barn doors, coloured lens. */
function floodlight(): THREE.BufferGeometry {
  const b = new Prop();
  b.cyl(0.018, 0.02, 0.86, 12, STEEL, 0, { p: [0, 0.33, 0] });
  b.cyl(0.024, 0.024, 0.18, 14, TAPE, 0, { p: [0, 0.0, 0] });
  b.box(0.09, 0.03, 0.04, GUNMETAL, 0, { p: [0, 0.74, 0] });
  for (const x of [-0.045, 0.045]) b.box(0.012, 0.14, 0.03, GUNMETAL, 0, { p: [x, 0.8, 0] });
  // Lamp can facing +Y, slight tilt, magenta gel and lens.
  const can: [number, number][] = [
    [0.0, 0.0],
    [0.05, 0.0],
    [0.075, 0.03],
    [0.08, 0.16],
    [0.085, 0.17],
    [0.0, 0.17],
  ];
  b.lathe(can, 24, DARK, 0, { p: [0, 0.78, 0] });
  b.cyl(0.072, 0.072, 0.004, 24, MAGENTA, 4.5, { p: [0, 0.952, 0] });
  for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const ca = Math.cos(r);
    const sa = Math.sin(r);
    b.box(0.13, 0.07, 0.004, GUNMETAL, 0, { p: [sa * 0.095, 0.99, ca * 0.095], r: [ca * 0.5, r, 0] }, 0.1);
  }
  return b.build();
}

export const PLAYER_WEAPONS: Record<WeaponClass, () => THREE.BufferGeometry> = {
  halberd: poleCannon,
  baton: arcBaton,
  shotgun: pneumaticCannon,
  rifle: railRifle,
  proptool: floodlight,
};

function rebarRod(): THREE.BufferGeometry {
  // Industrial rebar shock-rod.
  const b = new GeoBuilder();
  b.cyl(0.022, 0.024, 0.92, 6, DARK, 0, { p: [0, 0.46, 0] });
  b.box(0.07, 0.14, 0.07, STEEL, 0, { p: [0, 0.84, 0] });
  b.box(0.08, 0.03, 0.08, CRIMSON, 2.8, { p: [0, 0.88, 0] });
  b.cyl(0.032, 0.032, 0.18, 6, TAPE, 0, { p: [0, 0.06, 0] });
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
function signalMast(): THREE.BufferGeometry {
  // Boss rigged signal-mast emitter.
  const b = new GeoBuilder();
  b.cyl(0.032, 0.032, 2.1, 6, DARK, 0, { p: [0, 0.65, 0] });
  b.box(0.28, 0.48, 0.16, STEEL, 0, { p: [0.06, 1.5, 0] });
  b.box(0.05, 0.52, 0.18, CRIMSON, 4.2, { p: [0.22, 1.5, 0] });
  b.torus(0.22, 0.022, 10, 0xffffff, 2.8, { p: [0.06, 1.5, 0] });
  return b.build();
}

export const ENEMY_WEAPONS: Partial<Record<EnemyKind, () => THREE.BufferGeometry>> = {
  standin: rebarRod,
  runner: shiv,
  enforcer: maul,
  heretic: canister,
  understudy: signalMast,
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
    return mountInSlot(new THREE.Mesh(g, this.material), key, slot, mul);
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
