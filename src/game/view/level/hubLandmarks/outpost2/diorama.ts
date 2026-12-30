import { castModel } from '../../../actors/foundry';
import { volume } from '../../../atmosphere';
/** Foundry hologram of Outpost II: pedestal, hologram, zone nodes and capstone core. */

import * as THREE from 'three/webgpu';
import { createTerminalHologramMaterial } from '../../../../../engine/materials';
import { mountDevices, waitingDevice } from '../../devices/deviceModels';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { SECTOR_02_DIORAMA_ZONES, SECTOR_02_ZONE_COUNT } from '../outpost2.data';

const { attribute, mix, sin, uniform, uv, vec3, vec4 } = THREE.TSL;

const FOUNDRY_ZONE_NODE_UNLIT = new THREE.Color(0x4a2a14);
const FOUNDRY_CAPSTONE_THREAT = new THREE.Color(0xff5a1f);
const FOUNDRY_CAPSTONE_CLEARED = new THREE.Color(0x18e0d0);

export function buildFoundryDiorama({
  bag,
  trackGeo,
  trackMat,
  uGlowTime,
  mat4,
  quat,
  pos,
  scl,
  scratchColor,
}: BuildKit) {
  const uCapstoneDefeated = uniform(0);

  // Place diorama on open floor north of central spine (~6.2m from spawn at (6,15))
  const dioramaWorld = cellToWorld(12.5, 13.0);

  const dioramaGroup = new THREE.Group();
  dioramaGroup.name = 'hub2_foundry_diorama';
  dioramaGroup.position.set(dioramaWorld.x, 0, dioramaWorld.z);

  const waiting = waitingDevice(bag);
  const dioramaPedestalMesh = new THREE.Mesh(waiting.geometry, waiting.material);
  dioramaPedestalMesh.name = 'hub2_diorama_pedestal';
  dioramaPedestalMesh.visible = false;
  dioramaPedestalMesh.receiveShadow = true;
  let gone = false;
  bag.onDispose(() => {
    gone = true;
  });
  const ready = mountDevices(
    'foundry',
    'hub_foundry',
    () => gone,
    (devices) => {
      dioramaPedestalMesh.geometry = trackGeo(devices.model('projector'));
      dioramaPedestalMesh.material = trackMat(devices.material);
      dioramaPedestalMesh.visible = true;
    },
  );

  const holoMat = createTerminalHologramMaterial({
    accentHex: 0xffb347,
    secondaryHex: 0x18e0d0,
    baseOpacity: 0.78,
    name: 'hub2_diorama_hologram_mat',
  });

  const holoGeo = trackGeo(volume('echo').scale(1, 0.74, 1));
  const dioramaHologramMesh = new THREE.Mesh(holoGeo, holoMat.material);
  dioramaHologramMesh.name = 'hub2_diorama_hologram';
  dioramaHologramMesh.position.set(0, 1.14, 0);
  dioramaHologramMesh.renderOrder = 3;

  // 3 Sector 2 Zone Nodes (Sodium Lightbox, Ferrofluid Forge, Amber Dew)
  const zoneNodeGeo = trackGeo(castModel('d5_zoneNode'));
  const zoneActiveAttr = new THREE.InstancedBufferAttribute(
    new Float32Array(SECTOR_02_ZONE_COUNT).fill(0.24),
    1,
  );
  const zoneColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(SECTOR_02_ZONE_COUNT * 3), 3);
  zoneNodeGeo.setAttribute('aZoneActive', zoneActiveAttr);
  zoneNodeGeo.setAttribute('aZoneColor', zoneColorAttr);

  const aZoneActive = attribute('aZoneActive', 'float');
  const aZoneColor = attribute('aZoneColor', 'vec3');
  const zonePulse = sin(uGlowTime.mul(3.2).add(uv().y.mul(6.28318)))
    .mul(0.18)
    .add(0.82);
  const zoneNodeMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  zoneNodeMat.name = 'hub2_diorama_zone_nodes_mat';
  zoneNodeMat.colorNode = vec4(
    aZoneColor.mul(aZoneActive).mul(zonePulse).mul(1.2),
    aZoneActive.clamp(0.22, 1),
  );

  const dioramaZoneNodesMesh = new THREE.InstancedMesh(zoneNodeGeo, zoneNodeMat, SECTOR_02_ZONE_COUNT);
  dioramaZoneNodesMesh.name = 'hub2_diorama_zone_nodes';
  dioramaZoneNodesMesh.renderOrder = 4;
  dioramaZoneNodesMesh.userData.zoneIds = SECTOR_02_DIORAMA_ZONES.map((z) => z.id);
  dioramaZoneNodesMesh.userData.zoneLabels = SECTOR_02_DIORAMA_ZONES.map((z) => z.label);

  quat.identity();
  scl.set(1, 1, 1);
  for (let i = 0; i < SECTOR_02_ZONE_COUNT; i++) {
    const angle = (i / SECTOR_02_ZONE_COUNT) * Math.PI * 2;
    pos.set(Math.cos(angle) * 0.58, 1.12, Math.sin(angle) * 0.58);
    mat4.compose(pos, quat, scl);
    dioramaZoneNodesMesh.setMatrixAt(i, mat4);
    dioramaZoneNodesMesh.setColorAt(i, FOUNDRY_ZONE_NODE_UNLIT);
    zoneColorAttr.setXYZ(i, FOUNDRY_ZONE_NODE_UNLIT.r, FOUNDRY_ZONE_NODE_UNLIT.g, FOUNDRY_ZONE_NODE_UNLIT.b);
  }
  dioramaZoneNodesMesh.instanceMatrix.needsUpdate = true;
  if (dioramaZoneNodesMesh.instanceColor) dioramaZoneNodesMesh.instanceColor.needsUpdate = true;
  dioramaZoneNodesMesh.computeBoundingSphere();

  // Capstone Boss Core (Cobalt Leviathan)
  const coreGeo = trackGeo(castModel('d5_core'));
  const coreScan = sin(uv().y.mul(22.0).add(uGlowTime.mul(5.0)))
    .mul(0.25)
    .add(0.85);
  const coreColor = mix(
    vec3(FOUNDRY_CAPSTONE_THREAT.r, FOUNDRY_CAPSTONE_THREAT.g, FOUNDRY_CAPSTONE_THREAT.b),
    vec3(FOUNDRY_CAPSTONE_CLEARED.r, FOUNDRY_CAPSTONE_CLEARED.g, FOUNDRY_CAPSTONE_CLEARED.b),
    uCapstoneDefeated,
  );
  const coreMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      color: FOUNDRY_CAPSTONE_THREAT.getHex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  coreMat.name = 'hub2_diorama_capstone_core_mat';
  coreMat.colorNode = vec4(coreColor.mul(coreScan).mul(1.2), 0.9);

  const dioramaCapstoneCoreMesh = new THREE.Mesh(coreGeo, coreMat);
  dioramaCapstoneCoreMesh.name = 'hub2_diorama_capstone_core';
  dioramaCapstoneCoreMesh.position.set(0, 1.2, 0);
  dioramaCapstoneCoreMesh.renderOrder = 4;

  dioramaGroup.add(dioramaPedestalMesh, dioramaHologramMesh, dioramaZoneNodesMesh, dioramaCapstoneCoreMesh);

  let lastZonesCleared = -1;
  let lastCapstoneDefeated: boolean | null = null;

  /** Shows the cleared zones and the capstone, and turns the parts. */
  const sync = (zonesCleared: number, capstoneDefeated: boolean, elapsedS: number, dt: number): void => {
    holoMat.update(uGlowTime.value, capstoneDefeated ? 1.15 : 0.95);

    const clamped = Number.isFinite(zonesCleared)
      ? Math.max(0, Math.min(SECTOR_02_ZONE_COUNT, Math.floor(zonesCleared)))
      : 0;
    const defeated = Boolean(capstoneDefeated);

    if (clamped !== lastZonesCleared) {
      for (let i = 0; i < SECTOR_02_ZONE_COUNT; i++) {
        const spec = SECTOR_02_DIORAMA_ZONES[i];
        const isLit = i < clamped;
        if (isLit && spec) {
          scratchColor.setHex(spec.accentColor);
        } else {
          scratchColor.copy(FOUNDRY_ZONE_NODE_UNLIT);
        }
        dioramaZoneNodesMesh.setColorAt(i, scratchColor);
        zoneColorAttr.setXYZ(i, scratchColor.r, scratchColor.g, scratchColor.b);
        zoneActiveAttr.setX(i, isLit ? 1.0 : 0.24);
      }
      if (dioramaZoneNodesMesh.instanceColor) {
        dioramaZoneNodesMesh.instanceColor.needsUpdate = true;
      }
      zoneColorAttr.needsUpdate = true;
      zoneActiveAttr.needsUpdate = true;
      lastZonesCleared = clamped;
    }

    if (defeated !== lastCapstoneDefeated) {
      uCapstoneDefeated.value = defeated ? 1 : 0;
      coreMat.color.copy(defeated ? FOUNDRY_CAPSTONE_CLEARED : FOUNDRY_CAPSTONE_THREAT);
      lastCapstoneDefeated = defeated;
    }

    dioramaGroup.userData.zonesCleared = clamped;
    dioramaGroup.userData.capstoneDefeated = defeated;
    dioramaZoneNodesMesh.userData.litCount = clamped;
    dioramaCapstoneCoreMesh.userData.capstoneDefeated = defeated;

    dioramaHologramMesh.rotation.y += dt * 0.32;
    dioramaZoneNodesMesh.rotation.y -= dt * 0.25;
    dioramaCapstoneCoreMesh.rotation.y += dt * (defeated ? 0.5 : 1.45);
    dioramaCapstoneCoreMesh.position.y = 1.2 + Math.sin(elapsedS * (defeated ? 1.8 : 4.2)) * 0.04;
  };

  return {
    ready,
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaZoneNodesMesh,
    dioramaCapstoneCoreMesh,
    sync,
    disposeHologram: () => holoMat.dispose(),
  };
}
