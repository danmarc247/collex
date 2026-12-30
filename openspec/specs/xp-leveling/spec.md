# xp-leveling Specification

## Purpose

Convert combat experience into player levels and track progress toward the next level.

## Requirements

### Requirement: Kill XP
Every enemy kill SHALL grant XP through the kill bookkeeping and through no other source in play. Outside campaign Zones the base XP SHALL be 18 plus 8 times the enemy's level, times 2.5 for an elite and times 8 for a boss. In a campaign Zone the base XP SHALL follow *Zone XP budget*.

#### Scenario: Stand-in at level 1
- **WHEN** a level 1 non-elite stand-in dies outside a campaign Zone at player level 1
- **THEN** the player gains 26 XP

#### Scenario: Elite and boss
- **WHEN** a level 3 elite enforcer dies, and the level 3 Understudy dies, outside a campaign Zone at player level 3
- **THEN** the gains are 105 XP (42 times 2.5) and 336 XP (42 times 8)

#### Scenario: Deeper enemies pay more
- **WHEN** non-elite enemies of levels 1, 8 and 14 die outside a campaign Zone, each at the same player level
- **THEN** the gains are 26, 82 and 130 XP

### Requirement: Level difference changes kill XP
The level-difference factor (0.35 to 1.55) SHALL multiply the base XP of a kill, and for enemies 3 or more levels above the character the share of `level-gap`, *Less XP far above the character*, SHALL multiply it as well.

#### Scenario: Kill far above the character
- **WHEN** an enemy 3 or more levels above the character dies
- **THEN** its base XP is multiplied by the level-difference factor (0.35 to 1.55) and also by the share of `level-gap`, *Less XP far above the character*

### Requirement: Kill XP keeps its fraction
XP SHALL be kept with its fraction; displays SHALL round down.

#### Scenario: Small shares add up
- **WHEN** 100 kills worth 0.15 XP each are granted
- **THEN** XP has risen by 15, not by 0

### Requirement: Level curve
The character SHALL have a level from 1 to 30, starting at 1 with 0 XP. Advancing from level L to L plus 1 SHALL need round(100 times 1.22 to the power (L minus 1)) XP. Surplus XP SHALL carry over, several levels MAY be gained by one kill, and no level above 30 SHALL be reached.

#### Scenario: Thresholds
- **WHEN** the XP needed for levels 1 to 10 is read
- **THEN** it is 100, 122, 149, 182, 222, 270, 330, 402, 491 and 599

#### Scenario: New run
- **WHEN** a run is created
- **THEN** the level is 1, XP is 0 and the XP needed is 100

#### Scenario: Carry over
- **WHEN** a player at level 1 with 90 XP gains 40 XP
- **THEN** the level is 2 and XP is 30 with 122 needed

#### Scenario: Multiple levels
- **WHEN** a player at level 1 with 0 XP gains 300 XP at once
- **THEN** the level is 3 (100 and 122 spent), XP is 78 and 149 is needed

#### Scenario: Cap
- **WHEN** a player at level 30 gains XP
- **THEN** the level stays 30

#### Scenario: Four stand-ins to level 2
- **WHEN** four level 1 stand-ins die at level 1 with 0 XP
- **THEN** the character becomes level 2 on the fourth kill (4 times 26 is 104)

### Requirement: What a level changes
Each level gained SHALL raise the player's maximum health by 12, fill health and energy, and raise weapon damage by 8 percent of the level 1 value: weapon damage SHALL be multiplied by 1 plus 0.08 times (level minus 1). A level SHALL NOT change item stats, drop levels or enemy levels.

#### Scenario: Level up refills
- **WHEN** the player levels up at 40 of 100 health and 10 energy
- **THEN** maximum health is 112, health is 112 and energy is at its maximum

#### Scenario: Damage multiplier
- **WHEN** the character is level 1, 11 and 51 with a weapon of sheet damage 24
- **THEN** the weapon damage before percentages is 24.0, 43.2 and 120.0

#### Scenario: Items do not change
- **WHEN** the character levels up while holding a level 3 halberd
- **THEN** the halberd's level and stats are unchanged

