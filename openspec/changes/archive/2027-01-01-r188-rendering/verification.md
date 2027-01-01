# Proposal review

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Measured frame | `tests/unit/engine/gpuTime.test.ts` | Collex-nyvl.1 | Passed 2026-12-30. Real card: `gpuMs` with median and spread in every run of the bench, start values in `$S/BRIEF.md` |
| No timer in the browser | `tests/unit/engine/gpuTime.test.ts` | Collex-nyvl.1 | Passed 2026-12-30. Bench, overlay and `scripts/profile-webgpu.mjs` say "not available" |
| Zone changes | `tests/browser/zoneMemory.browser.test.ts` (Sector I; all five with `VITE_ZONE_MEMORY=1`) | Collex-nyvl.2 | Passed 2026-12-30. Five Sectors, three rounds each: byte for byte the same after rounds 1, 2 and 3 (130 to 166 MB). Run again for this record: Sector I |
| Dark ramp | `tests/browser/dither.browser.test.ts` | Collex-nyvl.3 | Passed 2026-12-30 with and without edge smoothing. Longest run 181 to 38 (grey), 172 to 21 (blue) |
| Neon in a corner | `tests/browser/contactShade.browser.test.ts` | Collex-nyvl.4 | Passed 2026-12-30. Before: the tube lost 5 of 255 and lamp light on the floor 23 |
| Two hues in one Zone | `tests/browser/localLight.browser.test.ts` | Collex-nyvl.5 | Passed 2026-12-30. Hue 0.613 beside 0.612 (light), 0.984 beside 0.984 (accent) |
| No third hue | `tests/unit/view/localLight.test.ts` | Collex-nyvl.5 | Passed 2026-12-30 for all 21 places. Fire is left out |
| Contact shade by place | `tests/browser/contactShade.browser.test.ts`, `tests/unit/game/contactShadeByPlace.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 |
| Browser without the feature | `tests/browser/liveScreens.browser.test.ts` | Collex-nyvl.9 | Passed 2026-12-30 |
| Leaving the scene | `tests/browser/recording.browser.test.ts` | Collex-nyvl.10 | Passed 2026-12-30 |
| Walking away from a prop | `tests/browser/detailCrossfade.browser.test.ts`: prop and landmark walks stay below the per-frame change limit, finish at the far image, leave no holes, and add no shader programs after warm-up | Collex-nyvl.6 | Passed 2026-12-30 |
| Standing in the band | `tests/browser/detailCrossfade.browser.test.ts`: repeated prop and landmark frames are identical; `tests/browser/crossfadeMask.browser.test.ts`: complementary masks | Collex-nyvl.6 | Passed 2026-12-30 |
| Crowd in the band | `tests/browser/crowdCrossfade.browser.test.ts`: 60 bodies across mid/high/ultra; same-fixture full-only and crowd-only draw-call baselines; crowd geometry <=10% of full; stable shader-program count through rank changes | Collex-nyvl.7 | Passed 2026-12-30 |
| Table values | `tests/unit/engine/quality.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Tiers are ordered | `tests/unit/engine/quality.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| One anti-aliasing per tier | `tests/unit/engine/quality.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Scene pass samples follow the tier | `tests/browser/renderer.browser.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Values | `tests/browser/renderer.browser.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Every stage on WebGL 2 | `tests/browser/renderer.browser.test.ts` | Collex-nyvl.4 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |

## Other records of the tasks

- Field prop detail bodies: `tests/unit/detail/propDetail.test.ts`, `tests/browser/detailCrossfade.browser.test.ts`. Pass: every non-rubble kind has a paired economy body sourced from `scripts/blender/kit/`; high/ultra crossfade it, compact tiers keep one body
- Real-GPU profile: `$S/gpu/bench.sh corroded_noir white_void`, 3 WebGPU runs per Zone, ultra. Current build: median fight GPU time 3.41 ms (Corroded Noir) / 3.26 ms (White Void); current counters 121 / 97 draws and 645k / 673k triangles. Worst frame reached 82.2 / 33.9 ms. The older A build lacks GPUTimer, and its scene counters differ by +23 / +17 draws and +338k / +362k triangles; shared-workspace changes make this A/B delta non-attributable to crossfade.
The December images in `review/2026-12-30/crossfade/` are supplemented by the paired captures below.
- Typecheck: `npm run typecheck`. Stopped by unrelated `Quaternion._onChange` access in `src/game/view/actors/character.ts` and five `generatedMedia.test.ts` diagnostics (`wallReel`, `Tier`, and `LightWallEntry.plate`); no diagnostics in the crossfade paths.

## 3.3 — Density trials, 1 January 2027

Brave WebGPU, 1920 × 1080 ultra, seed 7, 50 added enemies, 300 measured frames after warm-up. These were temporary instrumented builds. The decision threshold was a 10% GPU saving in the densest fight.

[Density trials](comparison.md)

Registering atlases on five Forge and six Noir batches took 6.695 and 6.138 ms respectively. The final counters showed zero active impostors, so those timings cannot establish card cost. A separate forced standalone impostor trial on six Forge and four Noir meshes measured 4.906 versus 4.881 ms in Forge and 3.245 versus 4.423 ms in Noir using its own controls. Most replacements were animated outlines, so the faster Noir result also lost contour fidelity. Concurrent tests add timing noise. Neither trial met the Forge threshold. Keep the existing crossfade and ship neither experimental path.

## Rendering checks on 1 January 2027

Local WebGPU captures in `review/2027-01-01/rendering/` compare the same high tier with contact shading, local light and detail transitions disabled and enabled. The controls are feature switches in a temporary build. They do not reconstruct an older release. The pairs use the `contact-shade`, `neon-on-bodies` and `detail-crossfade` review jumps.

The 12-second `crossfade.mp4` shows the hard switch on the left and the current transition on the right. The hero walks from x 5.31 to the crate at x 36.11, pauses against it and returns. Each side contains 180 frames with four simulation ticks per frame. `positions.txt` records matching sample positions. This checks the moving camera and visible props and enemies. The clip does not isolate a landmark transition.

### Release check on 1 January 2027

`npm run verify` passed on `c0eeef8c1`. There were 9,940 unit, 1,967 Chromium and 110 end-to-end passes, with 13 unit and 103 browser cases skipped. The trace check covered 326 rows with no gaps. The deployed models match the build in the Dreadnought and court stand-in samples.
