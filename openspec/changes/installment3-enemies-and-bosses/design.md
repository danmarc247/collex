# Design: Installment III Enemies and Bosses (Gallery & Optic)

## Architecture & Systems
- **Simulation (`src/sim`)**: Pure deterministic logic for enemy state machines, pathfinding/movement, attack cool-downs, beam-split telegraph timers, and affix modifier calculations. Imports neither Three.js nor the DOM.
- **Engine / Renderer (`src/engine`)**: Instantiates enemy meshes, refraction materials via TSL, and beam-split telegraph visual indicators.
- **Game (`src/game`)**: Coordinates zone encounter spawning, boss phase transitions, and HUD sync.

## Skills Involved
- `game-systems`: ECS traits, deterministic step logic, deterministic RNG.
- `threejs-webgpu-tsl`: TSL materials for refractive enemies and beam-split laser telegraphs.
- `spec-workflow`: OpenSpec change lifecycle and validation.

## References
- Follows binding rules in `AGENTS.md`.
