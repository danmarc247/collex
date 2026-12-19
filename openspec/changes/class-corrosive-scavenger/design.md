# Design: Corrosive Scavenger Rig Specialization (Class 4)

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../AGENTS.md) (`src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `level-generation`, `game-feel`.

## Architecture & File Map
### 1. Simulation (`src/sim/`)
- `src/sim/traits.ts`: Add Class 4 Corrosive Scavenger trait and corrosive passive stats (`chemCloudPower`, `paintSpeedBonus`, `hazardImmunity`, `stimPotency`, `scripBonus`, `salvageBonus`).
- `src/sim/systems/corrosive.ts`: Chemical cloud deployment, paint-splatter velocity multipliers, hazard immunity checks, and stim/scrip bonuses.
- `src/sim/summary.ts`: Expose class specialization state in `snapshot()`.

### 2. Rendering & HUD (`src/game/`)
- `src/game/view/fx/corrosiveClouds.ts`: Chemical cloud particle and TSL shader visualization.
- `src/game/hud/`: Display Class 4 active stats and bonus salvage counters.
