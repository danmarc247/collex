# Design: Installment V Enemies and Finale Boss

## Architecture & Systems
- **Simulation (`src/sim/combat/`, `src/sim/ai/`)**: Add synaptic weavers, astrolabe arbiters, void fracture hounds, and the multi-phase Wet Room Capstone Boss. All enemy behaviors, attack telegraphs, phase transitions, and reward generation are deterministic fixed-step systems (`step()`).
- **Rendering & TSL (`src/engine/shaders/`, `src/engine/renderer/`)**: TSL glowing node materials for void fractures, astrolabe shields, and multi-phase boss visual transformations (WebGPU & WebGL 2 fallback).
- **Game / HUD (`src/game/scenes/`, `src/game/hud/`)**: Wet Room boss arena orchestration, multi-bar boss HP HUD, and Tier 5/6 Paradox reward payout screen leading into the ending transition.

## Skills Applied
- `game-systems`, `threejs-webgpu-tsl`, `test-strategy`, `verify-game`
