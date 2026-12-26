## MODIFIED Requirements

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
