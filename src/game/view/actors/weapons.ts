/**
 * Weapon props, built in code. Lengths are in metres; the prop's long axis is +Y from the grip
 * (KayKit hand slots hold weapons along +Y). One merged geometry per weapon.
 *
 * The player's weapon follows Player.weaponClass and is a separate mesh on `handslot.r` (one draw
 * call). Enemy weapons are baked into each enemy role's skinned mesh (rig.ts), so they cost none.
 *
 * Detail language: rebar and pipe stock, rubber grips with tape bands, wire wound around poles,
 * paper warning tags, capacitor coils that pulse with charge (SURF.coil), glass lenses, pressure
 * tanks with gauges, emissive edges in the paint colours of GAME.md.
 */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items/types';
import type { EnemyKind } from '../../../sim/level/schema';
import { GeoBuilder, SURF } from './prop-geo';

const STEEL = 0x3a4048;
const GUN = 0x22262c;
const DARK = 0x0f1114;
const RUST = 0x4a2e1c;
const RUBBER = 0x161618;
const TAPE = 0x1c1c1e;
const CYAN = 0x18e0d0;
const AMBER = 0xffb347;
const MAGENTA = 0xff2e88;
const UV = 0x7a3cff;
const CRIMSON = 0xd1123f;
const CARD = 0x8a6a42;
const PAPER = 0xd8cfb4;
const HAZARD = 0xd8a514;
const BLUE = 0x3d8bff;

/** Rubber grip sleeve with ridges and a tape band at each end. */
function grip(b: GeoBuilder, y0: number, y1: number, r: number): void {
  b.cyl(r, r, y1 - y0, 8, RUBBER, 0, { p: [0, (y0 + y1) / 2, 0] }, SURF.rubber);
  const n = Math.max(2, Math.round((y1 - y0) / 0.04));
  for (let i = 1; i < n; i++)
    b.torus(
      r,
      r * 0.18,
      8,
      RUBBER,
      0,
      { p: [0, y0 + ((y1 - y0) * i) / n, 0], r: [Math.PI / 2, 0, 0] },
      SURF.rubber,
      Math.PI * 2,
      3,
    );
  b.cyl(r * 1.12, r * 1.12, 0.03, 8, TAPE, 0, { p: [0, y0, 0] }, SURF.rubber);
  b.cyl(r * 1.12, r * 1.12, 0.03, 8, TAPE, 0, { p: [0, y1, 0] }, SURF.rubber);
}

/** Paper warning tag tied to a pole at height y. */
function tag(b: GeoBuilder, y: number, r: number, hex = PAPER): void {
  b.torus(r * 1.15, 0.004, 8, DARK, 0, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }, SURF.rubber, Math.PI * 2, 3);
  b.box(0.004, 0.08, 0.004, DARK, 0, { p: [r + 0.01, y - 0.04, 0], r: [0, 0, 0.3] });
  b.box(0.05, 0.075, 0.003, hex, 0, { p: [r + 0.03, y - 0.1, 0], r: [0, 0.4, 0.25] });
  b.box(0.04, 0.012, 0.004, CRIMSON, 0, { p: [r + 0.03, y - 0.08, 0.002], r: [0, 0.4, 0.25] });
}

