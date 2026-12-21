## ADDED Requirements

### Requirement: Zone loot is independent of enemy count
A campaign floor SHALL pay the same expected number of items and amount of Scrip, tape and redactions whatever the number of enemies on it is. The reference is the drop table times 474 normal enemies (Sector I) or 512 (other Sectors) and 14 elites per floor. Item tiers, stims, boss loot and chests SHALL stay as they are, and enemies summoned during a fight SHALL drop what the table says.

#### Scenario: Same loot with fewer enemies
- **WHEN** a campaign floor is built
- **THEN** the loot factors of its normal enemies add up to the reference number, and those of its elites to 14

#### Scenario: Material follows the factor
- **WHEN** 12,000 kills are rolled with loot factor 2.8 and 12,000 without
- **THEN** items, Scrip, tape and redactions are about 2.8 times as many, and stims are the same

#### Scenario: Bosses and summons
- **WHEN** the Zone boss or a summoned enemy dies
- **THEN** its loot factor is 1
