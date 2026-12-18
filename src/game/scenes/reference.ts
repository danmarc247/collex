import type { World } from 'koota';
import * as THREE from 'three/webgpu';
import { IsCube, Position, PrevPosition, Yaw } from '../../sim/traits';

export type CameraName = 'hero' | 'top' | 'low';

const CAMERAS: Record<CameraName, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [4.5, 5.5, 6.5], target: [0, 0.5, 0] },
  top: { pos: [0, 12, 0.01], target: [0, 0, 0] },
  low: { pos: [3.5, 0.9, 4.5], target: [0, 0.6, 0] },
};

export interface SceneView {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  setCamera(name: CameraName): void;
  resize(aspect: number): void;
  /** Copies simulation state into the scene graph. Never writes back. */
  sync(world: World, alpha: number): void;
}

const NIGHT = 0x07090c;

/** Scaffold scene: one lit cube on wet-dark ground. Becomes the look reference scene later. */
export function createReferenceScene(aspect: number): SceneView {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, 14, 40);

  const camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 100);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardNodeMaterial({ color: 0x3a3f45, roughness: 0.55, metalness: 0.0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardNodeMaterial({ color: 0x8a8f96, roughness: 0.6, metalness: 0.2 }),
  );
  cube.castShadow = true;
  cube.receiveShadow = true;
  scene.add(cube);

  // Sodium key light with a shadow, cold sky fill, two neon accents.
  const key = new THREE.DirectionalLight(0xffb347, 3.2);
  key.position.set(5, 9, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 25 });
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0x4a6c8c, 0x14161a, 2.2));

  const cyan = new THREE.PointLight(0x18e0d0, 14, 12, 2);
  cyan.position.set(-3, 1.2, 2);
  scene.add(cyan);
  const magenta = new THREE.PointLight(0xff2e88, 12, 12, 2);
  magenta.position.set(3, 1.0, -2.5);
  scene.add(magenta);

  const setCamera = (name: CameraName) => {
    const c = CAMERAS[name];
    camera.position.set(...c.pos);
    camera.lookAt(...c.target);
    camera.updateMatrixWorld();
  };
  setCamera('hero');

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  return {
    scene,
    camera,
    setCamera,
    resize(next) {
      camera.aspect = next;
      camera.updateProjectionMatrix();
    },
    sync(world, alpha) {
      const e = world.queryFirst(IsCube, Position, PrevPosition, Yaw);
      if (!e) return;
      const pos = e.get(Position);
      const prev = e.get(PrevPosition);
      const yaw = e.get(Yaw);
      if (!pos || !prev || !yaw) return;
      cube.position.set(lerp(prev.x, pos.x, alpha), lerp(prev.y, pos.y, alpha), lerp(prev.z, pos.z, alpha));
      cube.rotation.y = lerp(yaw.prev, yaw.angle, alpha);
    },
  };
}

export const CAMERA_NAMES = Object.keys(CAMERAS) as CameraName[];
