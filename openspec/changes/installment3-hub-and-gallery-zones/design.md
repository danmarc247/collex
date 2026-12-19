# Design: Installment III Hub and Gallery Zones

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../AGENTS.md).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `look-and-lighting`, `level-generation`, `test-strategy`, `verify-game`.

## Architecture & File Map
### 1. Simulation (`src/sim/`)
- `src/sim/zones/hubGallery.ts` & `src/sim/zones/opticZones.ts`: Zone definitions, spawn tables, and portal connectors for `hub_gallery`, `bloom_gallery`, `triptych_monolith`, and `polarized_prism`.
- `src/sim/systems/laserPrism.ts`: Deterministic raycast laser hazards and triptych gate toggle state machine in fixed steps (`1/60 s`).

### 2. Rendering (`src/game/view/`)
- `src/game/view/zones/galleryOpticView.ts`: Mirror-floor reflective roughness/metalness materials, TSL crystal refraction nodes, and laser beam line meshes.
- `src/game/view/actors/landmarks.ts`: Outpost Hub and zone landmark object builders.

### 3. Verification
- Unit and browser tests covering zone loading, laser hazards, mirror reflections, and pacing.
