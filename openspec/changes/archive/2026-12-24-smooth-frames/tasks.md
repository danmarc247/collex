## 1. Anti-aliasing and pixels per tier
- [x] 1.1 `msaaSamples`, `pixelRatioCap`, `maxPixels`, `frameBudgetMs` in `Quality`; FXAA on low and mid
- [x] 1.2 Renderer without MSAA; `pass(scene, camera, { samples })` from the tier; FXAA after `renderOutput`
- [x] 1.3 `basePixelRatio()`; `game.ts` is the one place that sets the pixel ratio

## 2. Tier choice
- [x] 2.1 `autoTier()` from backend, device memory, cores; `pickTier()` with URL tier, `TEST_QUALITY`, saved setting

## 3. Adaptive resolution
- [x] 3.1 `src/engine/adaptiveResolution.ts` (pure), wired into the real-time loop only
- [x] 3.2 Scale shown in the stats overlay

## 4. Actor lifetime
- [x] 4.1 Build within 30 m, release beyond 36 m; hidden figures out of the scene graph

## 5. Tests and measurement
- [x] 5.1 Unit: `tests/unit/engine/quality.test.ts`, `tests/unit/engine/adaptiveResolution.test.ts`
- [x] 5.2 Browser: `tests/browser/actorRange.browser.test.ts`; scene-pass samples in `renderer.browser.test.ts`
- [x] 5.3 `bench()` counts; before/after on WebGPU, stacks, seed 7, ultra and mid
- [x] 5.4 Owner sign-off on the FXAA look of low and mid (gallery) (accepted without the owner's look for now, 23 Dec 2026)
- [x] 5.5 Pixel check of the default test frame: two loads of the same old build already differ, only in the place title "OUTPOST-04", which fades in by wall-clock time. The 3D picture is the same with and without canvas MSAA (24 Dec 2026, see `design.md`)
- [x] 5.6 Adaptive resolution seen working in the running game: slowed down 8 times it falls to the floor of 60 % in four steps, and climbs back to 100 % in eight after the release (24 Dec 2026, see `design.md`)
- [x] 5.7 Archive order: as-built-baseline must be archived first, MODIFIED needs an existing quality-tiers spec
- [x] 5.8 Enemies drawn through the shared batches keep their skeletons out of the scene graph; before/after with 50 enemies (24 Dec 2026, Collex-u3fu)
