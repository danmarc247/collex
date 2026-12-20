# Tasks: Dynamic Character-Level Scaling & 6-Tier Progressive Rarity Unlocking

## 1. Core Simulation & Rarity Scaling Module
- [ ] 1.1 Implement pure deterministic module `src/sim/items/dynamicRarityScaling.ts` with 6 rarity tiers, level unlock thresholds, and logarithmic/smooth curves.
- [ ] 1.2 Implement `maxEligibleTierForLevel(L)` and hard level-gate enforcement preventing zero-weight or locked tier drops.
- [ ] 1.3 Implement dynamic item level (`ilvl`) calculation and stat power multiplier formulas matching installment bands and source offsets.

## 2. Unit Tests & Verification
- [ ] 2.1 Create comprehensive unit tests in `tests/sim/dynamicRarityScaling.test.ts` covering Lv 1-2 Common-only guarantee, unlock thresholds, and deterministic reproducibility.
- [ ] 2.2 Verify full compliance with OpenSpec strict validation and run test suites successfully.
