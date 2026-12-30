/**
 * What a support enemy carries, so that its role reads from its outline: a plate in front of the body
 * (carrier), a gun on three legs (turret), a tall antenna with a dish (repairer), a wide horn (caller).
 * It takes the place of the ornament of a figure and is drawn instanced like one, with the maps and the lit seams
 * of the enemy weapons (arsenal/).
 */
import * as THREE from 'three/webgpu';
import { SUPPORT_ROLES, type SupportRole } from '../../../shared/supportRoles';
import type { SupportView } from '../../../sim/observations';
import type { Actor } from './actorState';
import { castArsenal } from './arsenal/arsenal';
import type { FigureBatches } from './figureBatches';

const keyOf = (role: SupportRole) => `support-${role}`;

/** Where the gear sits on the figure: at its feet, the plate an arm's length in front. */
const PLATE = { z: 0.56, fallen: Math.PI / 2 - 0.06 } as const;

export function createSupportGear(batches: FigureBatches, material: THREE.Material, capacity: number) {
  const geometries = SUPPORT_ROLES.map((role) => {
    const geometry = castArsenal(keyOf(role));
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
