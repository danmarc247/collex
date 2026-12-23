# Equipment and encounter scaling

## Purpose

Reward investment in equipment at the end of the campaign while keeping recovery possible.

## ADDED Requirements

### Requirement: Equipment contributes to combat outcomes

The simulation SHALL apply the effective weapon, armour, affixes, sockets, calibration, skills and unlocked passives consistently with displayed stats. Empty slots SHALL grant no item benefits.

#### Scenario: Compare loadouts at fixed level

- **WHEN** a small set of matched fights compares empty slots, outdated equipment and normally earned equipment with the same seed and level
- **THEN** the report separates damage dealt, health lost, shield absorption, time, deaths and retries for representative packs, elites and bosses
- **AND** controlled changes to applicable offensive and defensive stats improve their corresponding outcomes before the documented caps

### Requirement: Endgame rewards equipment

Ordinary level 30 play without equipment SHALL fail against representative level 30 Zone opposition and the finale. A skilled player MAY win without gear. The game SHALL NOT enforce a required loadout or force a loss.

#### Scenario: Unarmed endgame

- **WHEN** the normal mortal bot attempts a level 30 encounter and the finale with all slots empty, then repeats with earned gear
- **THEN** the unarmed bot takes hits and loses while the equipped bot can win
- **AND** record timeouts separately from deaths and never count a timeout as a death

#### Scenario: Recovery after loss

- **WHEN** a character dies or sells all saleable equipment and spends the proceeds
- **THEN** the character can obtain a usable weapon through normal play without first clearing a level 30 encounter

### Requirement: Campaign challenge rises

The game SHALL keep Zone 0 and Sector I playable with starting equipment and available upgrades. Later encounters SHALL reward reacting to readable attacks within combat fairness limits. The Pale Sovereign SHALL pose the greatest challenge.

#### Scenario: Complete the campaign

- **WHEN** a mortal character progresses with earned equipment through the fifteen Zones and the finale
- **THEN** all three tested weapon classes can finish without assisted clears and the report distinguishes initial clears from repeat fights

#### Scenario: Measure reactions in every boss fight

- **WHEN** matched characters react to warnings or hold their ground against each Zone boss and the Pale Sovereign
- **THEN** every stage of the intended attack sequence runs with legal warning times, damage limits and recovery opportunities
- **AND** ignoring warnings becomes more costly across Sectors with the highest pressure in the finale, measured separately for health and shields
