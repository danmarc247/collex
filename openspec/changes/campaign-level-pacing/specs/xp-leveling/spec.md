## MODIFIED Requirements

### Requirement: Kill XP
Every enemy kill SHALL grant XP through the kill bookkeeping and through no other source in play. Outside campaign Zones the base XP SHALL be 18 plus 8 times the enemy's level, times 2.5 for an elite and times 8 for a boss. In a campaign Zone the base XP SHALL follow *Zone XP budget*. The level-difference factor (0.35 to 1.55) SHALL multiply the base XP. XP SHALL be kept with its fraction; displays SHALL round down.

#### Scenario: Stand-in at level 1
- **WHEN** a level 1 non-elite stand-in dies outside a campaign Zone at player level 1
- **THEN** the player gains 26 XP

#### Scenario: Elite and boss
- **WHEN** a level 3 elite enforcer dies, and the level 3 Understudy dies, outside a campaign Zone at player level 3
- **THEN** the gains are 105 XP (42 times 2.5) and 336 XP (42 times 8)

#### Scenario: Deeper enemies pay more
- **WHEN** non-elite enemies of levels 1, 8 and 14 die outside a campaign Zone, each at the same player level
- **THEN** the gains are 26, 82 and 130 XP

#### Scenario: Small shares add up
- **WHEN** 100 kills worth 0.15 XP each are granted
- **THEN** XP has risen by 15, not by 0

## ADDED Requirements

### Requirement: Zone XP budget
In a campaign Zone, kills SHALL share a fixed budget: 1.15 times the XP between the planned entry and exit level of the level table. Once all 15 Zones are cleared the budget SHALL be 11,860 for every Zone. Every floor of the Zone SHALL get an equal share.

#### Scenario: Zone 1 full clear
- **WHEN** a level 1 character with 0 XP kills every enemy of `corroded_noir` on all its floors
- **THEN** the character is level 3

#### Scenario: Campaign in order
- **WHEN** the 15 Zones are fully cleared once in table order in a headless run
- **THEN** the level after each Zone is within one of the planned exit level, and level 27 at the end

#### Scenario: Push to the cap
- **WHEN** a level 27 character fully clears Zones after all 15 are cleared
- **THEN** level 30 is reached during the fifth, sixth or seventh clear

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
