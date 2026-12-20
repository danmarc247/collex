# Design: Dynamic Character-Level Scaling & 6-Tier Progressive Rarity Unlocking

## Architecture & Pure Sim Principles
All functions reside in `src/sim/items/dynamicRarityScaling.ts`.
- **Zero Side Effects**: No `Math.random()`, `Date.now()`, `Three.js`, or DOM references.
- **Deterministic**: Consumes `sim.rng.loot` or passed pure RNG seed/number generators.

## Mathematical Models
1. **Rarity Weights & Level Gates**:
   - For a given character level $L$, each tier $t \in \{1..6\}$ has a base weight function $W_t(L)$.
   - If $L < \text{unlockLevel}(t)$, $W_t(L) = 0$.
   - Logarithmic / smooth polynomial ramp-up formulas as specified in requirements.

2. **Hard Level-Gate Rule**:
   - `maxEligibleTierForLevel(L)` determines the highest unlocked tier.
   - Source multipliers (`mob 1.0x`, `elite 1.6x`, `boss 2.8x`, depth bonus `+10%/floor`) only apply to tiers where $W_t(L) > 0$.

3. **Item Level (`ilvl`) & Stat Power**:
   - Effective encounter level scales with $L$ and active Installment band + depth offset.
   - `ilvl = effectiveLevel + sourceOffset` (mob `+0`, elite `+1`, boss `+2`).
   - Stat power multiplier = \((1 + 0.14 \times (\text{ilvl} - 1) + 0.004 \times (\text{ilvl} - 1)^2) \times \text{tierMultiplier}\).
   - Tier multipliers: Common `1.00`, Uncommon `1.18`, Rare `1.38`, Epic `1.62`, Legendary `1.90`, Artifact `2.25`.
