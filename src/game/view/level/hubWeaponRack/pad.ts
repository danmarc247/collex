/** Rig inspection pad on the floor: plate, glowing disc, corner beacons and who stands on it. */

import { atan, color, float, fract, length, mix, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { RackBuildKit } from './buildKit';
import {
  HUB_WEAPON_COLORS,
  RIG_INSPECTION_PAD_POSITION,
  RIG_INSPECTION_PAD_PROXIMITY_RADIUS,
  RIG_INSPECTION_PAD_RADIUS,
} from './layout.data';
import type { PlayerPosLike } from './types';

/** True inside the pad radius. */
export function isPlayerOnPad(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const dx = x - RIG_INSPECTION_PAD_POSITION.x;
  const dz = z - RIG_INSPECTION_PAD_POSITION.z;
  return dx * dx + dz * dz <= RIG_INSPECTION_PAD_RADIUS * RIG_INSPECTION_PAD_RADIUS;
}

export function buildPad(
  { trackGeo, trackMat }: RackBuildKit,
  group: THREE.Group,
  frameMat: THREE.MeshStandardNodeMaterial,
) {
  const padGroup = new THREE.Group();
  padGroup.name = 'hub_rig_inspection_pad';
  padGroup.position.set(
    RIG_INSPECTION_PAD_POSITION.x,
    RIG_INSPECTION_PAD_POSITION.y,
    RIG_INSPECTION_PAD_POSITION.z,
  );
  group.add(padGroup);

  const bezelGeo = trackGeo('pad_bezel_geo', new THREE.CylinderGeometry(1.18, 1.24, 0.03, 24));
  const bezelMesh = new THREE.Mesh(bezelGeo, frameMat);
  bezelMesh.name = 'pad_bezel';
  bezelMesh.position.set(0, 0.015, 0);
  bezelMesh.receiveShadow = true;
  padGroup.add(bezelMesh);

  const plateMat = trackMat(
    'hub_pad_inner_plate',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.rubber,
      roughness: 0.78,
      metalness: 0.25,
    }),
  );
  const plateGeo = trackGeo('pad_inner_plate_geo', new THREE.CylinderGeometry(0.96, 0.96, 0.02, 24));
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.name = 'pad_inner_plate';
  plateMesh.position.set(0, 0.018, 0);
  plateMesh.receiveShadow = true;
  padGroup.add(plateMesh);

  const uPadPulse = uniform(0.5);
  const uPadProximity = uniform(0);
  const uPadOn = uniform(0);

  const padDiscMat = trackMat(
    'hub_pad_tsl_disc',
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const p = uv().sub(0.5).mul(2);
  const r = length(p);
  const ang = atan(p.y, p.x);

  const outerRing = smoothstep(0.06, 0.015, r.sub(0.86).abs());
  const midRing = smoothstep(0.045, 0.012, r.sub(0.6).abs());
  const innerCore = smoothstep(0.38, 0.04, r).mul(0.45);
  const tickMask = smoothstep(
    0.35,
    0.55,
    fract(
      ang
        .div(Math.PI * 2)
        .mul(16)
        .add(uPadPulse.mul(0.25)),
    ),
  );
  const tickRing = smoothstep(0.05, 0.015, r.sub(0.73).abs()).mul(tickMask);

  const padIdleVec = vec3(0.094, 0.878, 0.816); // #18e0d0 industrial cyan
  const padActiveVec = vec3(1.0, 0.702, 0.278); // #ffb347 sodium gold
  const padColor = mix(padIdleVec, padActiveVec, uPadProximity.mul(0.78).add(uPadOn.mul(0.22)));

  const pulseGain = float(0.75).add(uPadPulse.mul(0.25)).add(uPadProximity.mul(0.65)).add(uPadOn.mul(0.45));
  const discAlpha = outerRing.mul(0.95).add(midRing.mul(0.75)).add(tickRing.mul(0.65)).add(innerCore);
  const radialFade = smoothstep(1.02, 0.88, r);
  const finalAlpha = discAlpha
    .mul(radialFade)
    .mul(float(0.55).add(uPadProximity.mul(0.45)))
    .clamp(0, 1);

  padDiscMat.colorNode = vec4(padColor.mul(pulseGain), finalAlpha);

  const padDiscGeo = trackGeo('pad_disc_geo', new THREE.PlaneGeometry(2.36, 2.36));
  padDiscGeo.rotateX(-Math.PI / 2);
  const padDiscMesh = new THREE.Mesh(padDiscGeo, padDiscMat);
  padDiscMesh.name = 'pad_glow_disc';
  padDiscMesh.position.set(0, 0.032, 0);
  padDiscMesh.renderOrder = 3;
  padGroup.add(padDiscMesh);

  // 4 corner perimeter emitter beacons (1 InstancedMesh)
  const beaconMat = trackMat('hub_pad_corner_beacons', new THREE.MeshStandardNodeMaterial());
  const beaconColor = mix(color(HUB_WEAPON_COLORS.cyan), color(HUB_WEAPON_COLORS.sodium), uPadProximity);
  beaconMat.colorNode = beaconColor;
  beaconMat.roughnessNode = float(0.25);
  beaconMat.metalnessNode = float(0.3);
  beaconMat.emissiveNode = beaconColor.mul(float(0.65).add(uPadPulse.mul(0.35)).add(uPadProximity.mul(1.2)));

  const beaconGeo = trackGeo('pad_beacon_geo', new THREE.CylinderGeometry(0.045, 0.055, 0.08, 8));
  const padBeaconMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, 4);
  padBeaconMesh.name = 'pad_corner_beacons';
  const tempMat4 = new THREE.Matrix4();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    tempMat4.makeTranslation(Math.cos(a) * 1.12, 0.05, Math.sin(a) * 1.12);
    padBeaconMesh.setMatrixAt(i, tempMat4);
  }
  padBeaconMesh.instanceMatrix.needsUpdate = true;
  padGroup.add(padBeaconMesh);

  let playerOnPad = false;

  /** Lights the pad up as the player comes near. */
  const track = (playerPos: PlayerPosLike | null | undefined): void => {
    let onPad = false;
    let proximity = 0;
    if (playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.z)) {
      const dx = playerPos.x - RIG_INSPECTION_PAD_POSITION.x;
      const dz = playerPos.z - RIG_INSPECTION_PAD_POSITION.z;
      const distSq = dx * dx + dz * dz;
      const padRSq = RIG_INSPECTION_PAD_RADIUS * RIG_INSPECTION_PAD_RADIUS;
      const proxRSq = RIG_INSPECTION_PAD_PROXIMITY_RADIUS * RIG_INSPECTION_PAD_PROXIMITY_RADIUS;
      if (distSq <= padRSq) {
        onPad = true;
        proximity = 1;
      } else if (distSq < proxRSq) {
        const dist = Math.sqrt(distSq);
        const span = RIG_INSPECTION_PAD_PROXIMITY_RADIUS - RIG_INSPECTION_PAD_RADIUS;
        const t = span > 0 ? 1 - (dist - RIG_INSPECTION_PAD_RADIUS) / span : 0;
        proximity = 0.55 * t * t * (3 - 2 * t);
      }
    }

    playerOnPad = onPad;
    uPadOn.value = onPad ? 1 : 0;
    uPadProximity.value = proximity;
  };

  return {
    padGroup,
    padDiscMesh,
    padBeaconMesh,
    uPadPulse,
    track,
    isPlayerHighlighted: () => playerOnPad || uPadProximity.value > 0,
    forgetPlayer: () => {
      playerOnPad = false;
    },
  };
}
