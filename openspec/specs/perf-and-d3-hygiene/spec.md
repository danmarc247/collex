# perf-and-d3-hygiene Specification

## Purpose

Keep combat rendering and interactive HUD updates within measured CPU and draw budgets.

## Requirements

### Requirement: Keyed D3 Joins and Narrow Sub-Package Imports
All HUD visualizations SHALL import D3 exclusively through `d3Adapter.ts` (never the `d3` barrel) and update DOM via keyed `.join()` selections rather than `clear()` or `replaceChildren()` rebuilds. Tween `draw()` callbacks SHALL reuse cached enter selections instead of calling `select(this)` per frame.

#### Scenario: D3 visualizations use narrow adapter and keyed join without DOM rebuild
- **GIVEN** the game HUD and debug lab modules are bundled and initialized
- **WHEN** source imports and `d3` sample / character chart updates run
- **THEN** zero modules import from the `'d3'` barrel package
- **AND** `avatar`, `radar`, `waterfall`, `compareChart`, `itemCards`, and `librarySamples` update existing elements via `.join()`

#### Scenario: Combo steps and item cards preserve DOM node identity across updates
- **GIVEN** the character screen is open with equipped items and combo values
- **WHEN** `waterfall.update()` and `itemCards.update()` run with modified numeric values for the same keys
- **THEN** existing `.cs-combo-step` and `.cs-card` DOM node references remain identical across updates

### Requirement: Signature-Memoized Stat Visualizations
Inventory and character sheet visualizations (`inventoryViz.ts`, `radar.ts`, `waterfall.ts`, `compareChart.ts`, `xpRing.ts`, `inventory.ts`) SHALL memoize their last input signature and skip recomputing scales, paths, and DOM attributes when equipped items, stats, and preview signatures are unchanged.

#### Scenario: Unchanged HUD store ticks trigger zero stat-viz redraws
- **GIVEN** the inventory panel is open and rendered for the current `HudState`
- **WHEN** 60 consecutive store ticks emit unchanged equipped items, character progression, and preview item
- **THEN** `avatar`, `radar`, `waterfall`, `compareChart`, and `xpRing` perform zero DOM or SVG attribute writes and zero `Object.entries` sheet-string rebuilds

#### Scenario: Previewing or equipping an item updates only affected visualizations
- **GIVEN** the inventory panel is open on `GEAR`
- **WHEN** the player hovers a bag item whose stats change preview deltas without changing XP or level
- **THEN** `radar` and `compareChart` update for the new preview signature while `xpRing` skips redraw

### Requirement: Paused D3 Transitions and Timers When Panels Close
The character `Ticker` (`ticker.ts`) and debug polling intervals SHALL cancel or suspend pending `requestAnimationFrame` and `setInterval` callbacks immediately when the inventory panel closes, the `CHARACTER` tab is hidden, flow leaves `playing`, or `document.visibilityState` becomes `hidden`.

#### Scenario: Closing inventory or switching to GEAR tab cancels character RAF ticker
- **GIVEN** a D3 radar or waterfall tween is mid-transition on the `CHARACTER` tab
- **WHEN** the user switches to the `GEAR` tab or closes the inventory panel
- **THEN** character-only tween jobs settle immediately and `ticker.pending()` reports `false` with zero scheduled `requestAnimationFrame` callbacks

#### Scenario: Hidden document visibility suspends HUD animation tickers
- **GIVEN** the inventory panel is open with an active `Ticker` job
- **WHEN** `document.visibilityState` transitions to `'hidden'`
- **THEN** pending `Ticker` animation frames are cancelled until visibility returns

### Requirement: Zero Layout Thrashing on Pointer and Frame Paths
Input handlers (`src/engine/input.ts`), the tactical map overlay (`minimap/overlay.ts`), and the frame loop (`game.ts`, `actors/index.ts`) SHALL cache element bounds and viewport dimensions via `ResizeObserver` and resize/open events, never calling `getBoundingClientRect()` or reading `clientWidth` inside pointer-move or frame loops.

#### Scenario: Pointer move and frame ticks invoke zero getBoundingClientRect calls
- **GIVEN** the game is running with pointer input active and the tactical map overlay open
- **WHEN** 60 `pointermove` events and 60 rendered frames execute without window resize
- **THEN** `getBoundingClientRect` is called zero times during pointer-move handling and frame rendering

#### Scenario: Canvas resize updates cached pointer and viewport bounds
- **GIVEN** the canvas and tactical map overlay have cached bounding rectangles
- **WHEN** the viewport resizes and `ResizeObserver` fires
- **THEN** subsequent pointer coordinates project accurately against the updated dimensions

### Requirement: Canvas2D and Pre-Baked Geometry for High-Frequency Sparklines
High-frequency telemetry sparklines updated at `>= 10 Hz` SHALL render into a pooled Canvas2D surface from a fixed-capacity ring buffer or mutate a single pre-baked SVG `<path>` `d` attribute, never creating or joining per-sample SVG elements.

#### Scenario: High-frequency sparkline redraws allocate zero new SVG elements
- **GIVEN** a telemetry sparkline fed with 120 samples per second
- **WHEN** 60 frames of new samples are pushed and drawn
- **THEN** DOM SVG child element count stays constant (`0` new SVG nodes created per tick)

