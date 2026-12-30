import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { createRain } from '../../src/game/view/level/weather/rain';
import { createSplashes } from '../../src/game/view/level/weather/splashes';

test('walking changes neither falling drops nor expanding rings over the same patch of floor', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: import.meta.env.VITE_GRADE_WEBGPU !== '1' });
  await renderer.init();
  renderer.setSize(384, 384);
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
  camera.position.set(22, 17, 11);
  camera.up.set(0, 0, -1);
  camera.lookAt(22, 0, 11);
  const scene = new THREE.Scene();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const context = canvas.getContext('2d');
  if (!context) throw Error('Missing canvas context');
  const g = context;
  const u = createLevelUniforms();
  const mask = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  mask.needsUpdate = true;
  async function snapshot(x: number, z: number, t: number) {
    u.focus.value.set(x, 0, z);
    u.time.value = t;
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    g.drawImage(renderer.domElement, 0, 0);
    return g.getImageData(0, 0, 384, 384).data;
  }
  try {
    for (const part of [createRain(650, u, 7), createSplashes(580, { w: 64, h: 64 }, mask, u, 7)]) {
      scene.add(part.mesh);
      try {
        const before = await snapshot(21, 10, 1.15);
        const after = await snapshot(23, 12, 1.15);
        const later = await snapshot(23, 12, 1.29);
        const changed = (b: Uint8ClampedArray) => {
          let n = 0;
          for (let i = 0; i < before.length; i += 4)
            if (Math.abs((before[i + 2] ?? 0) - (b[i + 2] ?? 0)) > 3) n++;
          return n;
        };
        expect(changed(later), part.mesh.name).toBeGreaterThan(15);
        expect(changed(after), part.mesh.name).toBe(0);
      } finally {
        scene.remove(part.mesh);
        part.dispose();
      }
    }
  } finally {
    mask.dispose();
    renderer.dispose();
  }
});
