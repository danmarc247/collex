# Verification: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Core assets remain resident | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Load sector async chunk | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Evict inactive sector VRAM | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Preload and compile before render | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |
| Monitor cache stats and verify zero leaks | Planned check in `tests/unit/engine/residencyManifest.test.ts` | Collex-lmux | Pending |

## Original test plan

- `S-01` — Core assets remain resident — Planned unit test (`tests/unit/asset-core-residency.test.ts`)
- `S-02` — Load sector async chunk — Planned unit test (`tests/unit/sector-loader.test.ts`)
- `S-03` — Evict inactive sector VRAM — Planned unit test (`tests/unit/memory-budget-eviction.test.ts`)
- `S-04` — Preload and compile before render — Planned browser integration test (`tests/browser/preload-compile.test.ts`)
- `S-05` — Monitor cache stats and verify zero leaks — Planned Playwright soak test (`tests/e2e/asset-memory-soak.spec.ts`)
