# Proposal: Long-Term Architectural Modularity, Replaceability & Resource Dereferencing Governance

## Problem Statement
As the Collex codebase scales across multiple sectors, rosters, services, and simulation loops, accumulated technical debt around module-level mutable state, ad-hoc event listeners, direct library coupling, monolithic files (>800 lines), and rigid wiring in core step/HUD pipelines threatens memory safety, test isolation, clean tree-shaking, and multi-world determinism.

## Proposed Solution
Establish strict governance and refactoring specs ensuring:
1. **Zero Module-Level Mutable State in `src/sim/`**: Eliminate strong module-level caches in favor of ECS world traits or `WeakMap<World, T>` for 100% memory reclaim upon simulation disposal.
2. **Uniform `AbortController` & `Disposable` Resource Lifecycle**: Standardize DOM and global listener cleanup via `AbortController` signals and `Disposable` interfaces, extending `AssetResidencyTracker` with a 20-cycle soak test.
3. **100% Third-Party Library Replaceability**: Enforce single-file adapter isolation for `gsap`, `d3`, `animejs`, `inkjs`, `tone`, `zzfx`, `xstate`, and `three/webgpu`, routing all direct calls through adapters.
4. **Data-vs-Logic Decomposition**: Split monolithic files (`>800` lines) into pure declarative `*.data.ts` tables and focused behavioral modules (`<500` lines).
5. **Composable Sim Phase Pipeline & HUD Slot Registry**: Introduce deterministic, ordered phase and widget registration patterns to eliminate hub bloating.
