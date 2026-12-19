# Specs: crafting-and-paradox

## ADDED Requirements

### Requirement: Lens Gem Socket Effects
The simulation SHALL support socketing Lens Gems into gear slots, applying specific modifier traits: `sodium_overdrive`, `chromatic_shearing`, `industrial_cyan`, and `monochrome_bleach`. Each gem alters attack speed, elemental damage conversion, or critical multipliers deterministically.

#### Scenario: Socketing Sodium Overdrive increases attack speed and thermal conversion
- **GIVEN** a gear piece with an empty socket and a player entity
- **WHEN** the simulation processes the socketing of `sodium_overdrive` and steps by 60 ticks
- **THEN** the player attack speed increases by 15.0% and thermal damage conversion is set to 25.0% without floating point drift.

### Requirement: Cue Core Socket Modifiers
The simulation SHALL support Cue Cores (`missed_mark`, `budget_cut`, `second_take`, `cut_to_black`) providing high-risk high-reward operational modifiers such as critical multi spikes or resource drain on miss.

#### Scenario: Equipping Cut to Black Cue Core grants massive crit multiplier with resource penalty
- **GIVEN** a player entity with a compatible core slot
- **WHEN** `cut_to_black` Cue Core is equipped and 3 simulation steps run
- **THEN** critical multiplier increases by 120.0% while ability energy regeneration is reduced by 30.0%.

### Requirement: Rig Calibration 0-15 Scaling
The simulation SHALL support rig calibration levels from 0 to 15, scaling base defense and capacity stats deterministically using fixed step integer curves.

#### Scenario: Upgrading rig calibration from level 0 to level 15 scales base armor and max shield
- **GIVEN** a player rig at calibration level 0
- **WHEN** calibration level is upgraded to 15 over successive simulation steps
- **THEN** base armor increases by exactly 150 points and max shield capacity increases by 300 points.

### Requirement: Dubbing Affix Rerolls
The simulation SHALL support consumable-driven affix rerolls (`dubbing`) on gear pieces, preserving slot types while rerolling numerical roll ranges within valid bounds.

#### Scenario: Rerolling gear affixes with Dubbing consumes item and updates affix rolls deterministically
- **GIVEN** a gear piece with rolled affixes and a player inventory containing Dubbing consumables
- **WHEN** a dubbing reroll action is executed with seed 42
- **THEN** the Dubbing consumable count decreases by 1 and the gear affixes receive new valid random rolls within tier bounds.

### Requirement: Tier 6 Unredacted Paradox Affixes
The simulation SHALL support Tier 6 Unredacted Paradox affixes that deliberately break normal game stat caps (such as exceeding 100% critical hit chance or bypassing cooldown limits), managed via strict deterministic validation rules.

#### Scenario: Equipping a Tier 6 Unredacted Paradox affix breaks normal critical hit cap
- **GIVEN** a gear piece featuring a Tier 6 Unredacted Paradox affix ("Overcapped Singularity")
- **WHEN** the simulation evaluates total player critical hit chance at step 10
- **THEN** the effective critical hit chance exceeds 100% (e.g., 145%) and triggers deterministic overcrit cascading damage.
