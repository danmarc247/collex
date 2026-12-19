## MODIFIED Requirements

### Requirement: What a level changes
Each level gained SHALL raise the player's maximum health by 12, fill health and energy, and raise weapon damage by 8 percent of the level 1 value: weapon damage SHALL be multiplied by 1 plus 0.08 times (level minus 1). Maximum health SHALL always be 100 plus 12 times (level minus 1) plus the retention stat, at least 1, whenever it is computed: on a level-up, when equipment changes, when the hub is entered and when a save is loaded. Changing equipment SHALL NOT heal the player; health SHALL only be lowered to the new maximum when it would exceed it. A level SHALL NOT change item stats, drop levels or enemy levels.

#### Scenario: Level up refills
- **WHEN** the player levels up at 40 of 100 health and 10 energy
- **THEN** maximum health is 112, health is 112 and energy is at its maximum

#### Scenario: Damage multiplier
- **WHEN** the character is level 1, 11 and 51 with a weapon of sheet damage 24
- **THEN** the weapon damage before percentages is 24.0, 43.2 and 120.0

#### Scenario: Items do not change
- **WHEN** the character levels up while holding a level 3 halberd
- **THEN** the halberd's level and stats are unchanged

#### Scenario: Level bonus survives equipment and the hub
- **WHEN** the character reaches level 3, equips a chest piece with 30 retention and then enters the hub
- **THEN** maximum health is 154 after the equip and after the hub arrival

#### Scenario: Equipping does not heal
- **WHEN** the player at 40 of 100 health equips a chest piece with 50 retention, and later removes it
- **THEN** health stays 40 and maximum health is 150, then 100

#### Scenario: Health never above maximum
- **WHEN** the player at 150 of 150 health loses 50 retention by unequipping
- **THEN** health and maximum health are 100
