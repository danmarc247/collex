# Design: Progressive Item Archetypes & Fixed-Level Progression

## Architecture & Skills

- **Skills applied**: `game-systems`, `test-strategy`, `spec-workflow`.
- **Modules affected**:
  - `src/sim/items/tuning.ts`: Canonical rarity definitions and color ramp constants.
  - `src/sim/items/stats.ts`: Stat calculation and affix multipliers.
  - `src/sim/items/generate.ts`: Procedural item affix generation and tier weighting.
  - `src/sim/progression.ts`: Unit K-04 leveling (1-99) and salvage economics (Scrip, Alloy, Cipher Keys).

## Determinism & Purity

- All item generation, stat rolls, and curve calculations reside strictly within `src/sim/`, importing neither `three` nor the DOM, ensuring full determinism per seed and step.

## References

- Follows `AGENTS.md` simulation purity rules and `openspec/config.yaml` guidelines.
