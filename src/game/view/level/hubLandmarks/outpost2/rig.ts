/** Rig of Outpost II: builds the parts, keeps the clock, disposes everything. */

import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../../engine/freezeStatic';
import { createBuildKit } from '../buildKit';
import { sanitizeDt } from '../numbers';
import type { FoundryHubLandmarksRig } from '../types';
import { buildFoundryConduits } from './conduits';
import { buildFoundryDiorama } from './diorama';
import { buildDistributor } from './distributor';

/**
 * Creates the Outpost II (`hub_foundry`) spatial diorama & wayfinding conduit strips
 * displaying the 3 Sector II Foundry zones (`sodium_lightbox`, `ferrofluid_forge`, `amber_dew`)
 * and `cobalt_leviathan` capstone status without disturbing Outpost-04 (`projection_sanctuary`).
 */
export function createFoundryHubLandmarksRig(parent?: THREE.Object3D): FoundryHubLandmarksRig {
  const group = new THREE.Group();
  group.name = 'outpost02_hub_landmarks';
  if (parent) parent.add(group);

  const kit = createBuildKit();
  // The order below is the draw order of see-through parts at equal depth.
  const conduitsMesh = buildFoundryConduits(kit);
  const diorama = buildFoundryDiorama(kit);
  const { dioramaGroup, dioramaPedestalMesh, dioramaHologramMesh } = diorama;
  const { dioramaZoneNodesMesh, dioramaCapstoneCoreMesh } = diorama;
  group.add(conduitsMesh, buildDistributor(kit), dioramaGroup);

  kit.instancesUnder(group);
  kit.track({ dispose: diorama.disposeHologram });
  kit.bag.onDispose(() => {
    group.removeFromParent();
    group.clear();
    dioramaGroup.clear();
  });

  let elapsedS = 0;
  let disposed = false;

  const syncDiorama = (
    zonesCleared: number,
    capstoneDefeated: boolean,
    dtS: number,
    reduceFlashing = false,
  ): void => {
    if (disposed) return;
    const dt = sanitizeDt(dtS);
    elapsedS += dt;
    kit.uGlowTime.value = reduceFlashing ? 0 : elapsedS;
    diorama.sync(zonesCleared, capstoneDefeated, elapsedS, dt);
  };

  syncDiorama(0, false, 0);

  // Mark animated foundry hologram meshes dynamic before freezing all static landmark nodes.
  dioramaHologramMesh.userData.dynamicMatrix = true;
  dioramaZoneNodesMesh.userData.dynamicMatrix = true;
  dioramaCapstoneCoreMesh.userData.dynamicMatrix = true;
  freezeStaticSubtree(group);

  return {
    ready: diorama.ready,
    group,
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaZoneNodesMesh,
    dioramaCapstoneCoreMesh,
    syncDiorama,
    dispose() {
      if (disposed) return;
      disposed = true;
      kit.disposeTracked();
    },
  };
}
