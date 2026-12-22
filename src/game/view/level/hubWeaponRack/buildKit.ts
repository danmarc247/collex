/** Names and collects every geometry and material of the rack, so that dispose finds them all. */

import type * as THREE from 'three/webgpu';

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