### Requirement: Maximum health
Maximum health SHALL always be 100 plus 12 times (level minus 1) plus the retention stat, at least 1, whenever it is computed: on a level-up, when equipment changes, when the hub is entered and when a save is loaded. When equipment raises the maximum, a full-health player SHALL stay full. Injured players SHALL gain no health from equipment. Current health SHALL be capped at the new maximum and dead players SHALL stay dead.

#### Scenario: Level bonus survives equipment and the hub
- **WHEN** the character reaches level 3, equips a chest piece with 30 retention and then enters the hub
- **THEN** maximum health is 154 after the equip and after the hub arrival

#### Scenario: Equipping does not heal
- **WHEN** the player at 40 of 100 health equips a chest piece with 50 retention, and later removes it
- **THEN** health stays 40 and maximum health is 150, then 100

#### Scenario: Health never above maximum
- **WHEN** the player at 150 of 150 health loses 50 retention by unequipping
- **THEN** health and maximum health are 100

### Requirement: Item level is the drop level
An item SHALL keep the level it was generated at for ever. A dropped item SHALL take the level of the enemy that dropped it; items from the hub economy SHALL take the restock level; the character level SHALL NOT influence either.

#### Scenario: Drop level
- **WHEN** a level 8 enemy drops an item while the character is level 20
- **THEN** the item's level is 8

#### Scenario: Restock level
- **WHEN** the hub is entered after 2 cleared sectors
- **THEN** items generated by the economy have level round(1 plus 0.75 times 2), which is 3

#### Scenario: Level range
- **WHEN** an item is generated with a requested level of 0 or 150
- **THEN** its level is 1 or 30

### Requirement: Zone XP budget
In a campaign Zone, kills SHALL share a fixed budget: 1.15 times the XP between the planned entry and exit level of the level table. Once all 15 Zones are cleared the budget SHALL be 20,500 for every Zone. Every floor of the Zone SHALL get an equal share.

#### Scenario: Zone 1 full clear
- **WHEN** a level 1 character with 0 XP kills every enemy of `corroded_noir` on all its floors
- **THEN** the character is level 3

#### Scenario: Campaign in order
- **WHEN** the 15 Zones are fully cleared once in table order in a headless run
- **THEN** the level after each Zone is within one of the planned exit level, and level 27 at the end

#### Scenario: Push to the cap
- **WHEN** a level 27 character fully clears Zones after all 15 are cleared
- **THEN** level 30 is reached during the third or fourth clear

### Requirement: Kill shares on a floor
On a campaign floor the base XP of a kill SHALL be the floor share times the enemy's rank weight (normal 1, elite 2.5, Zone boss 8), divided by the summed weights of all enemies placed on that floor, the Zone boss included on the last floor. Enemies summoned during a fight SHALL grant no XP.

#### Scenario: Shares by rank
- **WHEN** a normal enemy, an elite and the Zone boss die on the same last floor
- **THEN** their base XP stands in the ratio 1 to 2.5 to 8

#### Scenario: Summons pay nothing
- **WHEN** a boss summons a helper in a campaign Zone and the helper dies
- **THEN** XP does not change

### Requirement: Zone enemy level
Until all 15 campaign Zones are cleared, the enemies of a campaign Zone SHALL roll their level around the fixed Zone level of the level table, whatever the player's level is. Once all 15 Zones are cleared, and after the finale, they SHALL roll it around the player's level at the start of the floor.

#### Scenario: First pass keeps the Zone level
- **WHEN** a level 9 character enters `corroded_noir` before all 15 Zones are cleared
- **THEN** its normal enemies are level 1 to 3 and its elites level 2 or 3

#### Scenario: Repeat runs follow the player
- **WHEN** a level 28 character enters `corroded_noir` after all 15 Zones are cleared
- **THEN** its normal enemies are level 26 to 29 and its elites level 29 or 30

### Requirement: Repeated floors
An enemy placed on a campaign floor SHALL pay XP at most once per run of its Zone, also when the floor is started again after a death, a return to the hub or a reload. A run SHALL end when the Zone's boss dies.

#### Scenario: Floor started again
- **WHEN** a character kills ten enemies on a campaign floor, returns to the hub, saves, reloads and kills the same ten enemies again
- **THEN** the second ten kills grant no XP, and the enemies not killed before still pay

#### Scenario: New run after the boss
- **WHEN** the Zone's boss has died and the Zone is started again
- **THEN** every enemy pays XP again
