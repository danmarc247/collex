# Design: Endless Stacks and Modifiers

## Architecture & Systems
- **Simulation (`src/sim/`)**: Add endless depth state, deterministic depth scaling formulas, sector mutators, and Tier 6 Paradox drop curve logic in pure functions without DOM or `three` imports.
- **Engine & Game (`src/engine/`, `src/game/`)**: Connect endless depth progression, telemetry (`bestDepth`), and HUD status indicators for active mutators.

## Skills & Constraints
- Follow AGENTS.md rules strictly: deterministic simulation, no floating randoms in `src/sim`, strict TypeScript.
- Follow superpowers verification discipline.
