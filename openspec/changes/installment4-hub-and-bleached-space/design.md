# Design: Installment IV — Blueprint & Bleached Space

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost Hub `hub_bleach` blueprint catalog management, operator state, and calibration tier progression.
  - Zone environment systems for `white_void`, `schematic_vellum`, and `frost_monolith`: photometric glare accumulation, CAD wireframe collision grid, cryo-lock freezing hazards, and thermal refraction pacing ticks.
  - Deterministic fixed-step updates (1/60 s) for cryo-lock hazards and hub calibration state, decoupled from rendering.
- **Engine / Renderer (`src/engine/` & `threejs-webgpu-tsl`)**:
  - TSL materials for high-key white photometric isolation, CAD wireframe projection lines, and frosted monolithic cryo-refractions.
  - Post-processing glare contrast and wireframe edge detection via TSL passes.
- **HUD (`src/game/` / UI)**:
  - Hub blueprint catalog UI, calibration status panels, and zone hazard meters (glare, cryo-lock freeze status).

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step hazard/hub simulation.
- `threejs-webgpu-tsl`: TSL shaders for high-key lighting, wireframe grids, and frost refraction.
- `ui-input-accessibility`: Outpost Hub blueprint menus and zone HUD indicators.
