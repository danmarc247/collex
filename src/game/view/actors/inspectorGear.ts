/**
 * What a rogue inspector carries: a camera on a pole over the shoulder, which no other enemy has. It takes the
 * place of the ornament of an elite, is made of a figure part the kit has, and is drawn instanced like one.
 */
import * as THREE from 'three/webgpu';
import type { Actor } from './actorState';
import type { FigureBatches } from './figureBatches';
import { castModel } from './foundry';
import { createHardwareMaterial } from './prop-geo';

export const INSPECTOR_GEAR = 'inspector-camera';
/** Share of the street camera's size, and where its foot stands on the figure: at the back, off the axis. */
const FIT = { scale: 0.92, x: 0.3, y: 0.1, z: -0.34, lean: -0.1 } as const;

export function createInspectorGear(batches: FigureBatches) {
  const material = createHardwareMaterial();
  material.name = 'inspector-gear';
  const geometry = castModel('camera_post0');
  geometry.scale(FIT.scale, FIT.scale, FIT.scale).rotateZ(FIT.lean).translate(FIT.x, FIT.y, FIT.z);
  geometry.computeBoundingSphere();
  // One rival per floor, and one that is still falling.
  batches.add({ key: INSPECTOR_GEAR, geometry, material, capacity: 2, castShadow: true });
  return {
    sync(a: Actor): void {
      if (a.ornament?.name === INSPECTOR_GEAR) return;
      a.ornament?.removeFromParent();
      a.ornament = new THREE.Object3D();
      a.ornament.name = INSPECTOR_GEAR;
      a.rig.root.add(a.ornament);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
export type InspectorGear = ReturnType<typeof createInspectorGear>;
