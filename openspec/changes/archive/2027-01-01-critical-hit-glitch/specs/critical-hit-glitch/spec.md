# critical-hit-glitch Specification

## Purpose

Full-screen disturbances of the picture that tell the player they were hit hard, and by what.

## ADDED Requirements

### Requirement: Critical hit on the player
A hit on the player SHALL count as critical when it takes at least 18 % of maximum health at once, or takes health from above 25 % to below it. Ticks of ailments and hazards SHALL count only by the second rule. The rule SHALL NOT change damage, health, random numbers or replays.

#### Scenario: Heavy blow
- **WHEN** one hit takes 18 % of maximum health, and another takes 17 % and leaves the player above 25 %
- **THEN** only the first is critical

#### Scenario: Burning
- **WHEN** an ailment ticks for a whole minute without taking health below 25 %
- **THEN** no tick is critical

#### Scenario: Same fight
- **WHEN** a recorded fight is replayed with and without the disturbances
- **THEN** the state after the last step is identical

### Requirement: One disturbance for each damage kind
A critical hit SHALL start a disturbance of the whole picture. Each of `melee`, `shockwave`, `laser`, `projectile`, `explosion`, `hazard` and `ailment` SHALL have its own, between 0.5 and 1 second long. After it the picture SHALL be the same as without it. Its colours SHALL come from the palette of the Zone.

#### Scenario: Seven kinds
- **WHEN** a critical hit of each damage kind is drawn at the same moment of its course
- **THEN** seven clearly different pictures appear, each moving parts in all four quarters of the screen

#### Scenario: Length
- **WHEN** the length of each disturbance is read
- **THEN** it lies between 0.5 and 1 second, and one frame later the picture equals the undisturbed one

### Requirement: One sound for each disturbance
Each disturbance SHALL have its own sound, as long as the disturbance and layered over the normal sound of the hit. It SHALL start with the disturbance and as rarely. With Reduce flashing it SHALL be softer. If its recording is missing, the normal hit SHALL sound alone.

#### Scenario: Seven sounds
- **WHEN** a critical hit of each damage kind lands
- **THEN** seven different sounds play over the normal hit, each as long as its disturbance

#### Scenario: Sounds in a row
- **WHEN** critical hits arrive in every step for 6 seconds
- **THEN** at most 4 of these sounds start, and every hit keeps its normal sound

### Requirement: The fight stays readable
Only one disturbance SHALL run at a time, and a new one SHALL start at the earliest 1.5 seconds after the last start. The displacement SHALL be at most a quarter of its peak after 0.25 seconds. Text and numbers of the interface SHALL NOT be distorted.

#### Scenario: Hits in a row
- **WHEN** critical hits arrive in every step for 6 seconds
- **THEN** at most 4 disturbances start

#### Scenario: Warning during a disturbance
- **WHEN** an attack warning is on the floor 0.25 seconds after the start
- **THEN** its outline lies within a quarter of the peak displacement of its true place

### Requirement: Safe and optional
The disturbance SHALL NOT change the mean brightness of the picture by 10 % or more. With Reduce flashing or Reduced motion only a still torn rim SHALL appear. A setting SHALL offer full, half and off.

#### Scenario: No flash
- **WHEN** the mean brightness of the picture is measured through each disturbance
- **THEN** it never differs by 10 % of full brightness or more from the undisturbed picture

#### Scenario: Calm settings
- **WHEN** Reduce flashing is on and a critical hit lands
- **THEN** nothing in the picture moves and the rim is still

### Requirement: No cost at rest
While no disturbance runs, the picture chain SHALL have the same passes and texture reads as before. While one runs, it SHALL cost at most 0.5 ms on the `mid` tier of the real test machine.

#### Scenario: At rest
- **WHEN** the steps of the picture chain are compared at rest
- **THEN** no pass and no texture read has been added

### Requirement: Red of a hit stays at the rim
The red that answers a hit on the player, or the death of the player, SHALL be drawn only at the rim of the picture and in torn rows that reach in from its sides. It SHALL cover less than 20 % of the picture and leave the middle 56 % of its width unchanged. It SHALL start at most once in any second, stand still while it fades, and be gone within 0.6 seconds. With Reduce flashing it SHALL NOT appear.

#### Scenario: Heavy hit
- **WHEN** the player takes a heavy hit on a dark and on a white Zone
- **THEN** red covers less than 20 % of the picture and no pixel of the middle changes because of it

#### Scenario: Hits in every step
- **WHEN** the player is hit in every step for 10 seconds
- **THEN** no two starts of the red lie within one second
