# Design: Installment II — Foundry & Ferrofluid Zones

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost Hub state tracking (`hub_foundry` operator state, station inventory, restock tier).
  - Zone environment systems for `sodium_lightbox`, `ferrofluid_forge`, and `amber_dew`: thermal hazard accumulation, ferrofluid viscosity/slip friction simulation, magnetic current impulses, and amber dew density ticks.
  - Deterministic fixed-step updates (1/60 s) for zone hazards and hub restock state, decoupled from rendering.
- **Engine / Renderer (`src/engine/` & `threejs-webgpu-tsl`)**:
  - TSL materials for molten sodium glow, ferrofluid reflective viscosity surface, and amber condensation refractions.
  - Post-processing heat distortion and magnetic screen flutter effects via TSL passes.
- **HUD (`src/game/` / UI)**:
  - Hub operators dialog UI, station upgrade panels, and zone hazard meters (thermal heat, ferrofluid drag status).

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step hazard/hub simulation.
- `threejs-webgpu-tsl`: TSL shaders for ferrofluid and molten lighting.
- `ui-input-accessibility`: Outpost Hub interaction menus and zone HUD indicators.