function halberd(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  // Rebar pole with ribs.
  b.cyl(0.022, 0.024, 2.05, 8, RUST, 0, { p: [0, 0.55, 0] });
  for (let i = 0; i < 16; i++)
    b.torus(
      0.023,
      0.004,
      8,
      RUST,
      0,
      { p: [0, -0.4 + i * 0.12, 0], r: [Math.PI / 2, 0.3, 0] },
      SURF.paint,
      Math.PI * 2,
      3,
    );
  grip(b, -0.15, 0.22, 0.03);
  grip(b, 0.62, 0.84, 0.03);
  // Wire wrapped along the pole: a dark lead and one live cyan wire.
  b.helix(0, 0, 0.26, 1.15, 0.03, 6, 0.005, DARK, 0, SURF.rubber);
  b.helix(0, 0, 0.9, 1.22, 0.032, 2.5, 0.006, CYAN, 3, SURF.coil);
  tag(b, 1.02, 0.026);
  // Head collar with bolts and a capacitor coil.
  b.cbox(0.09, 0.16, 0.09, 0.015, GUN, 0, { p: [0, 1.32, 0] }, SURF.metal);
  for (const s of [-1, 1])
    b.cyl(0.012, 0.012, 0.1, 6, STEEL, 0, { p: [0, 1.28 + s * 0.04, 0], r: [Math.PI / 2, 0, 0] }, SURF.metal);
  for (let i = 0; i < 4; i++)
    b.torus(
      0.045,
      0.01,
      10,
      CYAN,
      2.5,
      { p: [0, 1.15 + i * 0.03, 0], r: [Math.PI / 2, 0, 0] },
      SURF.coil,
      Math.PI * 2,
      4,
    );
  // Cleaver blade with a bevel, a glowing edge and a back spike.
  b.extrude(
    [
      [0, 0],
      [0.34, -0.14],
      [0.43, 0.16],
      [0.36, 0.42],
      [0.05, 0.32],
    ],
    0.022,
    STEEL,
    0,
    { p: [0.03, 1.22, 0] },
    SURF.metal,
    0.006,
  );
  b.box(0.022, 0.5, 0.03, CYAN, 4.5, { p: [0.425, 1.4, 0], r: [0, 0, 0.13] }, SURF.coil);
  // Fuller groove along the blade and a lit spine, so the head reads as a cut-out in the dark.
  b.box(0.012, 0.36, 0.034, DARK, 0, { p: [0.22, 1.36, 0], r: [0, 0, 0.1] });
  b.box(0.01, 0.4, 0.03, CYAN, 3, { p: [0.12, 1.45, 0], r: [0, 0, -0.12] }, SURF.coil);
  b.box(0.05, 0.012, 0.03, CYAN, 4, { p: [0.0, 1.5, 0] }, SURF.blink);
  b.box(0.15, 0.02, 0.026, DARK, 0, { p: [0.2, 1.36, 0], r: [0, 0, 0.2] });
  b.cyl(0.0, 0.03, 0.26, 4, STEEL, 0, { p: [-0.16, 1.4, 0], r: [0, 0, 1.25] }, SURF.metal);
  b.cyl(0.0, 0.025, 0.24, 4, STEEL, 0, { p: [0, 1.7, 0] }, SURF.metal);
  // Butt counterweight.
  b.cbox(0.06, 0.1, 0.06, 0.012, GUN, 0, { p: [0, -0.46, 0] }, SURF.metal);
  return b.build();
}

function baton(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  grip(b, -0.08, 0.14, 0.026);
  b.cbox(0.1, 0.025, 0.06, 0.008, GUN, 0, { p: [0, 0.16, 0] }, SURF.metal);
  b.cyl(0.017, 0.019, 0.5, 8, STEEL, 0, { p: [0, 0.42, 0] }, SURF.metal);
  for (let i = 0; i < 6; i++)
    b.torus(0.03, 0.008, 10, BLUE, 3.5, { p: [0, 0.3 + i * 0.05, 0], r: [Math.PI / 2, 0, 0] }, SURF.coil);
  b.helix(0, 0, 0.18, 0.62, 0.022, 4, 0.004, DARK, 0, SURF.rubber);
  b.cyl(0.026, 0.02, 0.05, 8, GUN, 0, { p: [0, 0.67, 0] }, SURF.metal);
  b.sphere(0.03, 8, 0x9fd0ff, 5, { p: [0, 0.71, 0] }, SURF.coil);
  for (const s of [-1, 1]) b.cyl(0.004, 0.004, 0.06, 3, STEEL, 0, { p: [s * 0.02, 0.73, 0] }, SURF.metal);
  b.box(0.02, 0.05, 0.03, AMBER, 2.5, { p: [0.03, 0.08, 0] }, SURF.blink);
  return b.build();
}

