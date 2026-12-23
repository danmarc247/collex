## MODIFIED Requirements
### Requirement: Kill XP
Every enemy kill SHALL grant XP through the kill bookkeeping and through no other source in play. Outside campaign Zones the base XP SHALL be 18 plus 8 times the enemy's level, times 2.5 for an elite and times 8 for a boss. In a campaign Zone the base XP SHALL follow *Zone XP budget*. The level-difference factor (0.35 to 1.55) SHALL multiply the base XP, and for enemies 3 or more levels above the character the share of `level-gap`, *Less XP far above the character*, SHALL multiply it as well. XP SHALL be kept with its fraction; displays SHALL round down.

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
