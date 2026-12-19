# Design: Zone Subdeck Media and Cyanotype Vault

## Architecture & Systems
- **Simulation (`src/sim/zones/`)**: Implements `subdeck_media` and `cyanotype_vault` ECS system logic, hazard grids, deterministic enemy AI behaviors, and loot table rolling governed strictly by fixed-step updates without wall-clock time or `Math.random()`.
- **Renderer (`src/engine/`)**: Implements TSL caustic shaders for subdeck media walls and Prussian-blue photogram glow effects for cyanotype vault in accordance with `threejs-webgpu-tsl` and WebGL 2 fallback support (`?forceWebGL=1`).
- **HUD (`src/game/`)**: Displays zone-specific status indicators (optical heat, shadow-lock timer, photogram exposure gauge).

## Skills & Rules
- Follows `AGENTS.md` rules strictly (no raw WebGL, deterministic simulation, AGPL-3.0 compliance).
- References `.agents/skills/game-systems/`, `.agents/skills/threejs-webgpu-tsl/`, and `.agents/skills/level-generation/`.
