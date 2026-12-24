## MODIFIED Requirements

### Requirement: The finale is the final map of Sector 5
The game's finale SHALL take place only in the zone `wet_room_finale` (Condenser Plenum), the extra map after the three zones of Sector 5. No Sector 4 zone and no Debug preview SHALL lead to it or start chapter 16.

#### Scenario: No finale elsewhere
- **WHEN** all these conditions hold and the player takes the exit of a Debug preview floor or clears the last zone of Sector 4
- **THEN** the zone `wet_room_finale` does not load and chapter 16 does not start
