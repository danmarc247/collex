import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createWallMaterial } from '../../src/game/view/level/walls/wallMaterial';

function strip(...rgba: number[]) {
  const map = new THREE.DataTexture(new Uint8Array(rgba), rgba.length / 4, 1);
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

test('wall relief repeats once per two metres on a two-metre surface', async () => {
  const gpu = import.meta.env.VITE_GRADE_WEBGPU === '1';
  const renderer = new THREE.WebGPURenderer({ forceWebGL: !gpu });
  const scene = new THREE.Scene();
  const target = new THREE.RenderTarget(128, 32);
  const g = new THREE.PlaneGeometry(2, 1);
  g.setAttribute(
    'aExpose',
    new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], 4),
  );
  const uv = g.getAttribute('uv');
  for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * 2);
  const color = strip(128, 128, 128, 255);
  color.userData.meanColor = [0.5, 0.5, 0.5];
  const orm = strip(255, 255, 0, 255);
  // The entire left metre faces the light. The right metre faces away.
  const normal = strip(230, 128, 204, 255, 25, 128, 204, 255);
  const mat = createWallMaterial({ color, orm, normal, tile: 2 }, false, undefined, true);
  const wall = new THREE.Mesh(g, mat);
  wall.position.y = 1;
  const light = new THREE.DirectionalLight(0xffffff, 8);
  light.position.set(4, 0, 1);
  scene.add(wall, light);
  try {
    await renderer.init();
    expect(Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)).toBe(gpu);
    const camera = new THREE.OrthographicCamera(-1, 1, 0.5, -0.5, 0.1, 10);
    camera.position.set(0, 1, 3);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 128, 32);
    const data = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    const row = (x: number) => data[(16 * 128 + x) * 4] ?? 0;
    expect(Math.min(row(16), row(48))).toBeGreaterThan(Math.max(row(80), row(112)) + 3);
  } finally {
    for (const resource of [color, orm, normal, mat, g, target, renderer]) resource.dispose();
  }
});
