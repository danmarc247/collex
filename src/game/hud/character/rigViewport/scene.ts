/** Scene, camera and lights of the preview: one hard cold key from the side, deep shadow, a weak edge behind. */

import * as THREE from 'three/webgpu';
import { createHeroStudio, type HeroStudio } from '../../../view/actors/heroStudio';
import { ORBIT_CAMERA_TARGET_Y, type RigOrbitState } from './orbit';

/** Seen from the camera, in radians to the right of it, and metres up at a distance of 3. */
const KEY = { side: 1.12, up: 2.1, color: 0xe2ebf8, power: 6.2 } as const;
const EDGE = { side: -2.45, up: 1.7, power: 1.5 } as const;
/** Fills nothing more than what would be a hole in the picture. */
const AMBIENT = { color: 0x9aa3ab, power: 0.2 } as const;
/** The bar stands on the dark side. It moves against the turn, so the streak runs over round parts as well. */
const BAR = { side: -0.75, against: 1.9 } as const;
/** A slow turn from side to side, in radians and seconds. The back is for whoever turns the figure. */
export const TURN = { most: 0.5, seconds: 26 } as const;

export const turnAt = (seconds: number): number =>
  TURN.most * Math.sin((seconds * 2 * Math.PI) / TURN.seconds);

export function createPreviewScene(orbit: RigOrbitState, width: number, height: number) {
  const scene = new THREE.Scene();
  scene.name = 'k04_rig_viewport_scene';
  scene.background = new THREE.Color(0x050608);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 25);
  camera.name = 'k04_rig_viewport_camera';
  orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);

  const ambientLight = new THREE.AmbientLight(AMBIENT.color, AMBIENT.power);
  ambientLight.name = 'k04_ambient_light';
  const keyLight = new THREE.DirectionalLight(KEY.color, KEY.power);
  keyLight.name = 'k04_key_light';
  const rimLight = new THREE.DirectionalLight(0xffffff, EDGE.power);
  rimLight.name = 'k04_rim_light';
  scene.add(ambientLight, keyLight, rimLight);

  const studio: HeroStudio = createHeroStudio();
  const put = (light: THREE.Object3D, yaw: number, { side, up }: { side: number; up: number }): void => {
    light.position.set(3 * Math.sin(yaw + side), up, 3 * Math.cos(yaw + side));
  };
  /** The lamps stand still beside the camera while the figure turns. `turn`: the part of `yaw` it makes itself. */
  const light = (yaw: number, turn: number): void => {
    put(keyLight, yaw, KEY);
    put(rimLight, yaw, EDGE);
    studio.edge.value.copy(rimLight.position).normalize();
    const bar = yaw + BAR.side - turn * BAR.against;
    studio.bar.value.set(Math.sin(bar), Math.cos(bar));
  };
  light(orbit.yaw, 0);

  return { scene, camera, rimLight, studio, light };
}
