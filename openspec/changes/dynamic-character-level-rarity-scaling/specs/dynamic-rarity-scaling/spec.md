# Specification: Dynamic Rarity Scaling

## ADDED Requirements

### Requirement: Six Rarity Tiers and Level Gates
The system SHALL support 6 distinct rarity tiers with strict level unlocks: Common (Lv 1, 100% at Lv 1-2), Uncommon (Lv 3), Rare (Lv 6), Epic (Lv 12), Legendary (Lv 18), and Artifact (Lv 25).

#### Scenario: Level 1-2 Common Only Drop Restriction
- **WHEN** a player character is at level 1 or 2 and acquires loot from any source
- **THEN** the dropped item MUST be 100% Common rarity with zero probability of higher tiers.

#### Scenario: Uncommon Tier Unlocking at Level 3
- **WHEN** a player character reaches level 3
- **THEN** Uncommon rarity unlocks with a starting weight scaling smoothly toward the cap.

### Requirement: Hard Level Gate Enforcement
Drop source multipliers and rng rolls SHALL NOT produce any tier whose weight at character level L is strictly 0 or above `maxEligibleTierForLevel(L)`.

#### Scenario: Preventing High Tiers at Low Levels
- **WHEN** rolling loot for a level 5 character against boss multipliers
- **THEN** Epic, Legendary, and Artifact tiers SHALL have zero chance of selection.

### Requirement: Dynamic Item Level and Stat Power Scaling
Dropped items SHALL calculate effective item level based on character level, installment band, and source offset, scaling stat power smoothly.

#### Scenario: Stat Power Multiplier Calculation
- **WHEN** calculating item power for an item level 10 Epic item
- **THEN** the stat power multiplier MUST apply the exact formula incorporating ilvl and tier multiplier 1.62.

### Requirement: Pure Deterministic Simulation
All dynamic rarity and scaling functions SHALL be pure, deterministic, and free of Math.random, Date.now, Three.js, or DOM calls.

#### Scenario: Deterministic Loot Generation
- **WHEN** invoking `calculateDropRates` and `rollRarity` with a given character level and pure RNG source
- **THEN** the result MUST be completely deterministic and reproducible.
