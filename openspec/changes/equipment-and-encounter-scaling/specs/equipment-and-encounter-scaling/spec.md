# Equipment and encounter scaling

## Purpose

Make investment in equipment necessary at the end of the campaign while keeping recovery possible.

## ADDED Requirements

### Requirement: Equipment contributes to combat outcomes

The simulation SHALL apply the effective weapon, armour, affixes, sockets, calibration, skills and unlocked passives consistently with displayed stats. Empty slots SHALL grant no item benefits.

#### Scenario: Compare loadouts at fixed level

- **WHEN** the same seeded encounter runs at levels 1, 10, 20, 27 and 30 with empty slots, a starter weapon, gear ten levels behind where possible, earned gear and high quality gear
- **THEN** the report separates damage dealt, health lost, shield absorption, time, deaths and retries for packs, elites and bosses across rifle, shotgun and halberd runs
- **AND** controlled changes to applicable offensive and defensive stats improve their corresponding outcomes before the documented caps

### Requirement: Endgame needs equipment

A level 30 character with all slots empty SHALL be unable to win the finale or a Zone scaled to level 30. The simulation SHALL use visible combat mechanics without an instant death or a hidden equipment check.

#### Scenario: Unarmed endgame

- **WHEN** a level 30 character enters the finale or a level 30 Zone without equipment
- **THEN** an unarmed strategy including skills and perfect avoidance cannot defeat the mandatory opposition
- **AND** surviving a time-limited test alone is insufficient evidence of this property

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
