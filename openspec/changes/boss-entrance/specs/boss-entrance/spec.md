# boss-entrance Specification

## Purpose

Reaching a boss is an event: the game stops for a moment and shows who is there.

## ADDED Requirements

### Requirement: Every boss gets an entrance
When the player first reaches an awake boss in a Zone visit, the game SHALL halt, hide the interface, move the camera to the boss, let it pose with its own sound, show its name large, move back and resume. The whole course SHALL last between 3 and 5 seconds and SHALL play once per boss and visit.

#### Scenario: First sight
- **WHEN** the player comes within sight of an awake boss for the first time in this visit
- **THEN** halt, zoom, name, sound and return follow in this order, and it does not play again when the player leaves and comes back

#### Scenario: All bosses
- **WHEN** the list of bosses is compared with the entrances
- **THEN** each boss has a name, a pose and a sound that no other boss uses

### Requirement: The fight does not change
No simulation step SHALL run during the entrance. Health, positions, timers and the result of a replay SHALL be the same with and without it.

#### Scenario: Attack in the air
- **WHEN** an attack is flying towards the player as the entrance starts
- **THEN** it stands still and continues from the same place afterwards

#### Scenario: Same run
- **WHEN** the same inputs are played with and without entrances
- **THEN** both runs end in the same state

### Requirement: Skippable and safe
From 0.4 seconds after the start, an attack, move, dodge or confirm input SHALL end the entrance within 0.3 seconds on keyboard, mouse and gamepad. That input SHALL do nothing else. With Reduced motion the camera SHALL cut instead of moving. Nothing SHALL flash.

#### Scenario: Skip
- **WHEN** the player presses attack one second after the start
- **THEN** play resumes within 0.3 seconds and no attack has been made

#### Scenario: Reduced motion
- **WHEN** Reduced motion is on
- **THEN** the camera shows the boss without a move, and name and sound stay

### Requirement: The boss is in full view
During the pose the boss SHALL fill between 45 % and 85 % of the picture height, no wall SHALL hide it and the name SHALL NOT cover its head.

#### Scenario: Behind a wall
- **WHEN** a wall stands between the usual close view and the boss
- **THEN** another direction is taken and the boss is visible

### Requirement: No stutter
No frame during the entrance SHALL take longer than 33 ms on the `mid` tier of the real test machine.

#### Scenario: First boss of a session
- **WHEN** the first entrance after loading plays
- **THEN** no frame is longer than 33 ms
