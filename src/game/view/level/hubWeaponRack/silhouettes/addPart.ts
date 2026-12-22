/** Adds one named mesh to a silhouette. */

import * as THREE from 'three/webgpu';

export function addPart(
  slotGroup: THREE.Group,
  geos: THREE.BufferGeometry[],
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: readonly [number, number, number],
  rot: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  geo.name = name;
  geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  slotGroup.add(mesh);
  return mesh;
}
