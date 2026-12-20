## ADDED Requirements

### Requirement: Shared Core Residency
The engine SHALL maintain resident core assets including the hero rig, shared weapons, HUD, and utility textures across all installments with boot footprint under 5 MB.

#### Scenario: Core assets remain resident
- **WHEN** transitioning between installments
- **THEN** core assets are retained in cache and never disposed

### Requirement: Installment Dynamic Chunks
The system SHALL load installment modules dynamically via async import and parse self-contained tile sets, enemy rosters, and asset manifests.

#### Scenario: Load installment async chunk
- **WHEN** an installment transition is requested
- **THEN** the installment module is dynamically imported and initialized

### Requirement: Scope Tagging and LRU Eviction
The asset manager SHALL tag assets by scope and evict inactive installment assets when VRAM exceeds 80 percent of the active tier budget or on transition.

#### Scenario: Evict inactive installment VRAM
- **WHEN** transitioning away from an installment or exceeding VRAM budget
- **THEN** non-core textures and prop geometries are evicted and disposed

### Requirement: Zero Pop-In Preload
The asset pipeline SHALL preload installment assets behind the orbital glitch overlay and execute renderer compile async before revealing meshes.

#### Scenario: Preload and compile before render
- **WHEN** an installment or zone is being prepared for reveal
- **THEN** assets are preloaded and compiled asynchronously to prevent frame hitches

### Requirement: Observability and Leak Verification
The engine SHALL expose live asset cache statistics and guarantee memory recovery to baseline after twenty load and unload cycles.

#### Scenario: Monitor cache stats and verify zero leaks
- **WHEN** requesting cache stats and running soak load tests
- **THEN** memory metrics are reported accurately and memory returns to baseline after cycles
