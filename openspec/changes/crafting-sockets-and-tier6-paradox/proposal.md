# Proposal: Crafting Sockets, Lens Gems, Cue Cores, Rig Calibration, Dubbing Affix Rerolls, and Tier 6 Unredacted Paradox Affixes

## Overview
This change introduces deep gear crafting systems:
- **Lens Gems**: `sodium_overdrive`, `chromatic_shearing`, `industrial_cyan`, `monochrome_bleach`.
- **Cue Cores**: `missed_mark`, `budget_cut`, `second_take`, `cut_to_black`.
- **Rig Calibration**: Level 0 to 15 scaling bonuses.
- **Dubbing Affix Rerolls**: Consumable-driven affix re-rolls.
- **Tier 6 Unredacted Paradox Affixes**: Rare affixes that break normal stat caps.

## Out of Scope
- Multiplayer gear trading network.
- 3D audio spatial mixing for crafting bench UI.

## New Packages & Asset Sources
- None. Uses existing ECS traits, Zod schemas, and UI store.

## Rule Breakers
- None. Fully adheres to `AGENTS.md` and deterministic sim rules (`src/sim`).
