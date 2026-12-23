# architecture-modularity-and-lifecycle Specification

## Purpose

Keep simulation state scoped to a world, release browser and rendering resources on teardown,
and isolate third-party dependencies. Small modules and ordered extension points let game
systems and HUD widgets evolve without adding new work to every frame coordinator.

## Requirements

### Requirement: Zero Module-Level Mutable State in Simulation
The simulation codebase SHALL NOT contain module-level mutable state collections such as global `Map` or `Set` instances for per-run tracking. All per-world sidecar data MUST be stored in ECS world components or `WeakMap<World, T>` instances so that destroying a simulation world guarantees 100% memory reclamation and zero cross-world state leakage.

#### Scenario: Simulation World Disposal Reclaims All Memory
- **WHEN** a simulation world instance is destroyed and garbage collected
- **THEN** all associated sidecar caches held in `WeakMap` or ECS components are instantly dereferenced without lingering module-level references

### Requirement: Uniform AbortController and Disposable Resource Lifecycle
All engine and game modules that attach event listeners to `window`, `document`, `ResizeObserver`, or `MediaQueryList` MUST bind them to an `AbortController` signal and invoke `abort()` within their `dispose()` method. Asset residency trackers MUST track character and animation caches alongside surfaces and props, verified by a 20-cycle create/dispose soak test.

#### Scenario: Module Disposal Cleans Up All DOM and Global Listeners
- **WHEN** an engine viewport, input controller, ticker, or HUD component is disposed
- **THEN** all attached event listeners and observers are automatically detached via `AbortController` signal abortion and memory budgets remain stable across 20 creation and disposal cycles

### Requirement: Third-Party Library Isolation via Adapters
All integrations with external libraries (`gsap`, `d3`, `animejs`, `inkjs`, `tone`, `zzfx`, `xstate`, `three/webgpu`) SHALL be isolated behind dedicated adapter modules. Direct imports of these libraries outside their designated adapters are strictly prohibited and enforced via dependency rules.

#### Scenario: Debug and Library Samples Route Through Adapters
- **WHEN** debug inspectors or library sample tools access audio, story, or animation utilities
- **THEN** they invoke the utility exclusively through approved adapter modules rather than direct library imports

### Requirement: Data-vs-Logic Decomposition for Large Modules
Modules exceeding 800 lines of code MUST be decomposed into pure declarative `*.data.ts` data tables and concise behavioral modules under 500 lines, enabling efficient tree-shaking, lazy loading, and conflict-free parallel editing.

#### Scenario: Large Rosters and Service Files Are Modularized
- **WHEN** sprawling roster, outpost service, or skill catalog modules are compiled or inspected
- **THEN** static tables are isolated in `*.data.ts` files while behavioral logic remains in focused modules under 500 lines

### Requirement: Composable Simulation Phases and HUD Slot Registry
Core simulation execution in `src/sim/step.ts` and HUD rendering in `src/game/hud/index.ts` SHALL use a typed, ordered registration registry supporting `Disposable` lifecycle hooks and explicit execution ordering.

#### Scenario: Registering Custom Simulation Phases and HUD Widgets
- **WHEN** a new feature registers a simulation phase or HUD widget via the registry
- **THEN** it executes in its designated priority order and cleans up correctly upon disposal without editing hub files

### Requirement: The flow entry stays small
`src/sim/systems/flow.ts` SHALL stay under 500 lines and leave outposts, Zones, bosses and shared state to `flowHub.ts`, `flowZone.ts`, `flowBoss.ts` and `flowState.ts`.

#### Scenario: Size of the entry
- **WHEN** the lines of `flow.ts` are counted
- **THEN** there are fewer than 500

### Requirement: Folders are entered through their index
Code outside `src/sim/items` and `src/sim/level` SHALL import from their `index.ts`. `scripts/arch-report.mjs` SHALL list every import that goes past an `index.ts`, so that exceptions stay visible.

#### Scenario: Exceptions are listed
- **WHEN** `node scripts/arch-report.mjs` runs
- **THEN** each import that bypasses an `index.ts` is listed with its file and line

### Requirement: No unused files and no duplicate assets
`src/` SHALL hold no file that nothing uses, and `public/assets/` SHALL hold no two files with the same content; a second use refers to the first file.

#### Scenario: Duplicate assets
- **WHEN** the SHA-256 hashes of all files in `public/assets/` are compared
- **THEN** no hash appears twice

### Requirement: Core modules have their own tests
Projectiles, the debug sandbox, the music player and the outposts of Sectors IV and V SHALL each have a unit test file of their own.

#### Scenario: Tests exist and pass
- **WHEN** `projectiles.test.ts`, `debugSandbox.test.ts`, `musicPlayer.test.ts` and `hubs45.test.ts` run
- **THEN** all four pass

### Requirement: Evidence does not get worse
`npm run spec:trace` SHALL report no evidence problem that is missing from the recorded baseline.

#### Scenario: Trace check
- **WHEN** `npm run spec:trace` runs
- **THEN** it exits with 0 and `newRegressions` is empty

### Requirement: Policy checks cannot hang
Every call of the OPA command line tool in `scripts/` SHALL have a timeout of at most 15 s.

#### Scenario: OPA does not answer
- **WHEN** a policy check calls OPA and gets no answer
- **THEN** the call ends with an error after at most 15 s

### Requirement: Shared model caches are released
Disposing the actors of a level SHALL also dispose the shared weapon and outpost character caches.

#### Scenario: Actor teardown
- **WHEN** `Actors.dispose()` runs in a browser test
- **THEN** the geometries and materials of both caches are disposed and the memory counters return to their start value
