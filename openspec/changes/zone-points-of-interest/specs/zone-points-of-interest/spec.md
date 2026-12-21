## ADDED Requirements

### Requirement: Placement
Each campaign floor from Zone 2 of Sector I on SHALL hold one or two points of interest in rooms that are not on the shortest path from entrance to exit, at most 25 m of walking away from it. They SHALL be placed deterministically per seed and SHALL never block the way.

#### Scenario: Off the path
- **WHEN** floors are generated on 100 seeds
- **THEN** each holds 1 or 2 points, none on the shortest path and none more than 25 m away from it

#### Scenario: Optional
- **WHEN** a floor is finished without touching its points of interest
- **THEN** the exit opens as usual

### Requirement: Locked store
A locked store SHALL open when its marked guard group is dead, and SHALL then drop two items of the Zone's level and one stim. It SHALL open once per floor visit.

#### Scenario: Guards dead
- **WHEN** the last guard dies
- **THEN** the store opens and drops two items and one stim

### Requirement: Power relay
A power relay SHALL grant one shown bonus for 1,800 steps when used: 25 % move speed, 25 % damage or full energy regeneration. The kind SHALL be readable before use, and the HUD SHALL show the time left.

#### Scenario: Use a relay
- **WHEN** the player uses a damage relay
- **THEN** damage is 25 % higher for 1,800 steps and the HUD counts down

### Requirement: Rigged offer
A rigged offer SHALL show one item in full and the ambush it triggers. Taking it SHALL raise Friction by 10 and wake one elite pack within 12 m. Leaving it SHALL have no effect.

#### Scenario: Take it
- **WHEN** the player takes the item
- **THEN** it is in the bag, Friction has risen by 10 and an elite pack is awake

#### Scenario: Leave it
- **WHEN** the player walks away
- **THEN** nothing wakes and Friction is unchanged

### Requirement: Discovery
A point of interest SHALL appear on the minimap when it is within 20 m or in view, and SHALL be greyed out after use.

#### Scenario: Walk past
- **WHEN** the player passes at 15 m
- **THEN** the marker appears and stays
