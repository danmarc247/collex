# Proposal: 5-Sector (Installment) Lazy-Loading & GPU Memory Governance Architecture

## Why
Collex currently loads all 73 surface sets, props, enemies, and characters simultaneously across the asset lifecycle, resulting in an unbounded decoded GPU VRAM footprint of ~1.17 GB. This significantly violates our deployment tiers (`low` 256 MB, `mid` 512 MB, `high` 1 GB) and causes hitching, memory saturation, and frame drops during level transitions. Furthermore, unbounded asset caches in `src/engine/assets/loader.ts` retain every loaded asset forever.

## What Changes
1. **Shared Core Architecture (`core` scope):** Keep hero rig & animations, shared weapons, core HUD, core simulation engine, shared utility textures (`concrete_wall`, `rust`), and static Installment metadata resident across all Installments.
2. **5 Self-Contained Installment Modules (`src/sectors/installment1.ts` .. `installment5.ts`):** Split Hub tilesets, Zone tilesets (plus Installment 5's `wet_room_finale`), enemy/boss rosters, hazard systems, Ink dialogue slices, and asset manifests into dynamic async chunks loaded via `loadInstallment(id)`.
3. **Installment-Scoped Asset Residency & LRU/Scope Eviction (`src/engine/assets/memoryBudget.ts` + `loader.ts`):** Tag assets with residency scopes (`'core'` or `'installment-1'` through `'installment-5'`). Automatically evict and `.dispose()` non-core textures and prop geometries from inactive Installments when transitioning or when estimated GPU VRAM exceeds 80% of the active tier budget (204 MB `low`, 410 MB `mid`, 819 MB `high`), maintaining a strict resident VRAM budget of ~85–140 MB.
4. **Zero-Pop-In Preload + `compileAsync`:** Preload critical assets behind the orbital glitch transition overlay and invoke `renderer.compileAsync(scene, camera)` prior to revealing new Installments or Zones.
5. **Observability & Leak Gate:** Expose live metrics (`getAssetCacheStats()`) to the Debug Menu and Playwright soak tests, verifying that `renderer.info.memory` returns to baseline after 20 load/unload cycles.

## Capabilities Touched
- `five-sector-lazy-loading`
- `asset-loader`
- `gpu-memory-governance`

## Impact
- Reduces active GPU VRAM footprint from ~1.17 GB down to 85–140 MB.
- Enables seamless async lazy loading across 5 Installments with zero pop-in and reliable LRU/scope eviction.
