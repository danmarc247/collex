import { castModel } from '../../../actors/foundry';
import { volume } from '../../../atmosphere';
/** Sector 01 tactical hologram in the rotunda: pedestal, hologram, zone nodes and boss core. */

import * as THREE from 'three/webgpu';
import { ZONE_PALETTES } from '../../harmony/zonePalettes';
import type { BuildKit } from '../buildKit';
import { createKitMetal } from '../kitMetal';
import { clampWingsCleared } from '../numbers';
import {
  HUB_CONDUIT_COLORS,
  HUB_DIORAMA_WORLD_OFFSET,
  SECTOR_01_DIORAMA_ZONES,
  SECTOR_01_WING_COUNT,
} from '../outpost1.data';

const { attribute, fract, mix, sin, smoothstep, step, uniform, uv, vec3, vec4 } = THREE.TSL;

/** Pre-allocated diorama palette colors (zero per-frame allocations in `syncDiorama`). */
const COLOR_WING_LIT = new THREE.Color(HUB_CONDUIT_COLORS.warpGate);
const COLOR_WING_UNLIT = new THREE.Color(0x3a1420);
const COLOR_BOSS_THREAT = new THREE.Color(HUB_CONDUIT_COLORS.provingBay);
const COLOR_BOSS_NEUTRALIZED = new THREE.Color(HUB_CONDUIT_COLORS.warpGate);

