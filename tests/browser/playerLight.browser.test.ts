import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  computePlayerGlowState,
  createPlayerGlowRig,
  PLAYER_LIGHT_HEIGHT,
} from '../../src/game/view/actors/playerGlow';

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());

/** Green of a white wall that faces the light from `away` metres. */
async function wall(away: number, own: boolean): Promise<number> {
  const scene = new THREE.Scene();
  const glow = computePlayerGlowState({ hpRatio: 1, time: 0, reducedMotion: true });
  const rig = createPlayerGlowRig(scene);
  rig.sync({ x: 0, z: 0 }, glow);
  if (!own) {
    rig.light.removeFromParent();
    const plain = new THREE.PointLight(glow.lightHex, glow.lightIntensity, glow.lightDistance, 2);
    plain.position.copy(rig.light.position);
    scene.add(plain);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.MeshLambertNodeMaterial());
  mesh.position.set(0, PLAYER_LIGHT_HEIGHT, -away);
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-0.01, 0.01, 0.01, -0.01, 0.001, 1);
  camera.position.set(0, PLAYER_LIGHT_HEIGHT, 0.01 - away);
  const target = new THREE.RenderTarget(4, 4, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = (await renderer.readRenderTargetPixelsAsync(target, 1, 1, 1, 1)) as Float32Array;
  renderer.setRenderTarget(null);
  target.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  rig.dispose();
  return pixels[1] as number;
}

// Scenario: Own light spares the figure
test('the light K-04 carries does not burn out what is close to it and keeps its pool on the floor', async () => {
  const floor = PLAYER_LIGHT_HEIGHT;
  expect(await wall(floor, true)).toBeCloseTo(await wall(floor, false), 4);
  const collar = await wall(0.12, true);
  expect(collar).toBeGreaterThan(0);
  expect(collar).toBeLessThan((await wall(floor, true)) * 2.2);
  expect(await wall(0.12, false), 'without the limit').toBeGreaterThan(collar * 20);
});
