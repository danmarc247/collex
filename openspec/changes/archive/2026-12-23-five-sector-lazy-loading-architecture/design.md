# Design: 5-Sector Lazy-Loading & GPU Memory Governance Architecture

## Architecture & Data Flow

```mermaid
flowchart TD
    Core["Shared Core (Core Hero, HUD, Sim, Utility Textures)"] --> Loader["Asset Loader (`src/engine/assets/loader.ts`)"]
    Level["Level view"] --> Registry["Sector registry (src/game/sectors/registry.ts)"]
    Level --> Loader
    Registry --> I1["Sector 1"]
    Registry --> I2["Sector 2"]
    Registry --> I3["Sector 3"]
    Registry --> I4["Sector 4"]
    Registry --> I5["Sector 5"]
    
    Loader --> Budget["Memory Budget & Scope LRU (`src/engine/assets/memoryBudget.ts`)"]
    Budget --> Evict["Eviction & `.dispose()` of Inactive Scopes"]
    Level --> Compile["Warm scene and post passes before arrival"]
```

## Technical Decisions & Trade-Offs

The engine owns static sector metadata and GPU accounting. The game layer owns the loader because it connects simulation rosters to visual assets. Each view registry retains one active bundle. Level setup starts surface, landmark and sector requests together. A cancelled factory releases pending views before they can attach models.

Each of the five asynchronous chunks supplies a destination manifest, matching prop tables and access to its enemy roster. The Foundry also exposes its hazard module. Some simulation code still imports roster data independently. The production bundle test checks that all five prop chunks stay outside the static dependencies of boot, level creation and background download planning.

The loader estimates texture and geometry storage from decoded dimensions, mipmaps and attribute buffers. During travel it evicts inactive sector resources. The budget check starts at 80 percent utilization and may also evict least-recently-used non-core entries above the limit. Shared rigs remain pinned. The debug gallery reads `getAssetMemoryStats()`. The Playwright Chromium soak compares those estimates with renderer counts across 20 unloads.

The opaque travel screen currently covers scene compilation and warm-up draws. The orbital animation runs on arrival alongside the camera move. Running that animation during loading instead is an outstanding timing decision.
