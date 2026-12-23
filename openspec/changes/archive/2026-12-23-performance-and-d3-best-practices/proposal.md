# Proposal: Performance and D3 Best Practices

## Problem

Inspection of Collex's HUD D3 visualizations and Three.js rendering hot paths shows avoidable CPU, DOM, and draw-call overhead:
- **HUD & D3 churn**: `waterfall.ts`, `itemCards.ts`, and `inventory.ts` rebuild DOM subtrees via `clear()`/`replaceChildren()` and stringify `s.sheet` on ticks; `avatar.ts`, `waterfall.ts`, and `compareChart.ts` re-query `select(this)` inside per-frame tween `.each()` loops; `librarySamples.ts` imports the full `'d3'` barrel; `ticker.ts` does not pause character-tab jobs when switching to `GEAR`; and `input.ts`, `minimap/overlay.ts`, `game.ts`, and `actors/index.ts` read `getBoundingClientRect()` or `clientWidth`/`clientHeight` during pointer/frame loops.
- **Three.js 60 FPS pressure**: `enemyMesh.ts` (`attachSciFiChassis`) and `weapons.ts` attach up to 10+ uninstanced `Mesh` nodes per enemy; `quarks.ts` allocates a new `ParticleSystem`, `THREE.Color`, and bezier curves on every `hit` event; `labels.ts`, `hud/index.ts`, and `game.ts` (`actions.moveTo`) allocate per frame; and `tests/e2e/boot.spec.ts` currently enforces a 300 draw-call ceiling with no Playwright `frameMs.p95 <= 16.6` gate or HUD/sync `vitest bench` budget.

## Proposal

1. **D3 & HUD Hygiene (`perf-and-d3-hygiene`)**:
   - Route all D3 usage through `src/game/hud/character/d3Adapter.ts`, replace `clear()`/`replaceChildren()` rebuilds with keyed `.join()` updates and cached enter selections, and memoize stat-viz redraws by state signature.
   - Pause `Ticker` RAF loops and debug polling timers when panels/tabs close or the page hides, cache layout bounds via `ResizeObserver` (zero per-frame/per-move `getBoundingClientRect` or `clientWidth` reads), and mandate Canvas2D ring buffers or pre-baked `<path>` updates for high-frequency sparklines.
2. **Three.js WebGPU/WebGL2 60 FPS Optimization (`perf-and-d3-hygiene`)**:
   - Instance enemy chassis parts and weapons (`<= 300` draw calls in core scenes), eliminate per-frame allocations in `sync()`/`update()`, pool `quarks.ts` particle systems alongside `FlashLights`/`Particles`, refine adaptive resolution scaling without `RenderPipeline` rebuilds, and add `vitest bench` + Playwright `<= 16.6 ms` p95 gates.

## Out of Scope

- Visual redesign of HUD aesthetics, typography, or `LOOK` post-processing constants (must preserve pixel parity on golden shots).
- Gameplay balance, combat tuning, or new enemy/item mechanics in `src/sim/`.
- New npm packages or external asset sources (uses existing `d3-*`, `three/webgpu`, `three/tsl`, `three.quarks`, `vitest`, and `@playwright/test`).

## Rules & Dependencies

- Follows [AGENTS.md](../../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses only `three/webgpu` and `three/tsl`; boots on `?forceWebGL=1`.
- No new packages or asset sources required.
