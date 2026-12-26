/** Steel frame of the rack (with pad bezel merged into the same frame material). */

import * as THREE from 'three/webgpu';
import { mergeRackParts, type RackBuildKit } from './buildKit';
import {
  HUB_WEAPON_COLORS,
  HUB_WEAPON_RACK_POSITION,
  HUB_WEAPON_RACK_ROTATION_Y,
  RIG_INSPECTION_PAD_POSITION,
} from './layout.data';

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

  const addFrameMesh = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: readonly [number, number, number],
    rot: readonly [number, number, number] = [0, 0, 0],
  ): THREE.Mesh => {
    geo.name = name;
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    rackGroup.add(m);
    return m;
  };

  // Heavy industrial plinth, twin I-beam uprights, backing grille, top header hood, lower cradle rail
  addFrameMesh('rack_base_plinth', new THREE.BoxGeometry(2.44, 0.14, 0.48), darkBaseMat, [0, 0.07, 0]);
  addFrameMesh('rack_upright_left', new THREE.BoxGeometry(0.11, 2.02, 0.22), frameMat, [-1.14, 1.06, -0.02]);
  addFrameMesh('rack_upright_right', new THREE.BoxGeometry(0.11, 2.02, 0.22), frameMat, [1.14, 1.06, -0.02]);
  addFrameMesh('rack_backplate', new THREE.BoxGeometry(2.18, 1.66, 0.05), darkBaseMat, [0, 1.12, -0.11]);
  addFrameMesh('rack_lower_rail', new THREE.BoxGeometry(2.24, 0.08, 0.24), frameMat, [0, 0.24, 0.02]);
  addFrameMesh('rack_top_crossbar', new THREE.BoxGeometry(2.4, 0.11, 0.28), frameMat, [0, 2.02, 0.01]);
  addFrameMesh(
    'rack_light_hood',
    new THREE.BoxGeometry(2.3, 0.06, 0.18),
    darkBaseMat,
    [0, 2.04, 0.18],
    [0.35, 0, 0],
  );

  // Merge the inspection pad outer bezel (same frameMat) into the static rack frame batch (-1 draw call).
  rackGroup.updateMatrix();
  const invRack = new THREE.Matrix4().copy(rackGroup.matrix).invert();
  const bezelInGroup = new THREE.Matrix4().makeTranslation(
    RIG_INSPECTION_PAD_POSITION.x,
    RIG_INSPECTION_PAD_POSITION.y + 0.015,
    RIG_INSPECTION_PAD_POSITION.z,
  );
  const bezelGeo = new THREE.CylinderGeometry(1.18, 1.24, 0.03, 24);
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
