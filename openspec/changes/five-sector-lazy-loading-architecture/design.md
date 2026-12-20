# Design: 5-Sector (Installment) Lazy-Loading & GPU Memory Governance Architecture

## Architecture & Data Flow

```mermaid
flowchart TD
    Core["Shared Core (Core Hero, HUD, Sim, Utility Textures)"] --> Loader["Asset Loader (`src/engine/assets/loader.ts`)"]
    Loader --> Registry["Installment Registry (`src/sectors/registry.ts`)"]
    Registry --> I1["Installment 1"]
    Registry --> I2["Installment 2"]
    Registry --> I3["Installment 3"]
    Registry --> I4["Installment 4"]
    Registry --> I5["Installment 5"]
    
    Loader --> Budget["Memory Budget & Scope LRU (`src/engine/assets/memoryBudget.ts`)"]
    Budget --> Evict["Eviction & `.dispose()` of Inactive Scopes"]
    Budget --> Compile["`renderer.compileAsync()` Preload Pipeline"]
```

## Technical Decisions & Trade-Offs

1. **Residency Scope Tagging:** Every loaded texture (`SurfaceMaps`) and geometry template (`PropTemplate`) is explicitly tagged with either `'core'` or `'installment-1'` through `'installment-5'`. This ensures deterministic scoping without complex reference-counting graph traversals.
2. **Dynamic `import()` Chunks:** Each installment module encapsulates its tile sets, enemy rosters, hazards, and asset manifests. Vite splits these into separate async chunks, ensuring initial bundle size remains tiny (~5 MB compressed).
3. **GPU VRAM Budget Enforcement:** Active VRAM estimation tracks decoded texture dimensions (1024×1024 RGBA8 + mipmaps ≈ 5.33 MB per map × 3 maps = 16 MB per surface set) plus geometry buffers. When estimated VRAM exceeds 80% of the tier limit (204 MB `low`, 410 MB `mid`, 819 MB `high`) or during explicit Installment transitions, inactive installment scopes are purged and `.dispose()` is called on WebGL objects.
4. **Zero-Pop-In Synchronization:** Asset preloading occurs behind the orbital glitch transition overlay. Once loaded, `renderer.compileAsync(scene, camera)` forces WebGL pipeline compilation of shaders and textures before the meshes become visible in the render loop.
5. **Observability Integration:** `getAssetCacheStats()` provides real-time telemetry consumed by the Debug Menu and Playwright soak tests to validate zero-leak behavior across 20 load/unload cycles.
