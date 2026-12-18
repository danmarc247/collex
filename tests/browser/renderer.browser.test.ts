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
    'grade',
    'collapse',
    'vignette',
    'fxaa',
  ]);
  await new Promise(requestAnimationFrame);
  pipeline.render();
  await new Promise(requestAnimationFrame);
  pipeline.controls.flash = 0.5;
  pipeline.render();
  expect(renderer.info.render.triangles).toBeGreaterThan(0);

  // The Collapse step compiles on the fallback too: on, mid-corridor, then the hairline on black.
  pipeline.controls.collapse = {
    on: true,
    split: 0.08,
    exposure: 3,
    burn: 1,
    wire: 0.5,
    corridor: 1,
    prism: 0.5,
    lift: 0,
    motes: 0,
    time: 30,
    black: 0,
    line: -1,
  };
  await new Promise(requestAnimationFrame);
  pipeline.render();
  pipeline.controls.collapse = { ...pipeline.controls.collapse, black: 1, line: 0.2 };
  await new Promise(requestAnimationFrame);
  pipeline.render();
  pipeline.controls.collapse = { ...pipeline.controls.collapse, on: false };
  await new Promise(requestAnimationFrame);
  pipeline.render();
  renderer.dispose();
});
