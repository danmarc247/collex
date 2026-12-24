# Verification for smooth-frames

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Table values | `tests/unit/engine/quality.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. All eleven fields checked for each tier, including revised shadow and pixel budgets. |
| Tiers are ordered | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 5ceb9c46 — Tiers are ordered |
| One anti-aliasing per tier | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — no tier runs both |
| Scene pass samples follow the tier | `tests/browser/renderer.browser.test.ts` | Collex-ukb | Vitest Chromium passed 2026-12-22 at 5ceb9c46 — The scene pass takes its MSAA samples from the tier, not from the renderer |
| Test mode | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a test run keeps the golden frame: low content, 4x MSAA, no FXAA, 1.75 cap |
| URL forces a tier | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a URL tier wins, in test mode too; then the saved setting; auto asks the device |
| Auto means ultra | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — auto: strong WebGPU device gets ultra, limits lower it |
| Auto on the fallback | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — auto: strong WebGPU device gets ultra, limits lower it |
| Pixel ratio cap | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a small retina window on ultra keeps 1.75x |
| Big screen | `tests/unit/engine/quality.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a full-screen 5K canvas does not render at 1.75x on ultra |
| On budget | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — frames on a 60 Hz display at budget never change the scale |
| A 60 Hz display on ultra | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a 60 Hz display never counts as over an 8.3 ms budget |
| Slow frames | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — frames at 33 ms for about a second step the scale down by 0.9 |
| Floor | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — sustained slow frames stop at the floor of 0.6 |
| Recovery and backoff | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — after load drops, the scale climbs back by 0.05 every 4 s, up to 1 · hysteresis: a step up followed by a quick step down doubles the wait before the next step up |
| Stall | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — a stall (tab hidden, level load) is ignored |
| Far enemies are not built | `tests/browser/actorRange.browser.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — enemies beyond the build distance get no figure and return when the focus moves near |
| Figures return with the focus | `tests/browser/actorRange.browser.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — enemies beyond the build distance get no figure and return when the focus moves near |
| Hidden figures leave the graph | `tests/browser/actorRange.browser.test.ts` | Collex-ukb | Vitest passed 2026-12-22 at 80c6db36 — between build and release distance a figure is kept but out of the scene graph |
| Batched figures cost no scene nodes | `tests/browser/actorRange.browser.test.ts` | Collex-u3fu | Vitest Chromium passed 2026-12-24 — enemies beyond the build distance get no figure and return when the focus moves near |

## Picture of the default test frame, 24 December 2026

Chromium, WebGL 2 in software, 1024×768 at pixel ratio 2, seed 7, buffer 1433×1075. The commit before the
change (`0632d19c^`) and the change itself (`0632d19c`) were built with the packages of their own lock file.

| Compared | Pixels that differ, of 3,145,728 | Where |
|---|---|---|
| Before, two loads of the same build | 15,758 | place title only |
| After, two loads of the same build | 11,325 | place title only |
| Before against after | 15,758 | place title only |
| After, with and without canvas MSAA | 14,088 | place title only |
| Build of 24 December, repeated loads (a run of three, a run of two) | 0 within each run | none |
| Build of 24 December, with and without canvas MSAA | 0 | none |

The place title "OUTPOST-04" lies over the canvas and fades in by wall-clock time, so its opacity depends on
the moment of the screenshot. That was the different hash. Draw calls and triangles were equal in every load.
Neither the canvas without MSAA nor the later building of distant figures changes a pixel.

## 50 enemies, before and after task 5.8, 24 December 2026

Chromium 161, WebGL 2 on the physical GPU (ANGLE, D3D12, NVIDIA GeForce RTX 5090) under WSL, Tenement Row,
seed 7, tier mid. The machine was shared and busy (load 65 on 32 cores), so the absolute times are too high.
Old and new were therefore measured in turns, 16 rounds of 45 frames each.

| Measure | Before | After |
|---|---|---|
| Objects in the scene | 2,891 | 768 |
| CPU time per frame, median of the rounds | 18.4 ms | 15.2 ms |
| Saving in the same round, median | | 3.5 ms, faster in 16 of 16 rounds |
| `updateMatrixWorld`, own time per frame (one CPU profile each) | 2.61 ms | 0.92 ms |
| `project` (the renderer visits the scene), own time per frame | 1.40 ms | 0.14 ms |

The picture stays the same: plain figures, the kits of Sector II and Outpost-04 were compared at two moments
each, in software. Old against new differs by at most 8 pixels and one level more than two loads of the old
build.
