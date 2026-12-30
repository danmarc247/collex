---
name: assets-sourcing
description: Use when the game needs a new 3D model, animated character, texture, material, HDRI, or sound effect - lists the allowed free sources, how agents download from them, and which hosts agents must not call.
---

# Asset sources

All sources below are CC0 (public domain dedication): free to use, no attribution required. Access rules were checked on 18 Dec 2026. Before the first fetch from a host in a session, re-read its `robots.txt` and the pack's licence file; if either changed, stop and tell the owner.

## Prefer made-in-code

No download, nothing to track, and agents can iterate on it:

- Surfaces: TSL materials and `tsl-textures`. A floor or wall set of its own (colour, normal, ORM) comes from a small script on `scripts/lib/surface-forge.mjs`, which wraps every pattern so that no seam shows; example: `scripts/forge-surface-amber-resin.mjs`.
- Sky: `SkyMesh`. Terrain: `simplex-noise`. Shapes: `manifold-3d`. Trees: `@dgreenheck/ez-tree`.
- Sound effects: `zzfx`. Music: never generated or sourced; the owner supplies every loop (`game-audio`).

## Sources agents may fetch

### KayKit (GitHub): rigged characters, modular kits, props

- `git clone --depth 1 https://github.com/KayKit-Game-Assets/<repo>` into a temp folder; copy only the files you need plus `LICENSE.txt`.
- Repositories seen in the organization: `KayKit-Character-Pack-Adventures-1.0`, `KayKit-Character-Pack-Skeletons-1.0`, `KayKit-Dungeon-Remastered-1.0`, `KayKit-Medieval-Hexagon-Pack-1.0`, `KayKit-City-Builder-Bits-1.0`, `KayKit-Prototype-Bits-1.0`. Only the first was opened and tested.
- Tested: Adventures pack has 5 character GLBs under `addons/.../Characters/gltf/` and 27 prop glTFs. `Knight.glb`: 1 skin, 41 joints, 76 animation clips (`Idle`, `1H_Melee_Attack_Chop`, ...), 6,952 triangles, embedded texture, 3.66 MB. The clone is 142 MB, so never commit the whole repository.

### ambientCG: PBR materials

- `GET https://ambientcg.com/api/v3/assets?type=material&q=<words>&limit=<1..500>&include=downloads`. No key. Other parameters: `sort` (`popular`, `latest`, ...), `offset`, `id`.
- Each asset has `downloads[]` with `attributes` (`1K-JPG`, `2K-JPG`, ...) and `url`, for example `https://ambientcg.com/get?file=Facade021A_1K-JPG.zip`.
- A zip contains `_Color`, `_NormalGL`, `_NormalDX`, `_Roughness`, `_Metalness`, `_AmbientOcclusion`, `_Displacement` (and `_Emission` when present). 2,062 materials at check time.

### Poly Haven: PBR textures, static models, HDRIs

- `GET https://api.polyhaven.com/assets?t=textures` (also `models`, `hdris`) lists ids. `GET https://api.polyhaven.com/files/<id>` returns per-map, per-resolution URLs with size and md5.
- Texture maps: `Diffuse`, `nor_gl`, `arm`, `Rough`, `AO`, `Displacement`. Models: the `gltf` entry lists the `.gltf`, `.bin` and texture files to download together. 877 textures and 522 models at check time.
- Its API terms require a unique `User-Agent` or `Referer` naming your software. Their credit requirement covers only software that calls the live API, not downloaded files.

## Sources only the owner downloads

Agents never call these hosts. Ask the owner to download the pack and place it in `assets-src/vendor/<source>/<pack>/` with its licence file; then use it like any other source file.

| Need | Source | Notes |
|---|---|---|
| Rigged mini characters, low-poly kits, OGG sound effect packs | Kenney, `kenney.nl/assets` | `robots.txt` disallows AI agents. Pack pages state CC0. Some GLBs reference an external `Textures/colormap.png`: keep that folder beside them (not tested) |
| Shared humanoid animation set | Quaternius Universal Animation Library, `quaternius.com` | no direct file endpoint on the author's site. Its `License.txt` states CC0; the GLB has 1 skin, 53 joints, 46 clips (`Idle_Loop`, `Jog_Fwd_Loop`, `Crouch_Idle_Loop`, ...), 13,744 triangles |

## Fetch rules

- Send `User-Agent: <game-name>-asset-fetch/1.0 (<repo URL>)` on every API call.
- Download at build time and self-host. The running game never calls an asset API.
- One request at a time, about 1 s apart. Fetch only ids listed in `assets-src/manifest.json`; no bulk mirroring.
- Check Poly Haven files against the md5 from `/files/<id>`.
- Raw downloads go to `assets-src/raw/` (gitignored). Optimized results go to `public/assets/` (committed).
- Add one line per file or pack to `assets-src/SOURCES.md`: file, source, URL, licence, date.

## Choosing assets

- Follow the art direction in `GAME.md`. Do not mix stylized low-poly packs with photoreal scans in one scene.
- Characters that share animations must share a rig. Pick characters from one pack family; do not retarget between rigs at runtime.
- Normal maps: take the OpenGL variant (`_NormalGL`, `nor_gl`), never the DirectX one.
- Poly Haven's `arm` map already has occlusion in R, roughness in G, metalness in B, which is the layout Three.js expects.
- Start with 1K textures. Go to 2K only for large surfaces seen up close.

## Not allowed

Models, textures, sounds or shader code from tutorials, demo repositories, engine example folders, asset rips or other games, whatever licence a README claims. If nothing in this file fits, tell the owner what is missing instead of searching elsewhere.

## AILAB recipes for shipped files

The shared toolchain (`ailab-assets` skill) may make source files. The licence of the model decides what may ship. Checked on 30 Dec 2026:

| Recipe | Shipped files | Why |
|---|---|---|
| `ming-image`, `ming-edit`, `trellis-model` | yes | model cards state MIT |
| `material-maker` with a graph of our own, `krita-filter`, `maps` (Laigter), `forge run texture-tileable` and `texture-pbr`, `processing-loop`, `pbr` | yes | no AI model; the output belongs to whoever made the input |
| `flux-image`, `flux-edit` | no, not even as an input | output has non-commercial and revenue conditions |
| `minimax-*` | video only, labelled as AI-made | the owner holds the MiniMax H3 licence (30 Dec 2026); it makes films, not textures |
| any route that loads another model (upscaler, background removal, depth or normals) | only after its licence is found free and open and noted in `SOURCES.md` | the main model's licence does not cover it |

- Keep prompt or graph, seed and receipt id beside the file. The receipt must say `verified`.
- `run texture` treats its input as sRGB colour. Never send a normal, roughness or mask map through it.
- Ming pictures carry lamp light, vignettes and a faint print grid: a source of ideas or grime, not a finished map.
- Tiling materials without colour: `assets-src/materials/README.md`. Look there before you make another metal or cloth.

Next step after downloading: the `assets-pipeline` skill.
