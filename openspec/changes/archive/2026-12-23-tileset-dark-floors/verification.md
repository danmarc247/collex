# Verification Traceability (`tileset-dark-floors`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Complete mapping across 21 tilesets | `tests/unit/view/floorSurfaces.test.ts` | Collex-5df | PASS (2026-12-23) All 21 places have a registered scan; the three Zones of every Sector differ. |
| Mean-normalized tinting | `tests/browser/floorTileset.browser.test.ts` | Collex-5df | PASS (2026-12-23) The mean of all 16 shipped colour maps was measured in Chromium and matches the stored value within a quarter. |
| Retain and release lifecycle | `tests/browser/assetMemorySoak.browser.test.ts`, `tests/unit/engine/assetMemoryBudget.test.ts` | Collex-5df | PASS (2026-12-23) 20 Sector unloads restored texture counts and estimates. |
| Dark vs high-key biome contrast | `tests/unit/view/floorSurfaces.test.ts` | Collex-5df | PASS (2026-12-23) Black void without fog; environment light below half of White Void and a weaker fill. |
| Solid opaque floor material properties | `tests/unit/view/floorSurfaces.test.ts` | Collex-5df | PASS (2026-12-23) 21 of 21 floors are opaque, do not move vertices and use the scanned normal map. |
| Reference level draw-call budget | `tests/browser/levelView.browser.test.ts` | Collex-5df | PASS (2026-12-23) At most 110 draw calls. |

## Additional checks outside the current scenarios

- Owner sign-off on chiaroscuro darkness vs GAME.md exposure guard — Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review — Collex-5df — Owner approved the visual design on 2026-12-22 (Collex-qy1a). Backend capture checks remain separate.

Owner review 22 on 23 December 2026 — Change approved once applied. Keep the dark image and adjust the reference exposure guard around mean 44.

Decision 22 applied. The reference passed at mean 44.47 with 14.04% crushed and 0.0015% clipped. Lighting is unchanged.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/assetMemorySoak.browser.test.ts`
- `tests/browser/floorTileset.browser.test.ts`
- `tests/browser/levelView.browser.test.ts`
- `tests/unit/engine/assetMemoryBudget.test.ts`
- `tests/unit/view/floorSurfaces.test.ts`

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