export function buildDiorama(
  { trackGeo, trackMat, uGlowTime, mat4, quat, pos, scl }: BuildKit,
  rotundaWorld: { x: number; z: number },
) {
  const uBossDefeated = uniform(0);

  const dioramaGroup = new THREE.Group();
  dioramaGroup.name = 'hub_tactical_diorama';
  dioramaGroup.position.set(
    rotundaWorld.x + HUB_DIORAMA_WORLD_OFFSET.x,
    0,
    rotundaWorld.z + HUB_DIORAMA_WORLD_OFFSET.z,
  );

  const pedestalGeo = trackGeo(castModel('d4_pedestal'));
  const pedestalMat = trackMat(createKitMetal('hub_diorama_pedestal_mat'));
  // What glows on it has the light of this outpost.
  const paint = pedestalGeo.getAttribute('color');
  const glow = pedestalGeo.getAttribute('glow');
  const lamp = new THREE.Color(ZONE_PALETTES.projection_sanctuary.light);
  for (let i = 0; i < paint.count; i++) if (glow.getX(i) > 0) paint.setXYZ(i, lamp.r, lamp.g, lamp.b);
  const dioramaPedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
  dioramaPedestalMesh.name = 'hub_diorama_pedestal';
  dioramaPedestalMesh.position.set(0, 0.31, 0);
  dioramaPedestalMesh.castShadow = false;
  dioramaPedestalMesh.receiveShadow = true;

  // Hologram shell with lightweight TSL wireframe grid & scanline shader
  const holoGeo = trackGeo(volume('memory').scale(1, 0.72, 1));
  const holoUv = uv();
  const wireX = step(0.88, fract(holoUv.x.mul(18.0)));
  const wireY = step(0.84, fract(holoUv.y.mul(6.0)));
  const wireframeMask = wireX.max(wireY);
  const scanline = sin(holoUv.y.mul(44.0).sub(uGlowTime.mul(4.8)))
    .mul(0.5)
    .add(0.5);
  const edgeFade = smoothstep(0.0, 0.18, holoUv.y).mul(smoothstep(0.82, 1.0, holoUv.y).oneMinus());
  const holoThreat = vec3(0.82, 0.07, 0.25);
  const holoCleared = vec3(0.09, 0.88, 0.82);
  const holoTint = mix(holoThreat, holoCleared, uBossDefeated);
  const holoAlpha = wireframeMask.mul(0.52).add(scanline.mul(0.24)).mul(edgeFade);

  const holoMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  holoMat.name = 'hub_diorama_hologram_mat';
  holoMat.colorNode = vec4(holoTint.mul(0.95), holoAlpha.clamp(0, 0.72));

  const dioramaHologramMesh = new THREE.Mesh(holoGeo, holoMat);
  dioramaHologramMesh.name = 'hub_diorama_hologram';
  dioramaHologramMesh.position.set(0, 1.12, 0);
  dioramaHologramMesh.renderOrder = 3;

  // 3 Canonical Sector 1 Zone Nodes (1 InstancedMesh draw call)
  const wingNodeGeo = trackGeo(castModel('d4_wingNode'));
  const wingActiveAttr = new THREE.InstancedBufferAttribute(
    new Float32Array(SECTOR_01_WING_COUNT).fill(0.18),
    1,
  );
  const wingColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(SECTOR_01_WING_COUNT * 3), 3);
  wingNodeGeo.setAttribute('aNodeActive', wingActiveAttr);
  wingNodeGeo.setAttribute('aNodeColor', wingColorAttr);

  const aNodeActive = attribute('aNodeActive', 'float');
  const aNodeColor = attribute('aNodeColor', 'vec3');
  const nodePulse = sin(uGlowTime.mul(3.5).add(uv().y.mul(6.28318)))
    .mul(0.18)
    .add(0.82);

  const wingNodeMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  wingNodeMat.name = 'hub_diorama_wing_nodes_mat';
  wingNodeMat.colorNode = vec4(
    aNodeColor.mul(aNodeActive).mul(nodePulse).mul(1.15),
    aNodeActive.clamp(0.18, 1),
  );

  const dioramaWingNodesMesh = new THREE.InstancedMesh(wingNodeGeo, wingNodeMat, SECTOR_01_WING_COUNT);
  dioramaWingNodesMesh.name = 'hub_diorama_wing_nodes';
  dioramaWingNodesMesh.renderOrder = 4;
  dioramaWingNodesMesh.userData.zoneIds = SECTOR_01_DIORAMA_ZONES.map((z) => z.id);
  dioramaWingNodesMesh.userData.zoneLabels = SECTOR_01_DIORAMA_ZONES.map((z) => z.label);

  quat.identity();
  scl.set(1, 1, 1);
  for (let i = 0; i < SECTOR_01_WING_COUNT; i++) {
    const angle = (i / SECTOR_01_WING_COUNT) * Math.PI * 2;
    pos.set(Math.cos(angle) * 0.62, 1.1, Math.sin(angle) * 0.62);
    mat4.compose(pos, quat, scl);
    dioramaWingNodesMesh.setMatrixAt(i, mat4);
    // Pre-initialize instanceColor buffer so subsequent setColorAt calls allocate zero memory.
    dioramaWingNodesMesh.setColorAt(i, COLOR_WING_UNLIT);
    wingColorAttr.setXYZ(i, COLOR_WING_UNLIT.r, COLOR_WING_UNLIT.g, COLOR_WING_UNLIT.b);
    wingActiveAttr.setX(i, 0.18);
  }
  dioramaWingNodesMesh.instanceMatrix.needsUpdate = true;
  if (dioramaWingNodesMesh.instanceColor) dioramaWingNodesMesh.instanceColor.needsUpdate = true;
  dioramaWingNodesMesh.computeBoundingSphere();

  // Boss Threat Core Indicator (1 Mesh draw call)
  const bossCoreGeo = trackGeo(castModel('d4_bossCore'));
  const bossScan = sin(uv().y.mul(22.0).add(uGlowTime.mul(5.2)))
    .mul(0.25)
    .add(0.85);
  const bossCoreColor = mix(
    vec3(COLOR_BOSS_THREAT.r, COLOR_BOSS_THREAT.g, COLOR_BOSS_THREAT.b),
    vec3(COLOR_BOSS_NEUTRALIZED.r, COLOR_BOSS_NEUTRALIZED.g, COLOR_BOSS_NEUTRALIZED.b),
    uBossDefeated,
  );
  const bossCoreMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      color: COLOR_BOSS_THREAT.getHex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  bossCoreMat.name = 'hub_diorama_boss_core_mat';
  bossCoreMat.colorNode = vec4(bossCoreColor.mul(bossScan).mul(1.2), 0.88);

  const dioramaBossCoreMesh = new THREE.Mesh(bossCoreGeo, bossCoreMat);
  dioramaBossCoreMesh.name = 'hub_diorama_boss_core';
  dioramaBossCoreMesh.position.set(0, 1.18, 0);
  dioramaBossCoreMesh.renderOrder = 4;

  dioramaGroup.add(dioramaPedestalMesh, dioramaHologramMesh, dioramaWingNodesMesh, dioramaBossCoreMesh);

  // Primitives only: no allocations per frame.
  let lastWingsCleared = -1;
  let lastBossDefeated: boolean | null = null;

  /** Lights the cleared zones and shows the state of the boss. */
  const syncState = (wingsCleared: number, bossDefeated: boolean): void => {
    const clampedWings = clampWingsCleared(wingsCleared);
    const defeated = Boolean(bossDefeated);

    if (clampedWings !== lastWingsCleared) {
      for (let i = 0; i < SECTOR_01_WING_COUNT; i++) {
        const isLit = i < clampedWings;
        const c = isLit ? COLOR_WING_LIT : COLOR_WING_UNLIT;
        dioramaWingNodesMesh.setColorAt(i, c);
        wingColorAttr.setXYZ(i, c.r, c.g, c.b);
        wingActiveAttr.setX(i, isLit ? 1.0 : 0.18);
      }
      if (dioramaWingNodesMesh.instanceColor) {
        dioramaWingNodesMesh.instanceColor.needsUpdate = true;
      }
      wingColorAttr.needsUpdate = true;
      wingActiveAttr.needsUpdate = true;
      lastWingsCleared = clampedWings;
    }

    if (defeated !== lastBossDefeated) {
      uBossDefeated.value = defeated ? 1 : 0;
      bossCoreMat.color.copy(defeated ? COLOR_BOSS_NEUTRALIZED : COLOR_BOSS_THREAT);
      lastBossDefeated = defeated;
    }

    // Read-only metadata mirror for diagnostics/tests
    dioramaGroup.userData.wingsCleared = clampedWings;
    dioramaGroup.userData.zonesCleared = clampedWings;
    dioramaGroup.userData.bossDefeated = defeated;
    dioramaWingNodesMesh.userData.litCount = clampedWings;
    dioramaBossCoreMesh.userData.bossDefeated = defeated;
  };

  /** Turns the hologram and moves the core up and down. */
  const turn = (elapsedS: number, dt: number, defeated: boolean): void => {
    dioramaHologramMesh.rotation.y += dt * 0.35;
    dioramaWingNodesMesh.rotation.y -= dt * 0.22;
    dioramaBossCoreMesh.rotation.y += dt * (defeated ? 0.45 : 1.4);
    dioramaBossCoreMesh.position.y = 1.18 + Math.sin(elapsedS * (defeated ? 1.6 : 4.2)) * 0.04;
  };

  return {
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaWingNodesMesh,
    dioramaBossCoreMesh,
    syncState,
    turn,
  };
}
