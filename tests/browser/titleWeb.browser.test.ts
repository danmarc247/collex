import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { CAMERA } from '../../src/game/camera';
import { createTitleSculpture } from '../../src/game/view/titleSculpture';

test('title wires move together, then hold a fixed picture with reduced motion', async () => {
  const gpu = import.meta.env.VITE_GRADE_WEBGPU === '1';
  const renderer = new THREE.WebGPURenderer({ forceWebGL: !gpu });
  const scene = new THREE.Scene();
  const title = createTitleSculpture(scene);
  const target = new THREE.RenderTarget(320, 200);
  try {
    await renderer.init();
    expect(Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)).toBe(gpu);
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1.6, 0.01, 100);
    camera.position.z = 8.2;
    title.setVisible(true);
    renderer.setRenderTarget(target);
    async function frame(t: number, calm: boolean) {
      await new Promise(requestAnimationFrame);
      title.update(t, Math.sin(t), Math.cos(t), calm);
      renderer.render(scene, camera);
      const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 320, 200);
      return new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength).filter(
        (_, i) => i % 4 === 0,
      );
    }
    const first = await frame(1, false);
    expect(first.filter((v) => v > 20).length).toBeGreaterThan(500);
    const next = await frame(2, false);
    expect(next.some((v, i) => first[i] !== v)).toBe(true);
    const still = await frame(3, true);
    const later = await frame(9, true);
    expect(later.every((v, i) => still[i] === v)).toBe(true);
  } finally {
    title.dispose();
    target.dispose();
    renderer.dispose();
  }
});
