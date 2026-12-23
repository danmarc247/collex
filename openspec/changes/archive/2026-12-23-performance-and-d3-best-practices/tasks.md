# Tasks: Performance and D3 Best Practices

## 1. D3 & HUD Hygiene (`src/game/hud/`, `src/engine/input.ts`)
- [x] 1.1 Route library samples through the narrow D3 adapter. Use a keyed D3 join for combo steps and key inventory buttons by item ID in `inventory/bagCells.ts`. The current bag loads before D3 and replaces the retired standalone item cards.
- [x] 1.2 Eliminate per-frame `select(this)` queries and scratch array/Set allocations in `avatar.ts`, `radar.ts`, `waterfall.ts`, and `compareChart.ts` by caching enter selections and only updating dynamic geometry attributes during tweens.
- [x] 1.3 Memoize the unified sheet and preview in `inventory/characterUpdates.ts` and `inventory/panel.ts`. Stop hidden sheet animations and Library Lab polling on tab switch, close, flow exit and document visibility changes.
- [x] 1.4 Eliminate layout thrashing (`getBoundingClientRect` in `src/engine/input.ts` and `src/game/hud/minimap/overlay.ts`, per-frame `clientWidth`/`clientHeight` reads in `game.ts` and `actors/index.ts`) via `ResizeObserver` caching, and add a Canvas2D / pre-baked `<path>` high-frequency sparkline helper.

## 2. Three.js WebGPU / WebGL2 60 FPS Optimizations (`src/engine/`, `src/game/view/`)
- [x] 2.1 Batch enemy chassis attachments (`src/game/view/actors/enemyMesh.ts`) and enemy weapons (`src/game/view/actors/weapons.ts`) into shared `InstancedMesh` pools so hub and combat scenes with 30+ enemies stay at `<= 300` draw calls.
- [x] 2.2 Remove per-frame heap allocations in `src/game/view/actors/labels.ts` (`.slice()`), `weapons.ts` (scratch `Vector3`/`Quaternion`), `game.ts` (`actions.moveTo` reuse, `bench` `Vector2`), and `hud/index.ts` (`{ ...s }` spread).
- [x] 2.3 Pool `ParticleSystem` instances inside `src/game/view/fx/quarks.ts` (zero `new ParticleSystem` / `new THREE.Color` / `dispose` during combat hits) and verify `FlashLights` and `LightPool` keep scene `PointLight` count invariant.
- [x] 2.4 Verify `createAdaptiveResolution` (`src/engine/adaptiveResolution.ts`) steps smoothly to `0.6` without triggering `RenderPipeline` (`src/engine/look.ts`) graph recompilation, and surface `adaptiveScale` in `window.__game.bench()`.

## 3. Benchmarks, Scenario Tests & Verification
- [x] 3.1 Use `tests/unit/hud/d3AdapterHygiene.test.ts`, `characterUpdates.test.ts`, browser checks and `tests/bench/perf.bench.ts` to cover narrow `d3Adapter` imports, keyed `.join()` node-identity preservation, signature memoization, `Ticker` pause on close/tab-switch/visibility-hidden, Canvas2D sparkline zero-SVG-alloc, `createAdaptiveResolution` bounds, and `HudSync`/D3 bench budgets.
- [x] 3.2 Use the focused renderer, viewAllocations, resolutionLights, fightDraws, quarksPool and sector1Bench suites to verify zero `getBoundingClientRect` calls during pointer-move/frame ticks, `ResizeObserver` cache updates, `<= 300` draw calls with 30 spawned enemies, zero per-frame allocations in `Labels`/`ActorsView`, pooled `quarks.ts` bursts, constant `PointLight` count, and stable `RenderPipeline` compilation across adaptive resize.
- [x] 3.3 Update `tests/e2e/boot.spec.ts` (or add `tests/e2e/perf.spec.ts`) to enforce `drawCalls <= 300` across core scenes and `window.__game.bench(60)` frame-time budget gates (`<= 16.6 ms` p95) on `?forceWebGL=1`.
- [x] 3.4 Run `npm run verify` and `npm run bench`, attach a verification screenshot of an active combat frame and character sheet, and reconcile `verification.md`.
