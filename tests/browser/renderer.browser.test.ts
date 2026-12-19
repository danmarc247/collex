import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline, LOOK } from '../../src/engine/look';

test('renderer boots on the WebGL 2 fallback and draws through the pipeline', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  expect((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend).toBeFalsy();

  applyLook(renderer);
  expect(renderer.toneMapping).toBe(LOOK.toneMapping);
  expect(renderer.toneMappingExposure).toBe(LOOK.exposure);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 50);
  camera.position.set(0, 1, 4);
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial({ color: 0x888888 })));
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 2));

  // Every step of the post stack must compile on the fallback.
  const pipeline = createPipeline(renderer, scene, camera, {
    bloom: true,
    ao: true,
    dof: true,
    flares: true,
    grain: true,
    fxaa: true,
  });
  expect(pipeline.steps).toEqual([
    'scene',
    'ao',
    'bloom',
    'flares',
    'dof',
    'shift',
    'grain',
    'vignette',
    'fxaa',
  ]);
  await new Promise(requestAnimationFrame);
  pipeline.render();
  await new Promise(requestAnimationFrame);
  pipeline.controls.flash = 0.5;
  pipeline.render();
  expect(renderer.info.render.triangles).toBeGreaterThan(0);
  renderer.dispose();
});

test('the scene pass takes its MSAA samples from the tier, not from the renderer', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 90;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
  await renderer.init();
  expect(renderer.samples).toBe(4);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 50);
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial()));
  for (const samples of [0, 4]) {
    const pipeline = createPipeline(renderer, scene, camera, { bloom: false, msaaSamples: samples });
    await new Promise(requestAnimationFrame);
    pipeline.render();
    expect(pipeline.samples).toBe(samples);
  }
  renderer.dispose();
});
