import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { applyLook, createPipeline, LOOK } from '../../src/engine/look';
import { runBench } from '../../src/game/game/bench';

// Scenario: Every stage on WebGL 2
test('renderer boots on the WebGL 2 fallback and draws through the pipeline', async () => {
  // A shader that does not compile is reported on the console, not thrown.
  const errors = vi.spyOn(console, 'error');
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
    'grade',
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
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
  renderer.dispose();
});

test('the end of the Collapse is pure black without any other fade', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 36;
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  applyLook(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 50);
  const pipeline = createPipeline(renderer, scene, camera, { bloom: true, fxaa: true });
  const brightest = async () => {
    await new Promise(requestAnimationFrame);
    pipeline.render();
    const copy = document.createElement('canvas');
    copy.width = 64;
    copy.height = 36;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(canvas, 0, 0);
    return Math.max(...g.getImageData(0, 0, 64, 36).data.filter((_, i) => i % 4 !== 3));
  };
  expect(await brightest()).toBeGreaterThan(100);
  pipeline.controls.collapseSnap = 1;
  expect(await brightest()).toBe(0);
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

test('hit effects switch on and off without building a material again (Collex-gbjj)', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 90;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 50);
  // three.js never shares the built code of instanced meshes, so each new use of one is a stall.
  const props = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), 2);
  props.frustumCulled = false;
  scene.add(props);
  const pipeline = createPipeline(renderer, scene, camera, { bloom: true, grain: true, fxaa: true });
  await pipeline.warm();

  // Building a material's code costs time even when the linked program is reused.
  const backend = renderer.backend as unknown as {
    createNodeBuilder(object: THREE.Object3D, renderer: unknown): unknown;
  };
  const built: string[] = [];
  const create = backend.createNodeBuilder.bind(backend);
  backend.createNodeBuilder = (object, r) => {
    built.push(object.name || object.type);
    return create(object, r);
  };
  const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl;
  let compiled = 0;
  const link = gl.linkProgram.bind(gl);
  gl.linkProgram = (program) => {
    compiled++;
    link(program);
  };
  for (const shift of [0, 0.6, 0, 0.35, 0]) {
    pipeline.controls.shift = shift;
    await new Promise(requestAnimationFrame);
    pipeline.render();
  }
  expect(built).toEqual([]);
  expect(compiled).toBe(0);
  renderer.dispose();
});

test('benchmark excludes a skipped presentation even when the previous frame drew', async () => {
  const renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 50);
  camera.position.z = 3;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial());
  scene.add(mesh);
  let step = 0;
  const viewport = { scale: 1 };
  try {
    const result = await runBench({
      frames: 3,
      viewport,
      nextFrame: () => new Promise(requestAnimationFrame),
      step: () => {
        step++;
      },
      present: () => {
        if (step === 3) viewport.scale = 0.6;
        if (step !== 2) renderer.render(scene, camera);
      },
      scene,
      renderer,
      pipeline: { samples: 0 },
    });
    expect(step).toBe(3);
    expect(result.renderedFrames).toBe(2);
    expect(result.adaptiveScale).toBe(0.6);
    expect(result.counts?.pixelRatio).toBe(1);
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
    renderer.dispose();
  }
});
