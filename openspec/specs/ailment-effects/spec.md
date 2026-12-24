# ailment-effects Specification

## Purpose

What burning, poison, shock and the other ailments do to enemies and how they show on their bodies.

## Requirements

### Requirement: Typed ailment and combo events
The simulation SHALL report ailments on enemies, combos and slag clouds as members of the shared event list,
without a type cast.

#### Scenario: A combo in the event list
- **WHEN** burn is applied to an enemy with active poison
- **THEN** the events of the step hold `slagCloudSpawn` and `ailmentCombo`, and both narrow by their `type`

### Requirement: One effect and one sound per combo
Each of the five combos SHALL show one short effect at its place, with a ring that ends at the radius of its
damage, and SHALL play one short sound of its own. When many combos happen together, particles SHALL be
limited. With reduced motion the ring SHALL keep its size and only fade.

#### Scenario: Each combo has its own effect
- **WHEN** each of the five combos happens
- **THEN** each draws its own ring with the radius of its damage

#### Scenario: Many combos at once
- **WHEN** 12 combos happen in one step
- **THEN** 12 rings are drawn and only 3 combos throw particles

#### Scenario: Each combo has its own sound
- **WHEN** the sounds of the five combos are looked up
- **THEN** each has a sound of its own that lasts less than 1 s

### Requirement: Floor mark of the slag cloud
A slag cloud SHALL be marked on the floor for as long as it exists. The rim SHALL lie at its true radius and
the filling SHALL shrink with its remaining time. It SHALL NOT use the hazard stripes of enemy attacks.

#### Scenario: Radius and lifetime
- **WHEN** a slag cloud with 180 steps is halfway through
- **THEN** its mark has a radius of 3.5 m and half its filling, and it is gone once the cloud is gone

### Requirement: Ailments on the bodies of enemies
An enemy with active burn, shock, poison or cold SHALL carry a tint and a pattern for each of them, whatever
its body is: chassis, named enemy, drone or boss. Each pattern SHALL have a shape of its own, so that colour
is not the only sign. No pattern SHALL blink. With reduced motion or reduced flashing the patterns SHALL
stand still. It SHALL add no draw call.

#### Scenario: Four ailments look different
- **WHEN** a figure is drawn without an ailment and with each of the four
- **THEN** each picture differs from the clean figure and from the others, also in shades of grey

#### Scenario: Draw calls in a crowd
- **WHEN** a crowd is drawn clean and then with ailments on every enemy
- **THEN** the number of draw calls is the same

#### Scenario: Still patterns
- **WHEN** reduced motion or reduced flashing is on
- **THEN** a figure with ailments looks the same at two different times

### Requirement: Ailment callouts
When burn, shock or poison becomes active on an enemy, a short BURN, SHOCK or POISON text SHALL appear above
it. One enemy SHALL get at most one in 3 s, and at most 3 SHALL show at once. An ailment that a combo used up
at once SHALL get none. The setting for combat text SHALL switch them off.

#### Scenario: Area attack on a crowd
- **WHEN** 20 enemies start to burn in the same step
- **THEN** one callout appears at once and never more than 3 show together

#### Scenario: Ailment used up by a combo
- **WHEN** shock sets off an Overload on a burning enemy
- **THEN** no SHOCK callout appears

### Requirement: The effects run on WebGL 2
All of these effects SHALL be drawn on the WebGL 2 path without shader errors.

#### Scenario: Effects on WebGL 2
- **WHEN** ailments, all combos and a slag cloud are drawn in a real level on WebGL 2
- **THEN** no shader error is reported and the slag mark and the bodies change the picture
