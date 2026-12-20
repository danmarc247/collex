# Proposal: Dynamic Enemy Level Variance and Anti-Chaos Overlay Nameplates

## Summary
Implement dynamic enemy level variance (`-2` to `+2` relative to K-04), compact level indicators next to integrity and energy bars, and toggleable anti-chaos 2D HTML/CSS overlay nameplates with deterministic AABB de-overlap and distance/priority capping.

## Motivation
Adds tactical depth and visual clarity to combat encounters by introducing level variance across enemy tiers, clear threat-colored level badges, and robust anti-chaos nameplate culling and de-overlap rules to prevent visual clutter during dense skirmishes.

## Proposed Changes
1. **Dynamic Enemy Level Variance (`-2` to `+2`)**:
   - Pure deterministic roll in `src/sim/systems/enemyLevelScaling.ts` (seeded by `(seed, zoneId, floorIndex, enemyId)`, zero `Math.random()`).
   - Clamped to `enemyLevel = Math.max(1, characterLevel + delta)` where `delta ∈ [-2, +2]`.
   - Role/tier weighting (Common `-2..+1`, Core/Heavy `-1..+1`, Rare Elite `+1..+2`, Zone Boss strictly `+2`) with rarity cap enforcement.
2. **Compact Level Indicators**:
   - Crisp level badge (`LV XX`, `>= 12px` tabular monospace) next to integrity and energy bars for enemies and K-04.
   - Relative-threat color coding: `-2/-1` slate (`#8C96A4`), `0` white (`#F5F5F7`), `+1` amber (`#FFB347`), `+2` crimson (`#FF2442`).
3. **Toggleable Anti-Chaos Overlay Nameplates**:
   - 2D HTML/CSS overlay layer (`src/game/hud/floats.ts`) projected from 3D world positions.
   - Active by default (`settings.enemyNameplates: true`), toggleable in Settings (`ENEMY NAMEPLATES: ON / OFF`), persisted.
   - Hard cap of `<= 12` simultaneous nameplates prioritized by hover/target > boss/elite > lowest HP% > nearest within `14 m`.
   - 2D vertical AABB de-overlap pass (max 2 iterations, zero allocations) and clean modal/off hiding.
