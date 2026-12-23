# Design: Progressive Item Archetypes & Fixed-Level Progression

## Architecture & Skills

- **Skills applied**: `game-systems`, `test-strategy`, `spec-workflow`.
- **Modules affected**:
  - `src/sim/items/tuning.ts`: Canonical rarity definitions and color ramp constants.
  - `src/sim/items/stats.ts`: Stat calculation and affix multipliers.
  - `src/sim/items/generate.ts`: Procedural item affix generation and tier weighting.
  - `src/sim/tuning/progression.ts` defines levels 1–30. The Prop Table in `src/sim/economy/index.ts` pays Tape according to `src/sim/items/resale.ts`.

## Determinism & Purity

- All item generation, stat rolls, and curve calculations reside strictly within `src/sim/`, importing neither `three` nor the DOM, ensuring full determinism per seed and step.

## References

- Follows `AGENTS.md` simulation purity rules and `openspec/config.yaml` guidelines.
