import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createPipeline } from '../../src/engine/look';

test('a dark diagonal on white gains partial coverage only near the player', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  const camera = new THREE.PerspectiveCamera(90, 2, 0.1, 50);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  const shape = new THREE.PlaneGeometry(1, 1);
  const ink = new THREE.MeshBasicNodeMaterial({ color: 0 });
  for (const x of [-3, 3]) {
    const mesh = new THREE.Mesh(shape, ink);
    mesh.position.set(x, 1, 0);
    mesh.rotation.z = Math.PI / 5;
    scene.add(mesh);
  }
  await renderer.init();
  renderer.setSize(320, 160);
  const pipeline = createPipeline(renderer, scene, camera, { bloom: false, grade: false });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    if (!context) throw Error('No capture context');
    const capture = () => {
      pipeline.render();
      context.drawImage(renderer.domElement, 0, 0);
      return context.getImageData(0, 0, 320, 160).data;
    };
    const before = capture();
    pipeline.controls.player = { x: 3, z: 0 };
    const after = capture();
    const partial = (pixels: Uint8ClampedArray, x: number) => {
      let count = 0;
      for (let y = 50; y < 78; y++)
        for (let i = x - 14; i < x + 14; i++) {
          const red = pixels[(y * 320 + i) * 4] ?? 0;
          if (red > 10 && red < 245) count++;
        }
      return count;
    };
    expect(partial(after, 208)).toBeGreaterThan(partial(before, 208) + 10);
    expect(partial(after, 112)).toBe(partial(before, 112));
  } finally {
    pipeline.dispose();
    shape.dispose();
    ink.dispose();
    renderer.dispose();
  }
});
