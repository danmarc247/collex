# Design: Intensive Performance, First-Zone Loading, Stress Benchmark Room & Hand-Crafted Polish

Links to binding architecture rules in [AGENTS.md](../../../../AGENTS.md) and budgets in [GAME.md](../../../../GAME.md).
Applicable skills: `superpowers`, `performance-budgets`, `threejs-webgpu-tsl`, `game-systems`, `game-audio`, `ink-story`, `ui-input-accessibility`, `progressive-loading`, `test-strategy`, `verify-game`.

## System Changes
1. **Simulation (`src/sim/`)**:
   - Fast `fillField` with cached `navMask` + `ROOMY_LUT`, zero-clone `LevelSchema` / `buildSector` validation.
   - Eliminate per-kill walkable-tile deep clones in `sectorClearance.ts` / `sectorFloorDescent.ts` and `e.get()` polling in sector boss steps + `bossChoreography` + Sectors III–V behaviors.
   - Single-pass `collide.ts` fast exit, lazy/deduped `lineOfSight`, O(K) `EnemyIndex.firstTouch`, shared `createQuery(...)` constants, `observations.ts` compare-before-allocate & lazy `props`.
   - 12 verified exploit fixes + varied non-formulaic item flavor lines in `src/sim/items/flavor.ts`.
2. **3D Engine & Views (`src/engine/`, `src/game/view/`)**:
   - Split wall vertical sides (`MeshStandardNodeMaterial`) and flat unwalkable ceiling caps (`MeshBasicNodeMaterial`, position-only, greedy-merged interior void quads).
   - Deduplicate `tslClouds`/`tslRust` noise in `tslTextures.ts`; uniform-per-instance `If/ElseIf` in `SpriteBatch`, `DecalBatch`, `ailmentSurface`; `uWorldSize` uniform in `floorMask.ts` & `paintLayer.ts` for `ShaderKeeper` hits; inline 3-tap `rgbShift` in `look.ts`.
   - Fix `crowdDraw` `kitAnimated`/corpse cache, skip flying-kit mixers, prune 18 IK bones & constant `.position` tracks, `WorldTextLayer` LRU + CPU glyph stamps, `PaintLayer` pre-baked stamps, `foundryHazardView` instancing (76 -> <= 10 draws), `addUpdateRange` ×10, duplicate `QuarksFx` removal.
   - Fix all P0/P1 Three.js r188 & lifecycle bugs: ref-counted `sharedWeaponCache`, stop disposing shared `'core'` textures, `playerGlowRig.light.visible = true` with `intensity = 0`, `CharacterRig` `skeleton.dispose()`, GLTF disposal in 5 loaders, `residencyTracker`-managed `bossCache`, async disposal guards, `travel()`/`build()` serialization, remove unused `buildMeshBvh()`.
   - Distinct per-hub light fixtures & lived-in asymmetric prop clusters across Outposts II–V.
3. **First-Zone Loading & Title Preload (`src/game/boot/`, `src/game/game/`, `src/game/overlays/`)**:
   - Remove artificial `loadingScreen.show` + sequential `deps.persist()` waterfalls in `levelViews.ts` / `zonePreloadOverlay.ts`.
   - Filter `prepareProps()` by present `PropKind`s and skip boss warmup on `zone0_prologue`.
   - Render Title screen immediately without waiting on heavy audio IR synthesis or unused modules, then progressively pre-fetch & pre-decode Zone 0 and Outpost-04 assets in idle slices using a concurrent `FilePrefetcher`.
4. **HUD, Audio, Dialogue & Debug Stress Room (`src/game/hud/`, `src/game/hudSync/`, `src/engine/audio/`, `story/`)**:
   - Memoize `loadRoster()`, GPU-composited bar fills, JS DOM value caches, eliminate per-frame `querySelector`/`URLSearchParams`/`listSkillPool`, zero-alloc audio mix & burst caps, flat `Int8Array` minimap fog, fix fixed-step `alpha > 1` accumulator overflow.
   - Add `src/game/hud/debug/stressBenchTab.ts` + live lightweight telemetry HUD for progressive enemy pressure ramping.
   - Polish `story/*.ink`, `narrator.ts`, `stations.ts`, `dialogueTyping.ts`, `conversation.ts`, `dialogueVoice.ts`, and apply the 5 anti-AI-style craft upgrades (hub titles/station names, white-mode HUD header contrast, stencil/editorial typography).
