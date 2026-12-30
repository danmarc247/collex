# Proposal review

Replace each planning check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Measured frame | `tests/unit/engine/gpuTime.test.ts` | task 1.1 | Passed 2026-12-30. Real card: `gpuMs` with median and spread in every run of the bench, start values in `$S/BRIEF.md` |
| No timer in the browser | `tests/unit/engine/gpuTime.test.ts` | task 1.1 | Passed 2026-12-30. Bench, overlay and `scripts/profile-webgpu.mjs` say "not available" |
| Zone changes | `tests/browser/zoneMemory.browser.test.ts` (Sector I; all five with `VITE_ZONE_MEMORY=1`) | task 1.2 | Passed 2026-12-30. Five Sectors, three rounds each: byte for byte the same after rounds 1, 2 and 3 (130 to 166 MB) |
| Dark ramp | `tests/browser/dither.browser.test.ts` | task 2.1 | Passed 2026-12-30 with and without edge smoothing. Longest run 181 to 38 (grey), 172 to 21 (blue) |
| Neon in a corner | `tests/browser/contactShade.browser.test.ts` | task 2.2 | Passed 2026-12-30. Before: the tube lost 5 of 255 and lamp light on the floor 23 |
| Two hues in one Zone | `tests/browser/localLight.browser.test.ts` | task 2.3 | Passed 2026-12-30. Hue 0.613 beside 0.612 (light), 0.984 beside 0.984 (accent) |
| No third hue | `tests/unit/view/localLight.test.ts` | task 2.3 | Passed 2026-12-30 for all 21 places. Fire is left out |
| Contact shade by place | `tests/browser/contactShade.browser.test.ts`, `tests/unit/game/contactShadeByPlace.test.ts` | task 2.2 | Passed 2026-12-30 |
| Browser without the feature | Planned in task 4.1 | task 4.1 | Open |
| Leaving the scene | Planned in task 4.2 | task 4.2 | Open |
| Walking away from a prop | `tests/browser/detailCrossfade.browser.test.ts`: prop and landmark walks stay below the per-frame change limit, finish at the far image, leave no holes, and add no shader programs after warm-up | task 3.1 | Pass: 5 browser tests |
| Standing in the band | `tests/browser/detailCrossfade.browser.test.ts`: repeated prop and landmark frames are identical; `tests/browser/crossfadeMask.browser.test.ts`: complementary masks | task 3.1 | Pass: 13 browser tests |
| Field prop detail bodies | `tests/unit/detail/propDetail.test.ts`, `tests/browser/detailCrossfade.browser.test.ts` | task 3.1 | Pass: every non-rubble kind has a paired economy body sourced from `scripts/blender/field_lod.py`; high/ultra crossfade it, compact tiers keep one body |
| Crowd in the band | `tests/browser/crowdCrossfade.browser.test.ts`: 60 bodies across mid/high/ultra; same-fixture full-only and crowd-only draw-call baselines; crowd geometry <=10% of full; stable shader-program count through rank changes | task 3.2 | Pass: 3 browser tests; 5 unit tests; 14 draw calls per tier, 10,750 crowd triangles over 156,020 full triangles (+6.89%) |
| Real-GPU profile | `$S/gpu/bench.sh corroded_noir white_void`, 3 WebGPU runs per Zone, ultra | tasks 3.1–3.2 | Current build: median fight GPU time 3.41 ms (Corroded Noir) / 3.26 ms (White Void); current counters 121 / 97 draws and 645k / 673k triangles. Worst frame reached 82.2 / 33.9 ms. The older A build lacks GPUTimer, and its scene counters differ by +23 / +17 draws and +338k / +362k triangles; shared-workspace changes make this A/B delta non-attributable to crossfade. |
| Review gallery and motion clip | GPU captures under `review/2026-12-30/crossfade/` | tasks 3.1–3.2 | Open: before/after captures at the prop, enemy and landmark bands, plus a scripted movement clip. The first baseline attempt lacked the development test hook; the staged baseline was rebuilt with it, but the shared GPU lock is currently held by asset renders, so no comparable captures were produced. |
| Typecheck | `npm run typecheck` | tasks 3.1–3.2 | Blocked by unrelated `Quaternion._onChange` access in `src/game/view/actors/character.ts` and five `generatedMedia.test.ts` diagnostics (`wallReel`, `Tier`, and `LightWallEntry.plate`); no diagnostics in the crossfade paths. |
| Table values | `tests/unit/engine/quality.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Tiers are ordered | `tests/unit/engine/quality.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| One anti-aliasing per tier | `tests/unit/engine/quality.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Scene pass samples follow the tier | `tests/browser/renderer.browser.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Values | `tests/browser/renderer.browser.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
| Every stage on WebGL 2 | `tests/browser/renderer.browser.test.ts` | task 2.2 | Passed 2026-12-30 (unchanged scenario of the modified requirement) |
