# Tasks: Dynamic Enemy Level Variance and Overlay Nameplates

## 1. Enemy Level Variance System
- [ ] 1.1 Implement pure deterministic level rolling in `src/sim/systems/enemyLevelScaling.ts` using seed hashing over `(seed, zoneId, floorIndex, enemyId)` with zero `Math.random()`.
- [ ] 1.2 Enforce delta range `[-2, +2]` clamped to `Math.max(1, characterLevel + delta)` with role/tier weighting and rarity caps.
- [ ] 1.3 Coherently scale enemy HP, damage, XP, and item level rewards.

## 2. Compact Level Indicators and Threat Coloring
- [ ] 2.1 Render compact level badge (`LV XX`, `>= 12px` tabular monospace) next to enemy integrity and energy bars.
- [ ] 2.2 Render matching compact level badge on K-04's bottom-left integrity and stamina/energy bars.
- [ ] 2.3 Implement relative-threat color coding (`-2/-1` slate `#8C96A4`, `0` white `#F5F5F7`, `+1` amber `#FFB347`, `+2` crimson `#FF2442`).

## 3. Toggleable Anti-Chaos Overlay Nameplates
- [ ] 3.1 Implement 2D HTML/CSS overlay nameplate system in `src/game/hud/floats.ts` projected from 3D world coordinates.
- [ ] 3.2 Add settings persistence for `settings.enemyNameplates` (default `true`) and toggle in the Settings menu.
- [ ] 3.3 Enforce hard cap of `<= 12` simultaneous nameplates prioritized by hover/target > boss/elite > lowest HP% > distance within 14m.
- [ ] 3.4 Implement lightweight 2D vertical AABB de-overlap pass (max 2 iterations, zero allocations) and modal/off hiding.
