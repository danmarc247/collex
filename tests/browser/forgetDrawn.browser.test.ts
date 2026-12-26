import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { dropDrawn } from '../../src/engine/forgetDrawn';
import { createProvingDummiesRig } from '../../src/game/view/actors/provingDummies';

let renderer: THREE.WebGPURenderer;
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
camera.position.z = 8;

beforeEach(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  renderer.setSize(16, 16, false);
});
afterEach(() => renderer.dispose());

/** Private field of three r188: every mesh the renderer still holds. */
function held(): number {
  const { _objects } = renderer as unknown as { _objects: { _renderObjects: Set<unknown> } };
  return _objects._renderObjects.size;
}

test('a dropped mesh leaves the renderer although its material and geometry live on', () => {
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshBasicNodeMaterial();
  scene.add(new THREE.Mesh(geometry, material));
  renderer.render(scene, camera);
  const before = held();
  for (let i = 0; i < 3; i++) {
    const figure = new THREE.Group();
    figure.add(new THREE.Mesh(geometry, material));
    scene.add(figure);
    renderer.render(scene, camera);
    expect(held()).toBe(before + 1);
    dropDrawn(figure);
    expect(figure.parent).toBeNull();
    expect(held()).toBe(before);
  }
});

test('leaving the outpost again and again leaves no proving dummies behind', () => {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  renderer.render(scene, camera);
  const before = held();
  for (let i = 0; i < 2; i++) {
    const rig = createProvingDummiesRig(group);
    rig.group.traverse((o) => {
      o.visible = true;
      o.frustumCulled = false;
    });
    renderer.render(scene, camera);
    expect(held()).toBeGreaterThan(before);
    rig.dispose();
    expect(held()).toBe(before);
  }
});
