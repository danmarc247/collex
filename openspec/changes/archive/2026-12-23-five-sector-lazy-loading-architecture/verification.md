# Verification: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Core assets remain resident | `tests/unit/engine/assetMemoryBudget.test.ts` | Collex-q3a1 | PASS (2026-12-23, d6b6ed7f+local) Core surfaces, the hero and shared animations survived a sector transition. This test covers residency; the cold-start walkthrough of `tests/e2e/title-before-level.spec.ts` measured 3.7 MB transferred at the title (23 Dec 2026, limit 5 MB). |
| Load sector async chunk | `tests/unit/engine/sectorRegistry.test.ts`, `tests/unit/build/bundleBudget.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-9fjm.2 | PASS (2026-12-23, 84cb675a+local) Chromium mounted a zone from each sector with one active bundle at reveal. Vite emitted five distinct dynamic chunks outside the static boot, view and prefetch graphs. The regenerated gallery preserved 168 mappings for 21 places. |
| Evict inactive sector VRAM | `tests/unit/engine/assetMemoryBudget.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-q3a1 | PASS (2026-12-23, d6b6ed7f+local) Low mounted with 512 MiB before the fix. Chromium now selects the correct budget for all five tiers. Scope changes dispose inactive resources once. |
| Preload and compile before render | `tests/unit/game/levelViews.test.ts`, `tests/browser/renderer.browser.test.ts`, `tests/unit/view/ditherRevealLevelWiring.test.ts` | Collex-9fjm.4 | PASS (2026-12-23, e7623e18+local) A delayed compile holds the opaque loading screen and prevents arrival. Chromium switches hit effects after warm-up with zero new shader links. Late landmarks are released after a floor download error. The separate orbital animation starts on arrival. |
| Monitor cache stats and verify zero leaks | `tests/browser/assetMemorySoak.browser.test.ts`, `tests/unit/engine/memorySoak.test.ts` | Collex-9fjm.5 | PASS (2026-12-23, 0827c305+local) Chromium rendered a prop and three surface maps for each of five sectors over four rounds. All 20 unloads restored the original texture and geometry counts, estimated bytes per scope and asset counts. Core map identity survived every unload. |

## Scope of the memory check

Run `npm run test:browser -- assetMemorySoak` with the Playwright provider. The test uses WebGL 2 and the same loader counters shown by the debug asset gallery. It checks actual renderer allocations alongside the estimates, with a persistent lit mesh as the baseline. This isolates the loader from unrelated gameplay objects. It does not measure total driver memory or a full campaign playthrough.

The cold-start actor test in `tests/browser/enemies.browser.test.ts` checks that the Enforcer template survives travel without relying on an earlier core preload. The nine cases in `tests/unit/engine/assetRecovery.test.ts` cover retries, overlapping requests and late completion after eviction.

## Original test plan

- `S-01` — Core assets remain resident — Planned unit test (`tests/unit/asset-core-residency.test.ts`)
- `S-02` — Load sector async chunk — Planned unit test (`tests/unit/sector-loader.test.ts`)
- `S-03` — Evict inactive sector VRAM — Planned unit test (`tests/unit/memory-budget-eviction.test.ts`)
- `S-04` — Preload and compile before render — Planned browser integration test (`tests/browser/preload-compile.test.ts`)
- `S-05` — Monitor cache stats and verify zero leaks — Planned Playwright soak test (`tests/e2e/asset-memory-soak.spec.ts`)
