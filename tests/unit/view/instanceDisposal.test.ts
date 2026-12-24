/** Instanced meshes own their matrix and colour buffers; disposing geometry and material leaves those on the GPU. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import {
  createFoundryHubLandmarksRig,
  createHubLandmarksRig,
} from '../../../src/game/view/level/hubLandmarks';
import { createHubWeaponRackRig } from '../../../src/game/view/level/hubWeaponRack';
import { createGalleryOpticView } from '../../../src/game/view/zones/galleryOpticView';

test.each([
  ['Outpost I', createHubLandmarksRig, 8],
  ['Outpost II', createFoundryHubLandmarksRig, 2],
  ['weapon rack', createHubWeaponRackRig, 3],
  ['laser gallery', () => createGalleryOpticView(), 1],
] as const)('%s frees every instance buffer', (_name, make, atLeast) => {
  const rig = make();
  const live = new Set<THREE.InstancedMesh>();
  rig.group.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    live.add(o);
    o.addEventListener('dispose', () => live.delete(o));
  });
  expect(live.size).toBeGreaterThanOrEqual(atLeast);
  rig.dispose();
  expect([...live].map((m) => m.name)).toEqual([]);
});
