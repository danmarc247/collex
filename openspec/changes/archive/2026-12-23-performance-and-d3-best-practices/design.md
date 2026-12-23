# Design: Performance and D3 Best Practices

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` imports neither `three` nor the DOM, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` WebGL 2 parity).
- Applicable skills in `.agents/skills/`:
  - `performance-budgets` (16.6 ms frame target, 300 draw-call ceiling on the mid tier (`GAME.md`: 150 low, 300 mid, 600 high), adaptive scaling, `vitest bench`)
  - `threejs-webgpu-tsl` (`InstancedMesh` batching, zero per-frame allocations, `RenderPipeline` stability)
  - `ui-input-accessibility` (DOM node reuse preserving focus/ARIA state, layout-thrash prevention)
  - `game-systems` (read-only view sync from ECS stores, HUD store dirty checking)
  - `test-strategy` & `verify-game` (unit, Chromium browser, `vitest bench`, Playwright `bench()` gate)

## Codebase Audit & Target Architecture

### 1. D3 & HUD Best Practices (`src/game/hud/`, `src/engine/input.ts`)
- **Single D3 entry (`d3Adapter.ts` & `debug/librarySamples.ts`)**:
  - Replace `import { curveLinearClosed, lineRadial, scaleLinear } from 'd3'` in `src/game/hud/debug/librarySamples.ts` with imports from `../character/d3Adapter` and update its sample SVG via `.join()`.
- **Keyed `.join()` & cached enter selections (`waterfall.ts`, `avatar.ts`, `compareChart.ts`, `itemCards.ts`, `inventory.ts`)**:
  - `waterfall.ts`: Replace `comboEl.replaceChildren(...)` with a keyed `.selectAll('span.cs-combo-step').data(...).join(...)`; cache child element references on `enter` or per-row wrapper so `draw()` mutates only bar `x`/`width` and connector `x1`/`x2` without calling `select(this)` or resetting static text on every tween frame.
  - `avatar.ts`: Cache bone-to-element refs and `Set` scratch storage so `draw()` updates `x1`/`y1`/`x2`/`y2` and readout text without `select(this)`, `BONES.map`, or `new Set()` per tween frame; only update `leaders` when `equipped` or `marked` changes.
  - `radar.ts`: Reuse pre-allocated point/coordinate arrays inside `draw()` and update `dots` `rect` positions without rebuilding `RADAR_AXES.map` closures every frame.
  - `itemCards.ts` & `inventory.ts`: Replace `clear(el)` full DOM teardown with keyed `.join()` (or keyed node pool) so focus, ARIA attributes, and event listeners remain attached across equips/unequips; eliminate per-tick `Object.entries(s.sheet).map(...).join(',')` in `inventory.ts` by comparing `s.sheet` object reference (already memoized in `hudSync.ts` as `cachedSheet`).
  - `inventoryViz.ts` & `xpRing.ts`: Memoize sub-component signatures (`equippedSig`, `radarSig`, `previewSig`, `level/xp/xpNext`) so unchanged store ticks short-circuit before touching D3 scales or paths.
- **Lifecycle pausing (`ticker.ts`, `inventory.ts`, `debug/libraryLab.ts`)**:
  - Extend `Ticker` with tab-visibility / `document.visibilitychange` awareness and call `ticker.pauseKey(...)` or settle character-tab jobs when switching to `GEAR` or leaving `playing`. Pause `libraryLab.ts` 1s `setInterval` when the debug tab is hidden.
- **Zero layout thrashing (`input.ts`, `minimap/overlay.ts`, `game.ts`, `actors/index.ts`)**:
  - Cache `DOMRect` in `input.ts` and `minimap/overlay.ts`, refreshed by `ResizeObserver`, `window.resize`, `scroll`, and overlay `setOpen(true)`.
  - Cache `viewportSize` in `game.ts` via `ResizeObserver` / `resize` and pass it into `FrameInfo` (or `ActorsView`), removing per-frame `canvas.clientWidth` / `clientHeight` DOM reads in `game.ts` and `actors/index.ts`.
- **High-frequency sparklines**:
  - Provide a lightweight Canvas2D ring-buffer sparkline helper (or single pre-baked SVG `<path>` buffer) for telemetry/perf graphs so `>= 10 Hz` updates touch zero SVG child nodes.

### 2. Three.js WebGPU / WebGL2 60 FPS Optimizations (`src/engine/`, `src/game/`)
- **Instanced actor chassis & weapons (`<= 300` draw calls)**:
  - Refactor `src/game/view/actors/enemyMesh.ts` (`attachSciFiChassis`) and `src/game/view/actors/weapons.ts`: instead of adding 10+ individual `THREE.Mesh` children per enemy rig, render enemy armor/chassis sub-parts and attached enemy weapons via pooled `InstancedMesh` batches (matching `drones.ts`), updating instance matrices from bone world matrices once per visible actor.
  - Keep `drones.ts` (1 draw call), `sprites.ts` (2), `decals.ts` (2), `drops.ts` (up to 6), and `propsView.ts` (frustum/shadow-culled `InstancedMesh`) batched.
- **Zero per-frame allocations in `sync()`/`update()`**:
  - `src/game/view/actors/labels.ts`: Stop calling `.slice()` every frame in `floats()` and `loot()`; return `readonly` views of the reused internal arrays.
  - `src/game/view/actors/weapons.ts`: Replace `new THREE.Vector3()` / `new THREE.Quaternion()` in `attach()` with module-level scratch math objects.
  - `src/game/game.ts`: Pre-allocate `moveToTarget = { x: 0, z: 0 }` and mutate in place instead of `{ x, z }` object literals every frame while holding LMB; reuse `benchSizeVec = new THREE.Vector2()`.
  - `src/game/hud/index.ts`: Avoid spreading `{ ...s, openStation: null }` every frame when `flow !== 'playing'`.
- **Pooled `quarks.ts` particle systems & invariant `PointLight`s**:
  - Refactor `src/game/view/fx/quarks.ts`: pre-allocate a fixed ring pool of `N` (e.g., 16) `ParticleSystem` instances with reusable `ColorRange` / `PointEmitter` / `mesh` materials at `createQuarksFx()` startup, resetting and playing pooled slots on `burst()` instead of calling `new ParticleSystem()` and `.dispose()` on every combat hit.
  - Keep `FlashLights` (`fx/lights.ts`) and `LightPool` (`level/lights/lightPool.ts`) fixed-size and shadowless (`castShadow = false`) so shader programs never recompile.
- **Adaptive resolution scaling (`adaptiveResolution.ts`, `game.ts`, `look.ts`)**:
  - Keep `RenderPipeline` (`src/engine/look.ts`) compiled across `adaptive.update()` scale changes (`renderer.setPixelRatio` + `renderer.setSize(..., false)` only updates render target sizes without toggling `pipeline.needsUpdate`).
  - Expose `adaptiveScale` in `window.__game.bench()` counts/telemetry for verification.
- **Automated `vitest bench` + Playwright frame-time gates**:
  - Add `tests/bench/perf.bench.ts` covering `HudSync.build` (60 actors), `inventory.update` / D3 memoized no-op ticks, and `ActorsView`/`Labels` steady-state overhead.
  - Upgrade `tests/e2e/boot.spec.ts` (or add a dedicated e2e perf spec) to run `window.__game.bench(60)` on `?forceWebGL=1`, enforcing `drawCalls <= 300` and `cpuMs.p95 <= 16.6` (and `frameMs.p95 <= 16.6` on hardware-accelerated runs).
