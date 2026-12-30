/** Scene, camera and lights of the preview. */

import * as THREE from 'three/webgpu';
import { ORBIT_CAMERA_TARGET_Y, type RigOrbitState } from './orbit';
import { K04_COUTURE_PALETTE } from './palette.data';

/** Where the cyan edge comes from: behind, from one side. The other side belongs to the key light. */
export const EDGE_FROM = new THREE.Vector3(-2.4, 2.0, -2.2);

export function createPreviewScene(orbit: RigOrbitState, width: number, height: number) {
  const scene = new THREE.Scene();
  scene.name = 'k04_rig_viewport_scene';
  scene.background = new THREE.Color(0x050608);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 25);
  camera.name = 'k04_rig_viewport_camera';
  orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);

  // Crisp brutalist studio lighting
  const ambientLight = new THREE.AmbientLight(0xdce6f2, 1.05);
  ambientLight.name = 'k04_ambient_light';
  const keyLight = new THREE.DirectionalLight(0xf6f8fc, 3.7);
  keyLight.name = 'k04_key_light';
  keyLight.position.set(2.2, 3.2, 2.6);
  const rimLight = new THREE.DirectionalLight(K04_COUTURE_PALETTE.baselineCyan, 0.95);
  rimLight.name = 'k04_rim_light';
  rimLight.position.copy(EDGE_FROM);
  scene.add(ambientLight, keyLight, rimLight);

  return { scene, camera, rimLight };
}
