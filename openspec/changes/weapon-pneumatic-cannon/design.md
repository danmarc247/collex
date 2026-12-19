# Design: Pneumatic Cannon Weapon Family (Tiers 1–6)

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS combat, weapon stats, fixed-step simulation)
  - `threejs-webgpu-tsl` (muzzle flash materials and particle FX)
  - `test-strategy` & `verify-game` (unit & browser testing)

## Architecture & File Map
### 1. Simulation (`src/sim/`)
- Add pneumatic cannon weapon bases (`Tier 1` through `Tier 6`) in `src/sim/items/weapons.ts`.
- Update `src/sim/systems/combat.ts` to support multi-pellet spread discharge, independent per-pellet crit rolls, distance-scaled stagger/knockback, and slug variant ailment infusion.
### 2. Rendering (`src/game/view/`)
- Add pneumatic cannon muzzle flash controller and particle emission in `src/game/view/fx/`.
