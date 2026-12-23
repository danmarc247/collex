# five-sector-lazy-loading Specification

## Purpose

Load each Sector on demand, keep shared assets resident and return GPU memory after every trip.

## Requirements

### Requirement: Shared Core Residency
The engine SHALL maintain resident core assets including the hero rig, shared weapons, HUD, and utility textures across all sectors with boot footprint under 5 MB.

#### Scenario: Core assets remain resident
- **WHEN** transitioning between sectors
- **THEN** core assets are retained in cache and never disposed

### Requirement: Sector Dynamic Chunks
The system SHALL load sector modules dynamically via async import and parse self-contained tile sets, enemy rosters, and asset manifests.

#### Scenario: Load sector async chunk
- **WHEN** a sector transition is requested
- **THEN** the sector module is dynamically imported and initialized

### Requirement: Scope Tagging and LRU Eviction
The asset manager SHALL tag assets by scope and evict inactive sector assets when VRAM exceeds 80 percent of the active tier budget or on transition.

#### Scenario: Evict inactive sector VRAM
- **WHEN** transitioning away from a sector or exceeding VRAM budget
- **THEN** non-core textures and prop geometries are evicted and disposed

### Requirement: Zero Pop-In Preload
The asset pipeline SHALL preload sector assets behind an opaque loading screen and execute renderer compile async before revealing meshes. The orbital transition SHALL start on arrival, after the warm-up.

#### Scenario: Preload and compile before render
- **WHEN** a sector or zone is being prepared for reveal
- **THEN** assets are preloaded and compiled asynchronously to prevent frame hitches

### Requirement: Observability and Leak Verification
The engine SHALL expose live asset cache statistics and guarantee memory recovery to baseline after twenty load and unload cycles.

#### Scenario: Monitor cache stats and verify zero leaks
- **WHEN** requesting cache stats and running soak load tests
- **THEN** memory metrics are reported accurately and memory returns to baseline after cycles
