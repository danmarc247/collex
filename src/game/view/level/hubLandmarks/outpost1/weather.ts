/** Rain under the skylight and steam vents, one instanced draw call each. */

import * as THREE from 'three/webgpu';
import { screenPlate } from '../../../atmosphere';
import { viewRng } from '../../rng';
import type { BuildKit } from '../buildKit';
import { HUB_SPAWN_SIGHTLINE_CLEARANCE_M, SKYLIGHT_RAIN_COUNT, STEAM_VENT_COUNT } from '../outpost1.data';

const { attribute, float, fract, positionLocal, sin, vec3, vec4 } = THREE.TSL;

export function buildWeather(
  { trackGeo, trackMat, uTime, mat4, quat, pos, scl, up }: BuildKit,
  rotundaWorld: { x: number; z: number },
) {
  const rng = viewRng(0x04015a4c);

  const rainGeo = trackGeo(screenPlate(0.018, 0.56));
  const rainSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(SKYLIGHT_RAIN_COUNT), 1);
  rainGeo.setAttribute('aRainSeed', rainSeedAttr);
  const aRainSeed = attribute('aRainSeed', 'float');
  const rainFall = fract(aRainSeed.add(uTime.mul(1.65)));
  const rainAlpha = sin(rainFall.mul(Math.PI)).mul(0.32);

  const rainMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  rainMat.name = 'hub_skylight_rain_mat';
  rainMat.positionNode = positionLocal.add(vec3(0, float(1).sub(rainFall).mul(4.5), 0));
  rainMat.colorNode = vec4(vec3(0.62, 0.71, 0.8), rainAlpha);

  const skylightRainMesh = new THREE.InstancedMesh(rainGeo, rainMat, SKYLIGHT_RAIN_COUNT);
  skylightRainMesh.name = 'hub_skylight_rain';
  skylightRainMesh.renderOrder = 3;

  scl.set(1, 1, 1);
  for (let i = 0; i < SKYLIGHT_RAIN_COUNT; i++) {
    let theta = rng() * Math.PI * 2;
    const radius = HUB_SPAWN_SIGHTLINE_CLEARANCE_M + rng() * 2.6;
    // Keep the immediate SE camera-to-spawn sightline corridor clear of vertical rain streaks.
    if (theta > 0.45 && theta < 1.12 && radius < 2.8) {
      theta += Math.PI;
    }
    quat.setFromAxisAngle(up, rng() * Math.PI);
    pos.set(
      rotundaWorld.x + Math.cos(theta) * radius,
      0.4 + rng() * 1.6,
      rotundaWorld.z + Math.sin(theta) * radius,
    );
    mat4.compose(pos, quat, scl);
    skylightRainMesh.setMatrixAt(i, mat4);
    rainSeedAttr.setX(i, rng());
  }
  skylightRainMesh.instanceMatrix.needsUpdate = true;
  skylightRainMesh.computeBoundingSphere();

  const steamGeo = trackGeo(screenPlate(0.55, 0.55));
  const steamSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(STEAM_VENT_COUNT), 1);
  steamGeo.setAttribute('aSteamSeed', steamSeedAttr);
  const aSteamSeed = attribute('aSteamSeed', 'float');
  const steamPhase = fract(aSteamSeed.add(uTime.mul(0.28)));
  const steamAlpha = sin(steamPhase.mul(Math.PI)).mul(0.18);

  const steamMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  steamMat.name = 'hub_steam_vents_mat';
  steamMat.positionNode = positionLocal.add(vec3(0, steamPhase.mul(1.8), 0));
  steamMat.colorNode = vec4(vec3(0.35, 0.42, 0.5), steamAlpha);

  const steamVentsMesh = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_VENT_COUNT);
  steamVentsMesh.name = 'hub_steam_vents';
  steamVentsMesh.renderOrder = 3;

  for (let i = 0; i < STEAM_VENT_COUNT; i++) {
    const theta = (i / STEAM_VENT_COUNT) * Math.PI * 2;
    const radius = 3.2 + rng() * 2.2;
    quat.setFromAxisAngle(up, theta);
    pos.set(rotundaWorld.x + Math.cos(theta) * radius, 0.15, rotundaWorld.z + Math.sin(theta) * radius);
    mat4.compose(pos, quat, scl);
    steamVentsMesh.setMatrixAt(i, mat4);
    steamSeedAttr.setX(i, rng());
  }
  steamVentsMesh.instanceMatrix.needsUpdate = true;
  steamVentsMesh.computeBoundingSphere();

  return { skylightRainMesh, steamVentsMesh };
}
