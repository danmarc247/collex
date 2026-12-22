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

### 6. Order of the splits (22 Dec 2026)
The owner asked on 22 Dec 2026: "modularize a lot". 25 source files have more than 1,300 lines, and the same few files change on almost every open branch: `game.ts` in 41 commits within three days, `hud.css` 32, `hud/index.ts` 29, `level/index.ts` 28, `combat.ts` 22, `step.ts` 19.

Options:
- **All at once, now:** nine open branches would conflict in nearly every file.
- **After all other work:** new code keeps growing the big files, and sessions keep colliding in them.
- **In two rounds (chosen):** first the large files nobody edits, at once; then the shared files, right after the common batch-2 is on `main`, in a short window in which only one session writes them.

Round 1, no open branch touches them: the rosters of Sectors II to V, `outpostServices.ts`, `skillCatalog.ts`, `craftingParadox.ts`, `characterMath.ts`, `bossTelegraphs.ts`, `sounds.ts`, `ai/bossChoreography.ts`.

Round 2, one file per commit: `step.ts` (ordered phases), `game.ts` (boot, loop, commands, scene change, view sync, one module per outpost), `hud.css` (one style sheet per panel), `hudSync.ts` (one feed per panel), `create.ts`, `save.ts` and `flow*.ts` (one module per Sector), `combat.ts`, `actors/index.ts`, `level/index.ts`, `strings.ts`, `tuning.ts` (one file per area), then `act2FoundryHazards.ts`, `trapsAndDestructibles.ts`, `hubBountyPanel.ts`, `skills.ts`, `sector3Progress.ts`, `generate.ts`.

Rules for every split:
- No change in behaviour: the same exports through the old path, the same goldens, snapshots and random draws in the same order.
- One commit per file, so a problem can be reverted alone.
- Modules nothing imports (`Collex-dcke`) are not split; they get deleted or wired up first.
- A size check holds the result: a new source file has at most 500 lines, and a file above that may shrink but not grow.

The size check (`scripts/file-size-check.ts`, part of `npm run architecture:check`):

Problem: nine open branches started before the check and still grow large files. An exact limit stored today fails when they are merged, although nobody did anything wrong.

- **Add the check after batch-2:** no false alarm, but until then nothing stops new large files.
- **Warn only:** never blocks a merge, and is ignored like most warnings.
- **Exact limits now, one command for old branches (chosen):** the check fails from the start. After merging a branch that started before the check came to main (`c4dfddc`), run `npm run size:check -- --rebaseline` once; nobody else uses it, and the error message says so. The higher limits are then visible in the diff of `engineering/file-size-limits.json`. In everyday work only `--write` is used, which lowers limits and never raises them.

Second question, how strictly limits follow a shrinking file:

- **Always exact:** every removed line needs a limit update, so branches that touch `game.ts` conflict in the limits file as well.
- **Never demanded:** a file split from 1,800 to 900 lines may silently grow back.
- **With slack (chosen):** the check asks for a lower limit once a file is 50 lines or more below it, or no longer needs one.
