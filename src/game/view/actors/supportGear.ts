/**
 * What a support enemy carries, so that its role reads from its outline: a plate in front of the body
 * (carrier), a gun on three legs (turret), a tall antenna with a dish (repairer), a wide horn (caller).
 * It takes the place of the ornament of a figure and is drawn instanced like one.
 */
import * as THREE from 'three/webgpu';
import { SUPPORT_ROLES, type SupportRole } from '../../../shared/supportRoles';
import type { SupportView } from '../../../sim/observations';
import type { Actor } from './actorState';
import type { FigureBatches } from './figureBatches';
import { GeoBuilder } from './prop-geo';

const STEEL = 0x8d959c;
const PALE = 0xe8e6df;
const DARK = 0x17191c;

const keyOf = (role: SupportRole) => `support-${role}`;

const BUILD: Record<SupportRole, () => THREE.BufferGeometry> = {
  // The origin is the lower edge, on which the plate falls over.
  carrier: () => {
    const b = new GeoBuilder();
    b.box(1.1, 1.45, 0.07, STEEL, 0, { p: [0, 0.78, 0] });
    for (const side of [-1, 1]) {
      b.box(0.34, 1.35, 0.06, STEEL, 0, { p: [side * 0.66, 0.78, -0.1], r: [0, side * 0.7, 0] });
      b.box(0.06, 1.5, 0.1, DARK, 0, { p: [side * 0.5, 0.78, 0.03] });
    }
    b.box(0.7, 0.1, 0.09, DARK, 0, { p: [0, 1.18, 0.03] });
    b.box(1.1, 0.08, 0.1, PALE, 0, { p: [0, 1.5, 0.01] });
    return b.build();
  },
  turret: () => {
    const b = new GeoBuilder();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI;
      b.cyl(0.035, 0.05, 1.25, 6, DARK, 0, {
        p: [Math.sin(a) * 0.38, 0.52, Math.cos(a) * 0.38 + 0.2],
        r: [-Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62],
      });
    }
    b.box(0.4, 0.3, 0.55, STEEL, 0, { p: [0, 1.15, 0.2] });
    b.cyl(0.07, 0.09, 1.05, 8, DARK, 0, { p: [0, 1.17, 0.9], r: [Math.PI / 2, 0, 0] });
    b.box(0.5, 0.6, 0.05, PALE, 0, { p: [0, 1.25, 0.5] });
    return b.build();
  },
  repairer: () => {
    const b = new GeoBuilder();
    b.box(0.42, 0.5, 0.22, STEEL, 0, { p: [0, 1.15, -0.3] });
    b.cyl(0.02, 0.035, 1.5, 6, PALE, 0, { p: [0.12, 2.05, -0.32] });
    for (const [y, w] of [
      [2.25, 0.62],
      [2.48, 0.44],
      [2.7, 0.26],
    ] as const)
      b.box(w, 0.035, 0.035, PALE, 0, { p: [0.12, y, -0.32] });
    b.cyl(0.24, 0.06, 0.14, 10, DARK, 0, { p: [-0.18, 1.62, -0.28], r: [1.1, 0, 0] });
    return b.build();
  },
  caller: () => {
    const b = new GeoBuilder();
    b.box(0.3, 0.36, 0.2, DARK, 0, { p: [0, 1.2, -0.26] });
    b.cyl(0.05, 0.05, 0.6, 6, DARK, 0, { p: [0, 1.6, -0.26] });
    for (const side of [-1, 1])
      b.cyl(0.36, 0.06, 0.55, 10, PALE, 0, {
        p: [side * 0.32, 1.98, -0.2],
        r: [0.25, 0, -side * 1.35],
      });
    return b.build();
  },
};

/** Where the gear sits on the figure: at its feet, the plate an arm's length in front. */
const PLATE = { z: 0.56, fallen: Math.PI / 2 - 0.06 } as const;

export function createSupportGear(batches: FigureBatches, material: THREE.Material, capacity: number) {
  const geometries = SUPPORT_ROLES.map((role) => {
    const geometry = BUILD[role]();
    batches.add({ key: keyOf(role), geometry, material, capacity, castShadow: true });
    return geometry;
  });
  return {
    /** Gives the figure its gear and holds the plate as the shield stands. */
    sync(a: Actor, support: SupportView): void {
      const key = keyOf(support.role);
      if (a.ornament?.name !== key) {
        a.ornament?.removeFromParent();
        a.ornament = new THREE.Object3D();
        a.ornament.name = key;
        a.rig.root.add(a.ornament);
      }
      if (support.role !== 'carrier') return;
      a.ornament.position.z = PLATE.z;
      a.ornament.rotation.x = support.shield ? 0 : PLATE.fallen;
      a.ornament.position.y = support.shield ? 0 : 0.06;
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
    },
  };
}
export type SupportGear = ReturnType<typeof createSupportGear>;