function shotgun(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  // Twin barrels over a pressure tank.
  b.cyl(0.026, 0.026, 0.72, 10, STEEL, 0, { p: [0.028, 0.5, 0.03] }, SURF.metal);
  b.cyl(0.026, 0.026, 0.72, 10, STEEL, 0, { p: [-0.028, 0.5, 0.03] }, SURF.metal);
  b.torus(0.03, 0.008, 10, AMBER, 3, { p: [0.028, 0.86, 0.03], r: [Math.PI / 2, 0, 0] }, SURF.coil);
  b.torus(0.03, 0.008, 10, AMBER, 3, { p: [-0.028, 0.86, 0.03], r: [Math.PI / 2, 0, 0] }, SURF.coil);
  b.cyl(0.045, 0.045, 0.42, 10, 0x6a2a18, 0, { p: [0, 0.42, -0.06] });
  b.dome(0.045, 10, 0x6a2a18, 0, { p: [0, 0.63, -0.06] });
  for (let i = 0; i < 3; i++)
    b.torus(
      0.046,
      0.006,
      10,
      STEEL,
      0,
      { p: [0, 0.28 + i * 0.12, -0.06], r: [Math.PI / 2, 0, 0] },
      SURF.metal,
    );
  // Gauge on the tank.
  b.cyl(0.028, 0.028, 0.02, 10, GUN, 0, { p: [0.05, 0.36, -0.06], r: [0, 0, Math.PI / 2] }, SURF.metal);
  b.cyl(
    0.022,
    0.022,
    0.006,
    10,
    AMBER,
    1.6,
    { p: [0.062, 0.36, -0.06], r: [0, 0, Math.PI / 2] },
    SURF.flicker,
  );
  b.tube(
    [
      [0, 0.2, -0.06],
      [-0.05, 0.12, -0.02],
      [-0.03, 0.08, 0.02],
    ],
    0.009,
    5,
    RUBBER,
    0,
    SURF.rubber,
  );
  // Pump grip, receiver, stock.
  b.cyl(0.04, 0.04, 0.16, 8, RUBBER, 0, { p: [0, 0.55, 0.03], s: [1.4, 1, 1] }, SURF.rubber);
  for (let i = 0; i < 4; i++)
    b.box(0.115, 0.01, 0.085, DARK, 0, { p: [0, 0.49 + i * 0.04, 0.03] }, SURF.rubber);
  b.cbox(0.08, 0.2, 0.11, 0.015, GUN, 0, { p: [0, 0.1, 0.01] }, SURF.metal);
  b.box(0.012, 0.12, 0.004, AMBER, 2.5, { p: [0.041, 0.12, 0.01] }, SURF.flicker);
  b.cbox(0.06, 0.24, 0.09, 0.015, DARK, 0, { p: [0, -0.1, 0.0], r: [0.15, 0, 0] });
  b.cyl(0.044, 0.044, 0.03, 8, TAPE, 0, { p: [0, 0.75, 0.03], s: [1.5, 1, 1] }, SURF.rubber);
  return b.build();
}

