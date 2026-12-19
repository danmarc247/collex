# Design: Sector 01 Weapons and Gear Progression

## Applicable Skills
- `superpowers` (TDD, systematic debugging, verification)
- `game-systems` (ECS traits, fixed-step simulation, deterministic RNG)
- `threejs-webgpu-tsl` (WebGPU rendering, TSL materials for weapon effects and floodlight beam)
- `ui-input-accessibility` (HUD inventory and tooltips)

## Component Changes
- `src/sim/items/weapons.ts`: Pure sim definitions for `halberd`, `baton`, `shotgun`, `rifle`, and `proptool` (combo frames, hit arcs, static debt, still-crit).
- `src/sim/items/gear.ts`: Tier 1–3 armor, lanyards, stats, resist scaling, and drop rate pacing.
- `src/sim/economy/outpost.ts`: Outpost-04 calibration, scrap, and vendor upgrade costs.
- `src/game/view/actors/weapons.ts`: Three.js WebGPU/TSL visual sync for weapon swings, rail beam, and floodlight.
- `src/game/hud/inventory.ts`: HTML/CSS inventory sheet tooltips and stat deltas.