### Requirement: Instanced Rendering Within 300 Draw Calls
Core hub and combat scenes SHALL stay within the mid-tier limit of `GAME.md`, `<= 300` draw calls (`renderer.info.render.drawCalls <= 300`) by batching enemy chassis parts (`enemyMesh.ts`), attached enemy weapons, drones, drops, decals, and sprites into shared `InstancedMesh` batches rather than per-entity `Mesh` hierarchies. The limits of the other tiers are 150 (low) and 600 (high). The reference level view SHALL stay at or below 110 draw calls.

#### Scenario: Hub and combat scenes stay at or below 300 draw calls
- **GIVEN** the game boots into `hub`, `tenement`, `foundry`, or `stacks` with `?test=1&seed=7&forceWebGL=1`
- **WHEN** 30 simulation steps and `await frame()` execute
- **THEN** `snapshot().drawCalls <= 300` and `snapshot().triangles <= 500_000`

#### Scenario: Spawning 30 enemies scales draw calls sub-linearly via instancing
- **GIVEN** a combat scene is active at baseline draw-call count
- **WHEN** 30 mixed enemies (`standin`, `runner`, `enforcer`, `heretic`, `drone`) are spawned in view and rendered
- **THEN** total `snapshot().drawCalls` remains `<= 300`

#### Scenario: Reference level view
- **WHEN** the reference level renders in `LevelView` with `?forceWebGL=1`
- **THEN** it needs at most 110 draw calls and no error occurs

### Requirement: Zero Per-Frame Allocations in View Sync
Steady-state `sync()` and `update()` paths in `game.ts`, `actors/index.ts`, `labels.ts`, `weapons.ts`, `hudSync.ts`, and `hud/index.ts` SHALL reuse scratch `Vector3`, `Matrix4`, `Quaternion`, `Color`, action objects, and output arrays in place without per-frame heap allocations.

#### Scenario: Steady-state render sync allocates zero Three math objects or output arrays
- **GIVEN** an active combat scene with visible actors, drops, and floating labels
- **WHEN** `ActorsView.update()`, `Labels.floats()`, `Labels.loot()`, and `HudSync.build()` execute across 60 steady-state frames
- **THEN** `Labels.floats()` and `Labels.loot()` return stable reused array buffers and `Vector3`/`Matrix4`/`Color` constructors are invoked zero times per frame

### Requirement: Pooled Point Lights and Particle Systems
Dynamic point lights (`FlashLights`, `LightPool`) and particle emitters (`Particles`, `createQuarksFx` in `quarks.ts`) SHALL pre-allocate fixed-capacity pools at initialization and never allocate, add, or remove scene `PointLight` or `ParticleSystem` instances during combat hits.

#### Scenario: Combat hit bursts reuse pooled particle systems without allocation
- **GIVEN** `createQuarksFx` is initialized with a pre-allocated pool of particle systems
- **WHEN** 30 combat `hit` events fire across consecutive frames
- **THEN** `quarksFx.burst()` reuses pooled `ParticleSystem` slots with zero new `ParticleSystem`, `THREE.Color`, or `PiecewiseBezier` allocations

#### Scenario: Point light count in scene stays constant during combat flashes
- **GIVEN** a level is loaded with `LightPool` and `FlashLights`
- **WHEN** explosions, muzzle shots, and static bursts trigger over 60 frames
- **THEN** the count of `THREE.PointLight` nodes in the scene graph remains invariant

### Requirement: Adaptive Resolution Scaling Without Pipeline Rebuild
`createAdaptiveResolution` (`adaptiveResolution.ts`) SHALL step render scale down toward its `0.6` floor when smoothed frame time exceeds `budgetMs * overFactor`, step up with backoff when on budget, and apply `renderer.setPixelRatio` without rebuilding `RenderPipeline` (`look.ts`) node graphs.

#### Scenario: Sustained over-budget frames step resolution scale down smoothly
- **GIVEN** `createAdaptiveResolution` configured with `budgetMs: 16.6` and `floor: 0.6`
- **WHEN** frame intervals of `24 ms` are fed continuously past `overSeconds`
- **THEN** `scale` steps down monotonically toward `0.6` and never drops below `0.6`

#### Scenario: Adaptive scale changes keep RenderPipeline node graph compiled
- **GIVEN** `createPipeline` (`look.ts`) is active in a running game
- **WHEN** adaptive resolution triggers a scale step down and calls `resize()`
- **THEN** `pipeline.needsUpdate` is not forced to recompile the TSL post-processing graph

### Requirement: Automated Frame-Time and Benchmark Gates
`vitest bench` (`tests/bench/`) SHALL enforce steady-state CPU budgets for HUD sync and D3 memoization, and Playwright (`tests/e2e/`) SHALL assert `frameMs.p95 <= 17.5` and `drawCalls <= 300` via `window.__game.bench(frames)` on `?forceWebGL=1` across core scenes.

#### Scenario: Vitest bench enforces HUD sync and D3 memoization budgets
- **GIVEN** `tests/bench/perf.bench.ts` benchmarks `HudSync.build` and memoized D3 HUD updates
- **WHEN** `npm run bench` runs
- **THEN** mean `HudSync.build` cost with 60 active actors stays `< 0.5 ms` and 1,000 unchanged memoized D3 ticks complete in `< 2 ms`

#### Scenario: Playwright bench gate passes 17.5 ms p95 and 300 draw calls on WebGL 2
- **GIVEN** Chromium loads `/?test=1&seed=7&scene=tenement&forceWebGL=1`
- **WHEN** `await window.__game.bench(60)` executes during active combat
- **THEN** `result.frameMs.p95 <= 17.5` (or `cpuMs.p95 <= 12` under software SwiftShader when GPU vsync/compositor stalls occur, reported distinctly) and `result.drawCalls <= 300`