function rifle(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  // Receiver, magazine, stock.
  b.cbox(0.06, 0.42, 0.09, 0.012, GUN, 0, { p: [0, 0.2, 0] }, SURF.metal);
  b.cbox(0.04, 0.16, 0.06, 0.008, DARK, 0, { p: [0, 0.18, 0.08], r: [-0.25, 0, 0] });
  b.cbox(0.05, 0.3, 0.1, 0.015, DARK, 0, { p: [0, -0.15, -0.01] }, SURF.rubber);
  // Barrel with a vented shroud and a muzzle brake.
  b.cyl(0.018, 0.018, 0.95, 8, STEEL, 0, { p: [0, 0.85, 0] }, SURF.metal);
  b.cyl(0.036, 0.036, 0.45, 8, GUN, 0, { p: [0, 0.65, 0] }, SURF.metal);
  for (let i = 0; i < 6; i++) b.box(0.075, 0.025, 0.012, DARK, 0, { p: [0, 0.48 + i * 0.07, 0] });
  b.cbox(0.05, 0.08, 0.05, 0.01, GUN, 0, { p: [0, 1.33, 0] }, SURF.metal);
  b.box(0.054, 0.012, 0.03, CYAN, 2, { p: [0, 1.35, 0] }, SURF.coil);
  // Long lens scope with glass at both ends.
  b.cyl(0.028, 0.028, 0.36, 10, DARK, 0, { p: [0, 0.4, -0.075] });
  b.cyl(0.04, 0.03, 0.08, 10, DARK, 0, { p: [0, 0.62, -0.075] });
  b.cyl(0.036, 0.036, 0.006, 10, 0x7ff6ff, 2.2, { p: [0, 0.662, -0.075] }, SURF.lens);
  b.cyl(0.022, 0.022, 0.006, 10, 0x7ff6ff, 1.2, { p: [0, 0.22, -0.075] }, SURF.lens);
  for (const y of [0.3, 0.5]) b.box(0.02, 0.025, 0.05, GUN, 0, { p: [0, y, -0.04] }, SURF.metal);
  // Cyan charge strip and a taped warning tag.
  b.box(0.008, 0.55, 0.008, CYAN, 3, { p: [0.04, 0.72, 0] }, SURF.coil);
  b.cyl(0.04, 0.04, 0.03, 8, TAPE, 0, { p: [0, 1.05, 0] }, SURF.rubber);
  tag(b, 1.02, 0.03);
  return b.build();
}

