# Verification: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Core assets remain resident | `tests/unit/engine/assetMemoryBudget.test.ts` | Collex-q3a1 | PASS (2026-12-23, d6b6ed7f+local) Core surfaces, the hero and shared animations survived a sector transition. This test covers residency, not boot transfer size. |
| Load sector async chunk | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Evict inactive sector VRAM | `tests/unit/engine/assetMemoryBudget.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-q3a1 | PASS (2026-12-23, d6b6ed7f+local) Low mounted with 512 MiB before the fix. Chromium now selects the correct budget for all five tiers. Scope changes dispose inactive resources once. |
| Preload and compile before render | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Monitor cache stats and verify zero leaks | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |

## Original test plan

- `S-01` — Core assets remain resident — Planned unit test (`tests/unit/asset-core-residency.test.ts`)
- `S-02` — Load sector async chunk — Planned unit test (`tests/unit/sector-loader.test.ts`)
- `S-03` — Evict inactive sector VRAM — Planned unit test (`tests/unit/memory-budget-eviction.test.ts`)
- `S-04` — Preload and compile before render — Planned browser integration test (`tests/browser/preload-compile.test.ts`)
- `S-05` — Monitor cache stats and verify zero leaks — Planned Playwright soak test (`tests/e2e/asset-memory-soak.spec.ts`)
