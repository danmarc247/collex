# Spec Delta: Progressive Item Archetypes

## Capability: progressive-item-archetypes

## ADDED Requirements

### Requirement: Canonical Rarity Color Ramp
The item tuning module (`src/sim/items/tuning.ts`) SHALL provide the canonical 6-tier rarity color ramp with exact hex codes: Common (`#E8E8E8`), Uncommon (`#36D96A`), Rare (`#3B8CFF`), Epic (`#B455FF`), Legendary (`#FF8A1F`), and Artifact (`#FF2442`).

#### Scenario: Verify rarity color constants
- **GIVEN** the tuning module is loaded
- **WHEN** querying rarity colors
- **THEN** Common returns `#E8E8E8`, Uncommon `#36D96A`, Rare `#3B8CFF`, Epic `#B455FF`, Legendary `#FF8A1F`, and Artifact `#FF2442`.

### Requirement: Fixed-Level Item Economy & Salvage
Items SHALL remain at their generated base level without scaling to the player's current level. Unit K-04 levels from 1 to 99 via XP, and obsolete items can be salvaged into Scrip, Alloy, and Cipher Keys.

#### Scenario: Salvage obsolete fixed-level item
- **GIVEN** K-04 at level 50 owns a level 10 item
- **WHEN** salvaging the item in simulation step
- **THEN** the item is removed and resources (Scrip, Alloy, Cipher Keys) are credited deterministically.

### Requirement: Progressive Affix Generation & Stat Curves
The item generation module (`src/sim/items/generate.ts`, `src/sim/items/stats.ts`) SHALL generate ARPG-inspired conditional affixes and calculate stats using incremental curves.

#### Scenario: Generate item with conditional affixes
- **GIVEN** a generation seed and item base type
- **WHEN** generating an item at a specified rarity
- **THEN** valid primary stats and conditional affixes are assigned deterministically without accessing DOM or random globals.
