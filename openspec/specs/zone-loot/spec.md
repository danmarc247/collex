# zone-loot Specification

## Purpose

Keep the amount of material earned from a campaign Zone consistent as its enemy population changes.

## Requirements

### Requirement: Zone material is independent of enemy count
A campaign floor SHALL pay the same expected amount of Scrip, tape and redactions whatever the number of enemies on it is. The reference is the drop table times 474 normal enemies (Sector I) or 512 (other Sectors) and 14 elites per floor. Items SHALL follow the kills: each enemy has the drop table's chance per kill. Item tiers, stims, boss loot and chests SHALL stay as they are, and enemies summoned during a fight SHALL drop what the table says.

#### Scenario: Same material with fewer enemies
- **WHEN** a campaign floor is built
- **THEN** the material factors of its normal enemies add up to the reference number, those of its elites to 14, and every item factor is 1

#### Scenario: Items and material follow their own factor, stims none
- **WHEN** 12,000 kills are rolled with material factor 2.8 and item factor 1, and 12,000 without factors
- **THEN** Scrip, tape and redactions are about 2.8 times as many, and items and stims are the same

#### Scenario: Bosses and summons
- **WHEN** the Zone boss or a summoned enemy dies
- **THEN** its item and material factors are 1
