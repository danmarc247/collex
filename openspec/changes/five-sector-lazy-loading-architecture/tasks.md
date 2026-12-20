# Tasks: 5-Sector (Installment) Lazy-Loading & GPU Memory Governance Architecture

## 1. Lazy-Loading Installment Registry & Code Splitting

- [ ] 1.1 Implement static Installment manifests and dynamic-import loader in `src/engine/sectors/registry.ts`
- [ ] 1.2 Create the 5 self-contained Installment modules (`src/engine/sectors/installment1.ts` through `installment5.ts`) with Vite async chunk splitting

## 2. GPU Memory Governance, Preload & Soak Verification

- [ ] 2.1 Implement GPU VRAM estimation, tier budgets (256/512/1024 MB), and Installment-scoped LRU eviction in `src/engine/assets/memoryBudget.ts` and `src/engine/assets/loader.ts`
- [ ] 2.2 Wire Installment scope switching and `renderer.compileAsync` zero-pop-in preload behind the orbital glitch transition overlay
- [ ] 2.3 Expose `getAssetMemoryStats()` telemetry in the Debug Menu and add Playwright load/unload soak test verifying baseline VRAM recovery
