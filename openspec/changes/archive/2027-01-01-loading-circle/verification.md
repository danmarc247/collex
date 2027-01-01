# Automated coverage

The camera and loading checks below exercise the implementation. Hardware recordings and live timing reviews are tracked separately in Beads.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Title appears without a level | `tests/unit/engine/sceneShelf.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Start in the prepared place | `tests/unit/engine/sceneShelf.test.ts`, `tests/unit/game/levelViews.test.ts` | Collex-sc6h | Passed 2026-12-31 |
| Start somewhere else | `tests/unit/engine/sceneShelf.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Start builds the level | `tests/unit/game/levelViews.test.ts`, `tests/unit/game/loop.test.ts`, `tests/unit/game/placeDownloads.test.ts`, `tests/unit/game/entryAssets.test.ts`, `tests/unit/game/settleArrival.test.ts` | Collex-sc6h | Passed 2026-12-31 |
| HUD painted under cover and released on opening | `tests/browser/loadingCircle.browser.test.ts`, `tests/browser/arrivalHud.browser.test.ts` | Collex-sc6h | Passed 2026-12-31 |
| Calm loader | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Monotonic | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Start state | `tests/unit/hud/introLoader.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Circle does not answer | `tests/unit/hud/introLoader.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Glitches take turns | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Calm circle | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| The page stands still | `tests/browser/loadingCircle.browser.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| No jumps | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Work takes longer | `tests/unit/hud/loadingCircle.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Arrival | `tests/browser/loadingCircle.browser.test.ts`, `tests/unit/rulebook/camera-controls.test.ts` | Collex-t2fw | Passed 2026-12-30 |
| Boot Loader Rendering | `tests/unit/hud/loadingCircle.test.ts`, `tests/unit/engine/orbitalGlitchVariants.test.ts` | Collex-t2fw | Passed 2026-12-30 |

## Cold launch and first corridor

The six local launches in docs/engineering/early-loading-2026-12-31.md (baseline b8088dd68 and the prepared start) had median title times of 8654 and 8701 ms. Character creation to reveal fell from 2327 to 1919 ms. Across the same three runs per build, the numbers of page frame gaps longer than 100 ms were 10/9/10 and 9/9/8 respectively. The worst gaps were 388 and 445 ms. A faster reveal did not cure the pre-title stalls.

On 1 January a fresh Windows Brave WebGPU session at 1600 × 900 with 50 Mbit/s down, 10 Mbit/s up and 20 ms latency reached title at 12209 ms. The circle cleared 1646 ms after the click. From reveal at 16359 ms through the end at 29109 ms, no resource completed, and no createImageBitmap, HTMLImageElement.decode or decodeAudioData completion, shader module, render pipeline or GPU texture creation was observed on the page. Instrumentation recorded 309 decode and 435 GPU calls overall. It does not instrument arbitrary worker internals. The walk held S+D for 6.5 seconds and S for 3.5 seconds starting at 19083 ms. The 601 frame intervals during movement had median 16.6 ms, p95 17.8 ms and maximum 20.6 ms. No page errors. This check covers the first corridor only.

The paired cold launches are review/2027-01-01/arrival/base31.mp4 and fast31.mp4, encoded from the timestamped 31 December screencasts (20.77 and 20.40 s).
