/** Names and collects every geometry and material of the rack, so that dispose finds them all. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

export function createRackBuildKit() {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(name: string, geo: T): T => {
    geo.name = name;
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(name: string, mat: T): T => {
    mat.name = name;
    materials.push(mat);
    return mat;
  };

  const disposeTracked = (): void => {
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    geometries.length = 0;
    materials.length = 0;
  };

  return { geometries, materials, trackGeo, trackMat, disposeTracked };
}

export type RackBuildKit = ReturnType<typeof createRackBuildKit>;

/** Bake static parts in the local space of their parent. Each finish keeps its own uniforms. */
export function mergeRackParts(
  group: THREE.Group,
  geometries: THREE.BufferGeometry[],
  receiveShadow = false,
): void {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const sources = new THREE.Group();
  sources.add(...group.children.slice());
  sources.updateMatrixWorld(true);
  sources.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const parts = batches.get(part.material) ?? [];
    parts.push(part.geometry.applyMatrix4(part.matrixWorld));
    batches.set(part.material, parts);
  });
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts, false);
    if (!geometry) throw new Error('Mismatched rack geometry');
    geometry.name = `${group.name}_${material.name}`;
    geometry.userData.parts = parts.map((part) => part.name);
    for (const source of parts) source.dispose();
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = geometry.name;
    mesh.castShadow = true;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  }
}
