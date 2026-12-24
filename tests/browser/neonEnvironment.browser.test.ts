import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createNeonEnvironment } from '../../src/game/view/level/atmosphere/environment';
import { watchCubeLevels } from './fixtures/cubeLevels';

test('the fallback can sample the prefiltered environment on shiny and rough surfaces', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(64, 64);
  const levels = watchCubeLevels(renderer.getContext() as WebGL2RenderingContext);
  const scene = new THREE.Scene();
  const env = createNeonEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10);
  camera.position.z = 3;
  const geometry = new THREE.SphereGeometry(0.9, 16, 12);
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 1 });
  try {
    scene.environment = env.texture;
    scene.add(new THREE.Mesh(geometry, material));
    for (const roughness of [0, 0.25, 0.5, 0.75, 1]) {
      material.roughness = roughness;
      renderer.render(scene, camera);
      expect(renderer.info.render.drawCalls).toBeGreaterThan(0);
    }
    // Firefox warns about each level that is sampled before a pass has written it (Collex-52z7).
    expect(levels.sampled).toBeGreaterThan(0);
    expect(levels.unwritten).toEqual([]);
  } finally {
    geometry.dispose();
    material.dispose();
    env.dispose();
    renderer.dispose();
  }
});
