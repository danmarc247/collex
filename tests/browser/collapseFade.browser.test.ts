/** The calm Collapse fades the whole picture to black (photosensitive-safety). */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';

test('collapseFade 0 keeps the picture, 1 turns it black', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(64, 64);
  document.body.append(renderer.domElement);
  applyLook(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x808080);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  const pipeline = createPipeline(renderer, scene, camera, QUALITY.low);
  const copy = document.createElement('canvas');
  copy.width = copy.height = 64;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  const shot = async (fade: number) => {
    pipeline.controls.collapse = 0.5;
    pipeline.controls.collapseFade = fade;
    await new Promise(requestAnimationFrame);
    pipeline.render();
    g.drawImage(renderer.domElement, 0, 0);
    return Math.max(...g.getImageData(0, 0, 64, 64).data.filter((_, i) => i % 4 !== 3));
  };
  try {
    await pipeline.warm();
    expect(await shot(0)).toBeGreaterThan(40);
    expect(await shot(1)).toBeLessThan(3);
  } finally {
    renderer.domElement.remove();
    renderer.dispose();
  }
});
