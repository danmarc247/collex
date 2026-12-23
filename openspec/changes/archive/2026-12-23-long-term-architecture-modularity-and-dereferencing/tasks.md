# Tasks: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## 1. Zero Module-Level Mutable State in Simulation
- [x] 1.1 Refactor `src/sim/systems/tactics.ts` to replace `rallyByPack` module-level `Map` with ECS component traits or `WeakMap<World, T>`
- [x] 1.2 Isolate library usage from simulation state. `src/sim/usage.ts` exports only `markUsed`. The bounded diagnostics counter spans sessions of play within one page and stores no world references. Per-world caches use weak keys (1.1 and 1.3).
- [x] 1.3 Add unit tests verifying zero cross-world state leakage and 100% garbage collection after simulation world destruction

## 2. Uniform AbortController and Disposable Resource Lifecycle
- [x] 2.1 Standardize `src/engine/input.ts`, `viewportCache.ts`, and `ticker.ts` to use `AbortController` signals for all DOM and global listeners
- [x] 2.2 Standardize `src/game/hud/index.ts` and `rigViewport.ts` to implement `Disposable` with signal abortion
- [x] 2.3 Expand `AssetResidencyTracker` in `src/engine/assets/memoryBudget.ts` and `loader.ts` to track character and animation caches
- [x] 2.4 Implement and run a 20-cycle create/dispose soak test verifying memory stability and asset eviction

## 3. Third-Party Library Isolation via Adapters
- [x] 3.1 Audit dependency-cruiser rules in `.dependency-cruiser.cjs` to enforce adapter-only imports for `gsap`, `d3`, `animejs`, `inkjs`, `tone`, `zzfx`, `xstate`, and `three/webgpu`
- [x] 3.2 Refactor `src/game/hud/debug/librarySamples.ts` to route all audio and story library calls through `audio/` and `story/` adapters

## 4. Data-vs-Logic Decomposition for Large Modules
- [x] 4.1 Decompose monolithic roster and outpost service modules into declarative `*.data.ts` tables and focused behavioral files under 500 lines
- [x] 4.2 Decompose skill catalogs, destructibles, and character math files into pure data tables and concise logic modules

## 5. Composable Simulation Phases and HUD Slot Registry
- [x] 5.1 Implement a typed registration registry for simulation phases with explicit execution order and `Disposable` lifecycle support
- [x] 5.2 Implement a typed widget slot registry for HUD components to eliminate direct hub wiring
- [x] 5.3 Run full verification suite including typecheck, linter, tests, and OpenSpec strict validation

## 6. Shared files and size check (order in `design.md` section 6)
- [x] 6.1 Add a file size check to `npm run lint` or `architecture:check`: at most 500 lines for new files in `src/`, and a stored limit per larger file that may only go down
- [x] 6.2 After batch-2: split `game.ts`, `hud.css`, `hudSync.ts` and `strings.ts` by panel, scene and outpost
- [x] 6.3 After batch-2: split `create.ts`, `save.ts`, `flow*.ts` and `tuning.ts` by Sector and area
- [x] 6.4 After batch-2: split `combat.ts`, `actors/index.ts`, `level/index.ts` and the remaining files above 800 lines
