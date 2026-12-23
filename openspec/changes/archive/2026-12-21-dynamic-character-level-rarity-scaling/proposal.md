# Proposal: Dynamic Character-Level Scaling & 6-Tier Progressive Rarity Unlocking

## Summary
Implement a robust, mathematical progression system for Collex where loot rarity and encounter levels scale dynamically with the player's character level. This introduces 6 distinct rarity tiers with strict level gates, logarithmic curve drop rates, hard level-gate rules preventing high-tier items from dropping at low levels, and deterministic pure simulation math in `src/sim/items/dynamicRarityScaling.ts`.

## Motivation
To provide a deeply rewarding, structured progression arc where players gradually unlock higher rarity tiers as their character levels up, ensuring that early-game loot is strictly constrained to Common items and high-tier items (Epic, Legendary, Artifact) require reaching advanced levels.

## Proposed Changes
- Create `src/sim/items/dynamicRarityScaling.ts` containing pure, deterministic scaling functions (zero randomness, zero side effects).
- Specify 6 Rarity Tiers:
  1. **Common** (`Issue`) - Unlocks at Lv 1 (100% at Lv 1-2).
  2. **Uncommon** (`Field-Modified`) - Unlocks at Lv 3 (~4% at Lv 3, ramping to ~30% cap by Lv 22).
  3. **Rare** (`Contraband`) - Unlocks at Lv 6 (~1% at Lv 6, ramping to ~11% cap at Lv 30).
  4. **Epic** (`Experimental Prototype`) - Unlocks at Lv 12 (~0.4% at Lv 12, ramping to ~4.5% cap at Lv 30).
  5. **Legendary** (`Director's Cut` / `Socketed Rig Frame`) - Unlocks at Lv 18 (~0.15% at Lv 18, ramping to ~1.8% cap at Lv 30).
  6. **Artifact** (`Unredacted Paradox`) - Unlocks at Lv 25 (~0.04% at Lv 25, ramping to ~0.45% cap at Lv 30+).
- Enforce strict Hard Level-Gate Rule: drop source multipliers only apply to tiers with weight `> 0` at character level `L`.
- Implement dynamic encounter & item-level scaling with smooth stat power multipliers matched to enemy curves.
