# Design: Dynamic Enemy Level Variance and Overlay Nameplates

## Architecture & Data Flow
- **Simulation Layer (`src/sim/systems/enemyLevelScaling.ts`)**:
  - Computes deterministic level variance using seed hashing over `(seed, zoneId, floorIndex, enemyId)`.
  - Applies role-based weighting and clamps against character level and rarity caps.
  - Scales HP, damage, and rewards coherently.
- **Rendering & UI Layer (`src/game/hud/floats.ts`)**:
  - Projects 3D world positions of enemy head anchors to 2D screen space.
  - Enforces max 12 visible nameplates using priority sort (hovered > boss/elite > lowest HP% > distance within 14m).
  - Performs 2D AABB vertical de-overlap pass in max 2 iterations without garbage allocation.
  - Renders compact level badges (`LV XX`) with relative threat coloring.

## Key Data Structures
- `EnemyLevelScalingConfig`: role weights, delta range `[-2, +2]`.
- `NameplateEntry`: screen coordinates, bounds, priority metrics, entity ID.
- `Settings`: `enemyNameplates: boolean` persisted in settings store.

## Correctness & Determinism
- Zero `Math.random()` in `src/sim`.
- Strict tabular monospace font styling (`>= 12px`).
- No external game/franchise terms; strictly "Energy" / "Stamina" (no "mana").
