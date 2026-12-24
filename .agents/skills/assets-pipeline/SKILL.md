---
name: assets-pipeline
description: Use when converting, optimizing, compressing or validating game assets - GLB models, PBR texture sets, audio files - before they go into public/assets.
---

# Asset pipeline

Tool: `@gltf-transform/cli@4.5.1` (`npx gltf-transform ...`). Input from `assets-src/raw/` or `assets-src/vendor/`, output to `public/assets/`.

## Steps

1. Convert everything to GLB. Author materials into the glTF so `GLTFLoader` sets colour spaces and channels for you.
2. Prepare textures (see below).
3. Optimize with explicit flags (see below).
4. Validate: `npx gltf-transform validate out.glb` must report 0 errors.
5. Inspect: `npx gltf-transform inspect out.glb` and check that skins, clip count and node names survived.
   Then lint against the class budget: `node scripts/asset-lint.mjs out.glb <hero|grunt|heavy|boss|npc|parts|prop|kit>` (skill `content-standards`).
6. Write to `public/assets/` with a content hash in the name and add an entry (path, bytes, tier) to the asset manifest used by the loader.

## Optimize flags

The defaults of `optimize` join meshes, flatten the hierarchy, build palette textures and simplify geometry. That breaks rigs and anything the game addresses by node name.

```bash
# characters, and anything addressed by node name
npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 \
  --flatten false --join false --palette false --simplify false

# static scenery
npx gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 2048
```

Tested on the KayKit `Knight.glb`: 3.66 MB to 2.02 MB, all 76 clips kept, 0 validator errors, loads and animates in Three.js.

Loader side (already wired in `src/engine`):

```ts
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
```

## PBR texture sets

- Normal map: the OpenGL variant only.
- One ORM texture: R = occlusion, G = roughness, B = metalness. Poly Haven's `arm` is already in this order.
- ambientCG ships three greyscale files. Pack them (`sharp` is installed with the CLI):

```js
import sharp from 'sharp';
const ch = (f) => sharp(f).extractChannel(0).toBuffer();
const [ao, rough, metal] = await Promise.all([ch(aoPath), ch(roughPath), ch(metalPath)]);
await sharp(ao).joinChannel([rough, metal]).toColourspace('srgb').png().toFile(ormPath);
```

- Delete what the game does not use: DirectX normals, `.blend`, `.usdc`, `.mtlx`, `.tres`, preview images.
- Loose textures loaded outside glTF: set `texture.colorSpace = THREE.SRGBColorSpace` for colour maps and leave data maps (normal, ORM) at the default.

## KTX2 (optional)

- `--texture-compress ktx2` and the `uastc` / `etc1s` commands need the `ktx` program from KTX-Software 4.4.0 or newer on the PATH. Without it they fail.
- Use KTX2 only when `ktx --version` works in the environment. Then copy `node_modules/three/examples/jsm/libs/basis/` to `public/basis/` and wire `KTX2Loader` (`setTranscoderPath('/basis/')`, `detectSupport(renderer)` after `renderer.init()`) into `loader.setKTX2Loader(...)`. This path was not executed in testing.
- Otherwise stay on WebP, which was tested end to end.

## Audio

- OGG for samples. Mono for sounds that will be positional.
- Normalize loudness with `ffmpeg` while converting (commands and targets in the `game-audio` skill).
- Keep one-shots short and trim silence; the owner's music loops stay as supplied in `public/music/` and load when their slot starts.

## Size sanity

After a build, list the largest files in `public/assets/` in the bead. A single prop above 2 MB or a character above 4 MB needs a reason.
