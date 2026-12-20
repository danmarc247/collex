# Design: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Architecture & Design Pattern

### 1. Memory & State Isolation (`src/sim/`)
- Remove module-scope `Map` and `Set` collections from simulation files (e.g., `src/sim/systems/tactics.ts`, `src/sim/usage.ts`).
- Store session state either in ECS component traits attached to entities or inside `WeakMap<World, StateObject>` instances managed by the simulation runner.
- When a `Sim` world instance is torn down, garbage collection reclaims all sidecar state automatically with zero cross-world leakage.

### 2. Lifecycle & Abort Signals (`src/engine/`, `src/game/`)
- Standardize all event listeners and observers (`ResizeObserver`, `MediaQueryList`, `window`, `document`) to accept an `AbortSignal` via `AbortController`.
- Implement `Disposable` (`dispose(): void`) across engines, viewports, tickers, and HUD controllers that aborts signals and removes listeners cleanly.
- Expand `AssetResidencyTracker` in `src/engine/assets/memoryBudget.ts` and `loader.ts` to track character skeletons, animation clips, surface textures, and prop caches, verified through a strict 20-cycle create/dispose soak test.

### 3. Adapter Isolation & Dependency Cruiser
- Maintain clear adapter modules for external libraries (`gsap`, `d3`, `animejs`, `inkjs`, `tone`, `zzfx`, `xstate`, `three/webgpu`).
- Enforce dependency rules in `.dependency-cruiser.cjs` so feature modules never import external libraries directly.
- Route `src/game/hud/debug/librarySamples.ts` and similar debug inspectors through `src/engine/audio/` and `src/game/story/` adapters.

### 4. Data-vs-Logic Decomposition
- Identify modules exceeding 800 lines (rosters, outpost services, skill catalogs, destructibles, boss choreography, character math).
- Extract raw data tables, stat dictionaries, and configuration lists into pure declarative `*.data.ts` files.
- Keep operational logic in concise behavioral modules (`<500` lines each).

### 5. Composable Pipelines & Registries
- Replace hardcoded function calls in `src/sim/step.ts` and `src/game/hud/index.ts` with extensible registration registries (`registerSimPhase`, `registerHudWidget`) supporting explicit execution priorities and `Disposable` teardown.
