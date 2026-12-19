# Proposal: Progressive Item Archetypes & Fixed-Level Progression

## Why

Collex requires a deeply engaging, deterministic ARPG loot and progression system rooted in hard sci-fi rules (`AGENTS.md`, `GAME.md`). Players need clear rarity visualization, fixed-level item design where characters progress via XP and salvage obsolete gear rather than item level scaling, and complex progressive affixes inspired by ARPG itemization standards with incremental idle-style curve calculations.

## What Changes

1. **Canonical 6-Tier ARPG Rarity Color Ramp (`src/sim/items/tuning.ts`):**
   - Establish strict hex colors for rarity: `Common` (`#E8E8E8`), `Uncommon` (`#36D96A`), `Rare` (`#3B8CFF`), `Epic` (`#B455FF`), `Legendary` (`#FF8A1F`), and `Artifact` (`#FF2442`).
2. **Fixed-Level Progression & Salvage Model:**
   - Items never scale with player level; Unit K-04 levels `1-99` via accrued XP, discarding or salvaging obsolete items for Scrip, Alloy, and Cipher Keys.
3. **Complex Progressive Affix Generation & Stat Curves (`src/sim/items/generate.ts`, `src/sim/items/stats.ts`):**
   - Arche-inspired stat and conditional affix generation paired with incremental curve calculations in pure simulation code (`src/sim`).

## Out of Scope

- Multiplayer inventory trading networks, 3D animated inventory models, and external market auctions.
