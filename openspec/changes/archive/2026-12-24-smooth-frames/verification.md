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

The measurements are in `design.md`.
