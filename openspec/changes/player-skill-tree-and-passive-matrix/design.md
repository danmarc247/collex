# Design: Player Skill Tree and Passive Matrix

## Architecture & Systems
- **Simulation (`src/sim`)**: Implements deterministic skill tree graph, node unlocking rules, level-up points, stat aggregation, and Scrip deduction for respec. Imports neither `three` nor DOM.
- **Engine/Renderer (`src/engine`)**: No changes required for sim state.
- **Game/HUD (`src/game`)**: HTML/CSS HUD graph UI for visual tree navigation, node allocation, and passive status display.

## Skills Applied
- `game-systems`: ECS / deterministic sim state.
- `ui-input-accessibility`: HUD graph layout and interaction.
