import * as THREE from 'three/webgpu';

const view = new THREE.Matrix4();
const frustum = new THREE.Frustum();

/** What a camera sees. The next call overwrites the result. */
export function frustumOf(camera: THREE.Camera): THREE.Frustum {
  view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return frustum.setFromProjectionMatrix(view, camera.coordinateSystem, camera.reversedDepth);
}
