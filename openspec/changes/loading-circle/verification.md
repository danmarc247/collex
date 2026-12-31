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
