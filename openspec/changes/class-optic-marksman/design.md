# Design: Optic Marksman Rig Specialization

## Architecture & Systems
- **Simulation (`src/sim`)**: Implements Optic Marksman rig traits, rail-rifle still-crit ramp timer (accumulating stability when stationary), piercing thermal targeting raycasts/logic, dodge-cancel reload frame windows, and weakpoint crit-damage scaling.
- **Engine / TSL (`src/engine`)**: Thermal targeting visual overlay shader, rail-rifle charge and scope bloom using Three.js TSL.
- **Game / HUD (`src/game`)**: Optic Marksman HUD widget displaying stability charge, thermal scope overlay, and active reload window prompt.

## Skills Applied
- `game-systems`
- `threejs-webgpu-tsl`
- `spec-workflow`