function proptool(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  grip(b, -0.1, 0.2, 0.024);
  b.cyl(0.018, 0.018, 0.75, 8, STEEL, 0, { p: [0, 0.55, 0] }, SURF.metal);
  b.helix(0, 0, 0.2, 0.85, 0.024, 5, 0.006, 0x2a1a24, 0, SURF.rubber);
  // Stage lamp head with barn doors.
  b.cyl(0.1, 0.07, 0.16, 10, DARK, 0, { p: [0, 0.98, 0] });
  b.cyl(0.092, 0.092, 0.01, 10, MAGENTA, 5, { p: [0, 1.065, 0] }, SURF.flicker);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.box(
      0.12,
      0.004,
      0.08,
      GUN,
      0,
      {
        p: [Math.sin(a) * 0.1, 1.08, Math.cos(a) * 0.1],
        r: [Math.cos(a) * 0.6, a, 0],
      },
      SURF.metal,
    );
  }
  b.cbox(0.06, 0.06, 0.06, 0.01, GUN, 0, { p: [0, 0.9, 0] }, SURF.metal);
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
  b.extrude(
    [
      [-0.06, 0],
      [0.06, 0],
      [0.06, 0.72],
      [0, 0.82],
      [-0.06, 0.72],
    ],
    0.018,
    CARD,
    0,
    { p: [0, 0.12, 0] },
    SURF.rubber,
  );
  b.box(0.125, 0.04, 0.022, TAPE, 0, { p: [0, 0.34, 0] }, SURF.rubber);
  b.box(0.125, 0.04, 0.022, 0xc8c8c0, 0, { p: [0, 0.64, 0] }, SURF.rubber);
  b.box(0.003, 0.6, 0.02, 0x5a4428, 0, { p: [0, 0.48, 0] });
  b.cbox(0.2, 0.03, 0.04, 0.008, TAPE, 0, { p: [0, 0.12, 0] }, SURF.rubber);
  grip(b, -0.06, 0.1, 0.02);
  return b.build();
}
function shiv(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  grip(b, -0.06, 0.08, 0.016);
  b.extrude(
    [
      [-0.018, 0],
      [0.022, 0],
      [0.012, 0.3],
      [0, 0.36],
      [-0.018, 0.22],
    ],
    0.01,
    STEEL,
    0,
    { p: [0, 0.09, 0] },
    SURF.metal,
  );
  b.box(0.006, 0.28, 0.012, MAGENTA, 3, { p: [0.019, 0.24, 0] }, SURF.coil);
  return b.build();
}
function maul(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.026, 0.026, 1.1, 8, DARK, 0, { p: [0, 0.4, 0] });
  grip(b, -0.12, 0.18, 0.03);
  b.cbox(0.38, 0.2, 0.2, 0.03, GUN, 0, { p: [0, 0.98, 0] }, SURF.metal);
  b.cbox(0.06, 0.24, 0.24, 0.02, STEEL, 0, { p: [0.2, 0.98, 0] }, SURF.metal);
  b.cbox(0.06, 0.24, 0.24, 0.02, STEEL, 0, { p: [-0.2, 0.98, 0] }, SURF.metal);
  for (let i = 0; i < 4; i++)
    b.box(0.05, 0.205, 0.004, i % 2 ? DARK : HAZARD, 0, {
      p: [-0.09 + i * 0.06, 0.98, 0.102],
      r: [0, 0, 0.5],
    });
  b.box(0.012, 0.06, 0.205, AMBER, 4, { p: [0.232, 0.98, 0] }, SURF.blink);
  b.box(0.012, 0.06, 0.205, AMBER, 4, { p: [-0.232, 0.98, 0] }, SURF.blink);
  return b.build();
}
function canister(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.07, 0.07, 0.22, 10, 0x5a4218, 0, { p: [0, 0.12, 0] });
  b.cyl(0.072, 0.072, 0.03, 10, UV, 3.5, { p: [0, 0.16, 0] }, SURF.flicker);
  b.cyl(0.05, 0.07, 0.03, 10, STEEL, 0, { p: [0, 0.245, 0] }, SURF.metal);
  b.cyl(0.015, 0.015, 0.05, 6, STEEL, 0, { p: [0, 0.28, 0] }, SURF.metal);
  b.box(0.06, 0.008, 0.012, CRIMSON, 0, { p: [0.02, 0.3, 0] });
  b.box(0.06, 0.06, 0.004, HAZARD, 0, { p: [0, 0.08, 0.07] });
  b.box(0.03, 0.03, 0.005, DARK, 0, { p: [0, 0.08, 0.072], r: [0, 0, Math.PI / 4] });
  return b.build();
}
function stageHalberd(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0.028, 0.03, 2.0, 8, DARK, 0, { p: [0, 0.6, 0] });
  grip(b, -0.1, 0.2, 0.034);
  b.extrude(
    [
      [0, 0],
      [0.42, -0.12],
      [0.5, 0.2],
      [0.4, 0.46],
      [0, 0.34],
    ],
    0.03,
    CARD,
    0,
    { p: [0.02, 1.25, 0] },
    SURF.rubber,
  );
  b.box(0.035, 0.5, 0.04, CRIMSON, 4, { p: [0.47, 1.42, 0], r: [0, 0, 0.14] }, SURF.coil);
  b.box(0.3, 0.05, 0.035, 0xc8c8c0, 0, { p: [0.22, 1.3, 0], r: [0, 0, -0.1] }, SURF.rubber);
  b.box(0.08, 0.08, 0.035, CRIMSON, 0, { p: [0.25, 1.52, 0] });
  tag(b, 1.0, 0.032, 0xe8e8e0);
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
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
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
    slot.matrixWorld.decompose(this.p, this.q, this.s);
    // Metres in world space at the actor's current size (attach after the root is scaled).
    mesh.scale.setScalar(mul / Math.max(1e-4, this.s.x));
    slot.add(mesh);
    return mesh;
  }

  dispose(): void {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
  }
}
