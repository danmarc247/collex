## ADDED Requirements

### Requirement: Idle packs wander
A sleeping enemy with `room_pack` roaming SHALL stroll and rest in turns around the place the level gave it, with random numbers from a stream of its own that derives from the level seed. The point it strolls to SHALL stay within 1.5 m of that place, on walkable ground, inside its room and at least 1.5 m from the edge of the room. A sleeping pack member within 11 m of the player SHALL brake within 60 steps and then stand still. Turrets and the guards of a point of interest SHALL NOT wander.

#### Scenario: Same seed, same way
- **WHEN** a floor runs 1200 steps twice from the same seed with the same input
- **THEN** every enemy stands at the same position in both runs, and a run from another wander seed gives other positions

#### Scenario: Other rolls stay
- **WHEN** a floor with sleeping packs has run 600 steps
- **THEN** the next numbers of the loot, combat and spawn streams are the same as without wandering

#### Scenario: Stays in its room
- **WHEN** sleeping packs of several floors wander for 1800 steps
- **THEN** every point stays within its limits and every enemy stands on walkable ground, at most 0.6 m over the edge of its room (the spacing of a pack alone pushes that far)

#### Scenario: Never wakes a pack
- **WHEN** the player stands still 9.2 m from a sleeping enemy with a clear view for 1800 steps
- **THEN** the pack still sleeps, and its members within 11 m no longer move after the first 60 steps

#### Scenario: Stops when it notices the player
- **WHEN** a wandering pack wakes
- **THEN** its enemies fight as before and no longer wander

#### Scenario: Step time
- **WHEN** 300 sleeping enemies wander
- **THEN** their wandering takes under 0.2 ms per simulation step at the median
