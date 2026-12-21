---
name: threejs-webgpu-tsl
description: Use when writing or changing Three.js renderer setup, materials, shaders (TSL), post-processing, particles, camera control, sky, lighting or quality tiers in this project.
---

# Three.js r188 with WebGPURenderer and TSL

Tested with `three@0.188.0`. Before using anything not shown here, read `node_modules/three/src` and `node_modules/three/examples/jsm`. Public tutorials mostly show the old WebGL renderer and do not apply.

## Setup

```ts
import * as THREE from 'three/webgpu';
import { pass, uniform, color, mix, positionWorld, sin } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

const forceWebGL = new URLSearchParams(location.search).get('forceWebGL') === '1';
const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL });
await renderer.init();
const backend = (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2';
```

- MSAA is per tier, not on the renderer: `pass(scene, camera, { samples: quality.msaaSamples })`. Without `options.samples`, `PassNode` copies `renderer.samples` (4 with `antialias: true`) into the scene target on every tier. FXAA needs `renderOutput()` before it and `pipeline.outputColorTransform = false`.
- Always `await renderer.init()` before the first render, then drive frames with `renderer.setAnimationLoop(fn)`.
- Time: `const timer = new THREE.Timer(); timer.update(); timer.getDelta()`.

## Never use

- `WebGLRenderer`, `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, `EffectComposer`, GLSL strings.
- Deprecated in r187: `PostProcessing` (renamed `RenderPipeline`), `Clock` (use `Timer`), `renderAsync()`, `KTX2Loader.detectSupportAsync()`.
- Libraries that only ship GLSL materials or effects. Check a library's source for `ShaderMaterial` or `onBeforeCompile` before adding it.

## Materials (TSL)

```ts
const tint = uniform(new THREE.Color(0x4466aa));
const mat = new THREE.MeshStandardNodeMaterial();
mat.colorNode = mix(color(0x223322), tint, sin(positionWorld.x.mul(2)).mul(0.5).add(0.5));
mat.roughness = 0.9;
```

- Use `*NodeMaterial` classes and node slots (`colorNode`, `positionNode`, `normalNode`, `emissiveNode`, ...).
- Change a look at runtime by writing to `uniform().value`, not by rebuilding the material.
- Procedural surfaces: `import { camouflage } from 'tsl-textures'; mat.colorNode = camouflage({ scale: 2 });` (other generators are named exports of the same package).

## Post-processing

```ts
const pipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
const col = scenePass.getTextureNode('output');
pipeline.outputNode = col.add(bloom(col, 0.6, 0.4, 0.8));
// in the frame loop: pipeline.render() instead of renderer.render(scene, camera)
```

Other effects live in `three/addons/tsl/display/`: `GTAONode.js` (`ao`), `TRAANode.js` (`traa`), `SSRNode.js` (`ssr`), `SSGINode.js` (`ssgi`). Read the file for its parameters before use.

## Scene building blocks

- Sky: `import { SkyMesh } from 'three/addons/objects/SkyMesh.js'`; set its uniforms (read the file), `sky.scale.setScalar(1000)`.
- Environment light from an HDRI: `HDRLoader` in `three/addons/loaders/HDRLoader.js` (not executed in testing).
- Many copies of one mesh: `InstancedMesh`. Many different meshes sharing a material: `BatchedMesh`.
- Skinned characters: `GLTFLoader` then `new THREE.AnimationMixer(gltf.scene)`, `THREE.AnimationClip.findByName(gltf.animations, 'Idle')`, `mixer.update(dt)`.

## Particles (`three.quarks@0.18.0`)

```ts
import { ParticleSystem, ConstantValue, IntervalValue, ConstantColor, PointEmitter, RenderMode } from 'three.quarks';
import { WebGPUBatchedRenderer } from 'three.quarks/webgpu';

const batch = new WebGPUBatchedRenderer(); scene.add(batch);
const ps = new ParticleSystem({
  duration: 1, looping: true, worldSpace: true, maxParticle: 500,
  startLife: new IntervalValue(0.6, 1.2), startSpeed: new ConstantValue(2), startSize: new ConstantValue(0.25),
  startColor: new ConstantColor(new THREE.Vector4(1, 0.5, 0.1, 1)),
  emissionOverTime: new ConstantValue(120), shape: new PointEmitter(),
  material: new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  renderMode: RenderMode.BillBoard,
});
scene.add(ps.emitter); batch.addSystem(ps);
// every frame: batch.update(dt)
```

Rendered correctly on the WebGL 2 backend. Use the `/webgpu` entry, not the root `BatchedRenderer`.

## Camera (`camera-controls@3.1.2`)

```ts
import CameraControls from 'camera-controls';
CameraControls.install({ THREE });                       // once, with the three/webgpu namespace
const controls = new CameraControls(camera, renderer.domElement);
await controls.setLookAt(3, 2.2, 4, 0, 1, 0, false);
// every frame: controls.update(dt)
```

For first-person view use `PointerLockControls` from `three/addons/controls/PointerLockControls.js`.

## Tweens (`animejs@5.1.0`)

- `import { animate } from 'animejs'; animate(tint.value, { r: 0.9, duration: 400 });` works on plain objects such as uniform values.
- For `Object3D` targets use `animejs/adapters/three` (exports `threeAdapter`, `getInstances`, `commitChanges`); read its types first.
- Tweens are cosmetic. Gameplay timing never depends on them.

## Mixing libraries

Libraries that import plain `three` (`three.quarks`, `three-mesh-bvh`, `camera-controls`, `@recast-navigation/three`, `tsl-textures`) work in the same Vite bundle as app code importing `three/webgpu`. App code itself imports only from `three/webgpu`.

## Quality tiers and robustness

- At boot, pick a tier from `navigator.gpu` presence, adapter limits and a short benchmark. A tier sets resolution scale, shadow quality and which post effects run.
- Hold frame time by adjusting `renderer.setPixelRatio()` at runtime.
- Device loss: `renderer.onDeviceLost = (info) => { /* save, show overlay, reload */ }`.
- Budgets per tier are in `GAME.md` (Quality bar); how to measure them is in the `performance-budgets` skill.

## Debug overlay (dev only)

Import `lil-gui` (`import GUI from 'lil-gui'`) and `stats-gl` dynamically under `import.meta.env.DEV`. Never in production bundles.

## Known limits

- Headless browsers initialize WebGPU but page screenshots of a WebGPU canvas come out blank. Pixel checks run with `?forceWebGL=1`.
- Every visual feature must look right on both backends. If a node or effect fails on WebGL 2, pick another approach.
- The scene pass redraws at most once per browser animation frame, and `renderer.info.render` counters are per animation frame. Code that renders outside the animation loop (test hooks, captures) waits for a frame between renders.
- Tone mapping, exposure, shadows and the post stack are set in one place: skill `look-and-lighting`.
