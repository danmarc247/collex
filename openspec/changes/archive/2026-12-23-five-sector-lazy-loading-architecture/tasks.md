# Tasks: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

## 1. Lazy-Loading Sector Registry & Code Splitting

- [x] 1.1 Implement static manifests in `src/engine/sectors/manifests.ts` and the dynamic loader in `src/game/sectors/registry.ts`
- [x] 1.2 Create the 5 self-contained Sector modules (`src/game/sectors/sector1.ts` through `sector5.ts`) with Vite async chunk splitting

## 2. GPU Memory Governance, Preload & Soak Verification

- [x] 2.1 Implement GPU VRAM estimation, tier budgets (256/512/1024 MB), and Sector-scoped LRU eviction in `src/engine/assets/memoryBudget.ts` and `src/engine/assets/loader.ts`
- [x] 2.2 Wire Sector scope switching and `renderer.compileAsync` zero-pop-in preload behind the opaque loading screen; the orbital transition starts on arrival
- [x] 2.3 Expose `getAssetMemoryStats()` telemetry in the Debug Menu and add a Playwright Chromium soak test verifying baseline asset and renderer memory recovery
