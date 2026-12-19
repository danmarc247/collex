## Why

Bead Collex-jha. The owner wrote: "ONLY HIGH QUALITY PROPERLY ANIMATED MESHES", and asked to go through every mesh. `hero-k04-rebuild` does this for the hero only. Measured on 19 Dec 2026 with `scripts/asset-lint.mjs` (class `character`):

- The 28 files in `public/assets/enemies/`, the 6 in `public/assets/bosses/` and the 3 hub operator files (`op_*.glb`) have **0 joints and 0 clips**. They are static meshes (656 to 3,956 triangles, 256 px textures; 4 of them 512 px). A static mesh cannot be "properly animated"; it can only be bobbed or bolted to a bone.
- The in-game enemies today are the KayKit rig with its mesh hidden and primitives (cones, tori, spheres) mounted on its bones (`attachSciFiChassis` in `src/game/view/actors/enemyMesh.ts`). That is the one animated path, and its look is what the reference review scored low.
- The nine files in `public/assets/characters/` (`standin`, `runner`, `enforcer`, `heretic`, `merchant`, ...) are skinned to the 41-joint rig and take their 51 clips from `anim_medium.glb`; they use 4,005 to 5,934 triangles and 1024 textures (5.6 MB of GPU texture each).
- Clip speeds do not fit the sim speeds: with the stride rule of `animate.ts` (`speed / clipSpeed x 1.7 / figure height`, clamped to 0.55 to 1.7) a stand-in at 3.2 m/s needs 0.58 on `Running_A` and 1.89 on `Walking_B`, and a heretic at 3.0 m/s needs 0.57 or 1.77. The feet slide at either choice.
- The atlas-09 mechs (bead notes, pipeline trial 19 Dec 2026) all fail the 8k-triangle budget after rig-safe simplification (10.5k to 17.2k) and have 4 to 5 materials; the provenance question (image-to-3D) is the owner's.

There is no written bar a model must pass, so each batch of models has been judged by eye. This change writes the bar, the check, the review scene and the order of replacement.

## What Changes

- A quality bar for every enemy, boss, NPC and drone model: skinned to a shared skeleton, the clips it needs, blend times, foot-slide limit, triangle, joint, material and texture budgets by class, a LOD rule.
- `scripts/asset-lint.mjs` learns the classes and checks joints and required bones, so the bar is a command, not an opinion.
- A review sheet in the debug view that plays every clip of every model at three distances.
- Order of replacement, by how often the player sees the model.
- Not repeated: the hero (`hero-k04-rebuild`), boss silhouettes and the six boss designs (`six-boss-archetypes`; this change supplies their animation and budget bar), asset sources (`assets-sourcing`), placement (`enemy-placement`).

## Capabilities

### New Capabilities
- `actor-mesh-quality`: the bar, budgets, clips, blends, foot slide, LOD, review scene, order.

### Modified Capabilities

None in `openspec/specs/`.

## Impact

- Code: `scripts/asset-lint.mjs` (classes, bone check), `src/game/view/actors/anim-table.ts` and `tuning.ts` (clip names, speeds), `src/game/view/actors/enemyModels.ts` (registry keeps only passing models), `src/game/hud/debug/atlasTabs.ts` (review sheet), `assets-src/SOURCES.md`.
- Tests: `tests/unit/actors/meshBar.test.ts` (lint on every registered file), `tests/browser/actorReview.browser.test.ts`.
- Assets: new skinned models come only from `assets-sourcing` sources or are made in code; nothing is copied from demos (AGENTS.md rule 7). Atlas-09 stays unused until the owner decides (design).
- Look change: owner signs off each batch (AGENTS.md rule 13).
