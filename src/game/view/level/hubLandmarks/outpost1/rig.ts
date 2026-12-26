/** Rig of Outpost I: builds the parts, keeps the clock, disposes everything. */

import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../../engine/freezeStatic';
import { createBuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { sanitizeDt } from '../numbers';
import { HUB_ROTUNDA_CELL } from '../outpost1.data';
import type { HubLandmarksRig } from '../types';
import { buildCeilingBaffles } from './ceilingBaffles';
import { buildConduits } from './conduits';
import { buildDiorama } from './diorama';
import { buildLightboxes } from './lightboxes';
import { buildWeather } from './weather';

/**
 * Creates the Outpost-04 spatial landmarks, color-coded conduit wayfinding strips,
 * stenciled zone markers, overhead industrial lightboxes, watertight black ceiling baffles,
 * atmospheric skylight/steam micro-details, and central Sector 01 Tactical Hologram Diorama.
 */
export function createHubLandmarksRig(parent?: THREE.Object3D): HubLandmarksRig {
  const group = new THREE.Group();
  group.name = 'outpost04_hub_landmarks';
  if (parent) parent.add(group);

  const kit = createBuildKit();
  const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);
  // The order below is the draw order of see-through parts at equal depth.
  const { conduitsMesh, zoneMarkersMesh } = buildConduits(kit, rotundaWorld);
  const { lightboxHousingMesh, lightboxTubeMesh, syncFlicker } = buildLightboxes(kit, rotundaWorld);
  const ceilingBafflesMesh = buildCeilingBaffles(kit);
  const diorama = buildDiorama(kit, rotundaWorld);
  const {
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaWingNodesMesh,
    dioramaBossCoreMesh,
  } = diorama;
  const { skylightRainMesh, steamVentsMesh } = buildWeather(kit, rotundaWorld);

  group.add(
    conduitsMesh,
    zoneMarkersMesh,
    lightboxHousingMesh,
    lightboxTubeMesh,
    ceilingBafflesMesh,
    dioramaGroup,
    skylightRainMesh,
    steamVentsMesh,
  );

  kit.instancesUnder(group);
  kit.bag.onDispose(() => {
    group.removeFromParent();
    group.clear();
    dioramaGroup.clear();
  });

  let elapsedS = 0;
  let disposed = false;

  const syncDiorama = (
    wingsCleared: number,
    bossDefeated: boolean,
    dtS: number,
    reduceFlashing = false,
  ): void => {
    if (disposed) return;

    const dt = sanitizeDt(dtS);
    elapsedS += dt;
    kit.uTime.value = elapsedS;
    kit.uGlowTime.value = reduceFlashing ? 0 : elapsedS;

    diorama.syncState(wingsCleared, bossDefeated);
    syncFlicker(elapsedS, reduceFlashing);
    diorama.turn(elapsedS, dt, Boolean(bossDefeated));
  };

  // Initialize default state once so buffers and metadata are coherent immediately on creation.
  syncDiorama(0, false, 0);

  // Mark animated hologram meshes dynamic before freezing all static hub landmark nodes.
  dioramaHologramMesh.userData.dynamicMatrix = true;
  dioramaWingNodesMesh.userData.dynamicMatrix = true;
  dioramaBossCoreMesh.userData.dynamicMatrix = true;
  freezeStaticSubtree(group);

  const drawCallEstimate = (): number => {
    if (disposed) return 0;
    let calls = 0;
    group.traverse((obj) => {
      if (!obj.visible) return;
      if (obj instanceof THREE.InstancedMesh) {
        if (obj.count > 0) calls += 1;
      } else if (obj instanceof THREE.Mesh) {
        calls += 1;
      }
    });
    return calls;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    kit.disposeTracked();
  };

  return {
    group,
    conduitsMesh,
    zoneMarkersMesh,
    lightboxHousingMesh,
    lightboxTubeMesh,
    ceilingBafflesMesh,
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaWingNodesMesh,
    dioramaBossCoreMesh,
    skylightRainMesh,
    steamVentsMesh,
    syncDiorama,
    dispose,
    drawCallEstimate,
  };
}
