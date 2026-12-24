---
name: look-and-lighting
description: Use when setting or changing the visual look - tone mapping, exposure, colour grading, lighting, shadows, fog, post-processing stack, palette - or when building and checking the reference scene and its golden screenshots.
---

# Look and lighting

The look is defined once, in `GAME.md` under Quality bar, and implemented once, in `src/engine/look.ts`. No other file sets tone mapping, exposure, shadow type or post effects.

## Colour pipeline

```ts
renderer.toneMapping = THREE.NeutralToneMapping;      // or THREE.AgXToneMapping
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

- `RenderPipeline` applies tone mapping and the output transform at the end of the node graph (`outputColorTransform` is on by default), so effects work on linear values. Do not tone-map inside materials.
- Tested on the WebGL 2 backend: `AgXToneMapping`, `ACESFilmicToneMapping`, `NeutralToneMapping` all render through the pipeline with bloom.
- Choice: Neutral keeps base colours close to the palette, which suits stylized art. AgX rolls off bright, saturated light more gently, which suits scanned materials.
- Colour textures are sRGB, data textures (normal, ORM) are not. glTF sets this for you.
- Grading: `lut3D(node, lutTexture, size, intensity)` from `three/addons/tsl/display/Lut3DNode.js` (not run in testing). Grade last, before antialiasing.

## Lighting

```ts
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sun = new THREE.DirectionalLight(0xfff1d6, 3); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 25 });
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x40362a, 1.2));
scene.fog = new THREE.Fog(skyColor, 12, 40);
```

- Tested: one shadow-casting sun with soft shadows, hemisphere fill and fog, on a skinned character.
- Fit the shadow camera tightly around the play area; a loose frustum wastes resolution. Meshes opt in with `castShadow` and `receiveShadow`.
- Large outdoor scenes: `CSMShadowNode` in `three/addons/csm/CSMShadowNode.js` (cascades, not run in testing).
- Image-based light: an HDRI from Poly Haven through `HDRLoader`, assigned to `scene.environment` (not run in testing).
- Lights cost draw calls: the tested scene drew 46 calls per frame for about 15k triangles, most of them from the shadow pass and bloom. Count lights and shadow casters against the budget.
- Static scenery: prefer baked occlusion in the ORM texture over more real-time lights.

## Post stack

Fixed order, each step optional per tier: ambient occlusion (`ao`), bloom, grading (`lut3D`), antialiasing (`traa` or `fxaa`). Other nodes available in `three/addons/tsl/display/`: depth of field, motion blur, sharpen, `FSR1Node` and `TAAUNode` for upscaling a lower internal resolution. Read a node's file before using it, and check it on both backends.

## Reference scene

`src/game/scenes/reference.ts`, opened with `?scene=reference`:

- One of each: hero character, typical prop, ground, sky, a strong highlight and a deep shadow, the palette as swatches.
- Named fixed cameras (`hero`, `top`, `low`, plus one per important view), selected with `window.__game.setCamera(name)`.
- It is the yardstick: every look change is judged here before it is judged in a level.

## Checking the look

Tools: Playwright screenshots for goldens, `sharp` for statistics. Both tested.

1. Golden screenshot per scene: `npm run test:visual`, details in the skill `verify-game`. A light 20 % darker or a missing prop in view fails; a light 10 % darker does not.
2. Exposure guard from `GAME.md`, computed on the `hero` shot:

```js
import sharp from 'sharp';
const s = await sharp(file).greyscale().stats();
const { data } = await sharp(file).greyscale().raw().toBuffer({ resolveWithObject: true });
let lo = 0, hi = 0; for (const v of data) { if (v <= 2) lo++; if (v >= 253) hi++; }
const mean = s.channels[0].mean, crushed = lo / data.length, clipped = hi / data.length;
```

   Measured on the test scene: mean 135 (AgX), 140 (ACES), 112 (Neutral), nothing clipped.
3. Palette check: sample the swatch pixels and compare with the hex values in `GAME.md` within a tolerance.
4. Goldens come from the WebGL 2 path. The owner looks at the WebGPU path on a real GPU (skill `review-loop`).

## Rules

- A change to anything in this skill is a look change: it needs the reference gallery in the bead and the owner's sign-off.
- Never fix a dark or washed-out scene by editing materials one by one. Fix light, exposure or tone mapping.
- Keep emissive values and light intensities physically plausible relative to each other; bloom then needs no per-object tuning.
