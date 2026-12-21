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
In a campaign Zone the base XP of a kill SHALL be the Zone budget times the enemy's rank weight (normal 1, elite 2.5, boss 8), divided by the summed weights of all enemies placed on all floors of the Zone, its boss included. The budget SHALL be the XP between the planned entry and exit level of the level table. Once all 15 Zones are cleared it SHALL be 11,860 for every Zone. Enemies summoned during a fight SHALL grant no XP.

#### Scenario: Zone 1 full clear
- **WHEN** a level 1 character with 0 XP kills every enemy of `corroded_noir` on all 3 floors
- **THEN** the character is level 3, plus or minus one level

#### Scenario: Campaign in order
- **WHEN** the 15 Zones are fully cleared once in table order in a headless run
- **THEN** the level after each Zone is within one of the planned exit level and at most 28 at the end

#### Scenario: Push to the cap
- **WHEN** a level 27 character fully clears Zones after all 15 are cleared
- **THEN** level 30 is reached during the fifth, sixth or seventh clear

#### Scenario: Summons pay nothing
- **WHEN** a boss summons a helper in a campaign Zone and the helper dies
- **THEN** XP does not change
