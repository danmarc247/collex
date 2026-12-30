import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { createArcs } from '../../src/game/view/level/weather/arcs';
import { FAULTS } from '../../src/game/view/level/weather/faults';
import { createSparks } from '../../src/game/view/level/weather/sparks';

test('Faults hidden when flashing is reduced: black then, both visible otherwise', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: import.meta.env.VITE_GRADE_WEBGPU !== '1' });
  await renderer.init();
  renderer.setSize(256, 256);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
  camera.position.set(0, 2, 6);
  camera.lookAt(0, 1, 0);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) throw Error('Missing canvas context');
  const u = createLevelUniforms();
  const place = [{ x: 0, z: 0, yaw: 0, height: 1.5, turn: 0 }];
  const lit = async (scene: THREE.Scene, t: number) => {
    u.lightTime.value = t;
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    g.drawImage(renderer.domElement, 0, 0);
    const d = g.getImageData(0, 0, 256, 256).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if ((d[i] ?? 0) + (d[i + 1] ?? 0) + (d[i + 2] ?? 0) > 60) n++;
    return n;
  };
  try {
    for (const part of [createArcs(place, u, 0xe6e8ec), createSparks(place, u, 0xe6e8ec, 7)]) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0);
      scene.add(part.mesh);
      let most = 0;
      for (let k = 0; k < 40; k++) most = Math.max(most, await lit(scene, FAULTS.slot + 0.06 + k * 0.17));
      expect(most, part.mesh.name).toBeGreaterThan(20);
      expect(most, `${part.mesh.name} stays small`).toBeLessThan(256 * 256 * 0.2);
      expect(await lit(scene, 0), part.mesh.name).toBe(0);
      part.dispose();
    }
  } finally {
    renderer.dispose();
  }
});
