# Verification: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

| Scenario ID | Scenario Title | Planned Test / Verification Method |
|---|---|---|
| `S-01` | Core assets remain resident | Planned unit test (`tests/unit/asset-core-residency.test.ts`) |
| `S-02` | Load sector async chunk | Planned unit test (`tests/unit/sector-loader.test.ts`) |
| `S-03` | Evict inactive sector VRAM | Planned unit test (`tests/unit/memory-budget-eviction.test.ts`) |
| `S-04` | Preload and compile before render | Planned browser integration test (`tests/browser/preload-compile.test.ts`) |
| `S-05` | Monitor cache stats and verify zero leaks | Planned Playwright soak test (`tests/e2e/asset-memory-soak.spec.ts`) |
