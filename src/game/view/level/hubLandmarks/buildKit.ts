/** What every part of a rig shares while it is built: one clock, scratch objects and the dispose list. */

import * as THREE from 'three/webgpu';

const { uniform } = THREE.TSL;

export function createBuildKit() {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  /** Shader clock in seconds, moved on by `syncDiorama`. */
  const uTime = uniform(0);
  /** The same clock for light that swings: `syncDiorama` holds it at 0 with *Reduce flashing*. */
  const uGlowTime = uniform(0);

  // Reusable scratch objects for build-time matrix composition only.
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const scratchColor = new THREE.Color();

  const disposeTracked = (): void => {
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
  };

  return { trackGeo, trackMat, uTime, uGlowTime, mat4, quat, pos, scl, up, scratchColor, disposeTracked };
}

export type BuildKit = ReturnType<typeof createBuildKit>;
