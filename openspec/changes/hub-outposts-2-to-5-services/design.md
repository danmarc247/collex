# Design: Hub Outposts 02–05 Specialized Services & Terminals

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost service state tracking for Outposts 02–05 (`hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`), managing specialized vendors, crafting benches, and telemetry terminals.
  - Escalating stock tiers and unique hub restock cycles evaluated in deterministic fixed steps (1/60 s).
- **Engine / Renderer (`src/engine/` & `threejs-webgpu-tsl`)**:
  - TSL materials for station terminal holographic displays and vendor kiosk lighting.
- **HUD (`src/game/` / UI)**:
  - Interactive station UI modals for vendor trading, crafting socket assembly, and telemetry diagnostics.

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step service/stock simulation.
- `threejs-webgpu-tsl`: TSL shaders for station holographic displays.
- `ui-input-accessibility`: Outpost Hub station interaction menus and inventory trading panels.
