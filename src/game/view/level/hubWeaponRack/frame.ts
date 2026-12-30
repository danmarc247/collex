/** Steel frame of the rack (with pad bezel merged into the same frame material). */

import * as THREE from 'three/webgpu';
import { brushedAlloy } from '../../actors/alloy';
import { castModel } from '../../actors/foundry';
import { mergeRackParts, type RackBuildKit } from './buildKit';
import {
  HUB_WEAPON_COLORS,
  HUB_WEAPON_RACK_POSITION,
  HUB_WEAPON_RACK_ROTATION_Y,
  RIG_INSPECTION_PAD_POSITION,
} from './layout.data';
import { buildRails, railLight, wallLight } from './rails';

export function buildFrame({ geometries, trackMat }: RackBuildKit, group: THREE.Group) {
  const rackGroup = new THREE.Group();
  rackGroup.name = 'hub_weapon_rack';
  rackGroup.position.set(HUB_WEAPON_RACK_POSITION.x, HUB_WEAPON_RACK_POSITION.y, HUB_WEAPON_RACK_POSITION.z);
  rackGroup.rotation.y = HUB_WEAPON_RACK_ROTATION_Y;
  group.add(rackGroup);

  const frameMat = trackMat(
    'hub_rack_steel_frame',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.steelFrame,
      roughness: 0.48,
      metalness: 0.78,
    }),
  );
  const darkBaseMat = trackMat(
    'hub_rack_dark_base',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.darkSteel,
      roughness: 0.65,
      metalness: 0.62,
    }),
  );

  brushedAlloy(frameMat);
  brushedAlloy(darkBaseMat);
  frameMat.emissiveNode = railLight();
  darkBaseMat.emissiveNode = wallLight();
  const steel = castModel('rack_frame');
  rackGroup.add(
    new THREE.Mesh(steel, frameMat),
    ...buildRails(steel).map((rail) => new THREE.Mesh(rail, frameMat)),
    new THREE.Mesh(castModel('rack_base'), darkBaseMat),
  );

  // Merge the inspection pad outer bezel (same frameMat) into the static rack frame batch (-1 draw call).
  rackGroup.updateMatrix();
  const invRack = new THREE.Matrix4().copy(rackGroup.matrix).invert();
  const bezelInGroup = new THREE.Matrix4().makeTranslation(
    RIG_INSPECTION_PAD_POSITION.x,
    RIG_INSPECTION_PAD_POSITION.y + 0.015,
    RIG_INSPECTION_PAD_POSITION.z,
  );
  const bezelGeo = castModel('rack_bezel');
  bezelGeo.name = 'pad_bezel';
  bezelGeo.applyMatrix4(invRack.multiply(bezelInGroup));
  const bezelMesh = new THREE.Mesh(bezelGeo, frameMat);
  bezelMesh.name = 'pad_bezel';
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  rackGroup.add(bezelMesh);

  mergeRackParts(rackGroup, geometries, true);
  return { rackGroup, frameMat };
}
