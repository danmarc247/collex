# Design: Dynamic Enemy Level Variance and Overlay Nameplates

## Architecture & Data Flow
- **Simulation Layer (`src/sim/systems/enemyLevelScaling.ts`)**:
  - Computes deterministic level variance using seed hashing over `(seed, zoneId, floorIndex, enemyId)`.
  - Non-boss roles use weighted deltas in `[-2, +2]` clamped `>= 1`; `role === 'boss'` ALWAYS spawns at `playerLevelAtSpawn + 3` (`BOSS_LEVEL_DELTA = 3`).
  - **Frozen Spawn-Time Level Invariant (`frozenAtSpawn: true`)**: enemy `spawnLevel` is frozen when spawned and NEVER changes if K-04 levels up mid-zone.
  - **Live Level-Delta Modifiers (`computeLevelDeltaCombatModifiers(enemySpawnLevel, playerCurrentLevel)`)**: evaluates `delta = enemySpawnLevel - playerCurrentLevel` dynamically against the balance table:
    - `damageTakenMult`: `d <= -3` -> `1.20`, `-2` -> `1.14`, `-1` -> `1.07`, `0` -> `1.00`, `+1` -> `0.93`, `+2` -> `0.86`, `+3` (Boss at spawn) -> `0.80` (`-20%` damage taken = `+25%` effective HP), `d >= +4` -> `0.72` (floor).
    - `xpMult`: `d <= -4` -> `0.35` (floor), `-3` -> `0.55`, `-2` -> `0.72`, `-1` -> `0.86`, `0` -> `1.00`, `+1` -> `1.14`, `+2` -> `1.28`, `+3` (Boss at spawn) -> `1.45`, `d >= +4` -> `1.55` (cap).
    - Threat classification (`classifyRelativeThreat`): `delta <= -1` `'below'` (`#8C96A4`), `0` `'even'` (`#F5F5F7`), `+1` `'elevated'` (`#FFB347`), `delta >= 2` (including `+3` Bosses) `'danger'` (`#FF2442`).
- **Rendering & UI Layer (`src/game/hud/floats.ts`)**:
  - Projects 3D world positions of enemy head anchors to 2D screen space.
  - Enforces max 12 visible nameplates using priority sort (hovered > boss/elite > lowest HP% > distance within 14m).
  - Performs 2D AABB vertical de-overlap pass in max 2 iterations without garbage allocation.
  - Renders compact level badges (`LV XX`) with relative threat coloring.

## Key Data Structures
- `EnemyLevelScalingConfig`: role weights, non-boss delta range `[-2, +2]`, `BOSS_LEVEL_DELTA = 3`, `frozenAtSpawn: true`.
- `LevelDeltaCombatModifiers`: `{ delta, damageTakenMult, xpMult, threatBand, threatHex }`.
- `NameplateEntry`: screen coordinates, bounds, priority metrics, entity ID.
- `Settings`: `enemyNameplates: boolean` persisted in settings store.

## Correctness & Determinism
- Zero `Math.random()` in `src/sim`.
- Strict tabular monospace font styling (`>= 12px`).
- No external game/franchise terms; strictly "Energy" / "Stamina" (no "mana").
