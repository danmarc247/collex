# boss-motion-and-edge-light Specification

## Purpose

Show boss attacks, hits, phase changes and defeats through animation and lighting while keeping the visible body aligned with combat and HUD indicators.

## Requirements

### Requirement: Bosses move with their own clips
A boss SHALL stand, walk, attack, recoil and fall with the clips of its own model. The clip SHALL follow the state of the simulation and SHALL NOT change it.

#### Scenario: Steps match the ground
- **WHEN** a boss walks
- **THEN** one double step of its walk covers the distance the boss moves in that time

#### Scenario: The blow lands with the hit
- **WHEN** a boss warns of an attack of any length and then strikes
- **THEN** its arm is fully raised when the warning ends, and the blow follows within 7 steps

#### Scenario: Attacks of its Sector
- **WHEN** a boss warns of an attack of its Sector and the attack then hits
- **THEN** it raises its arm with the warning, strikes with the hit and returns to rest

#### Scenario: Phase change
- **WHEN** a boss changes its phase
- **THEN** it is thrown back and stands upright again when its protection ends

#### Scenario: Frozen boss
- **WHEN** a boss is frozen
- **THEN** it holds its pose

#### Scenario: Death
- **WHEN** a boss dies
- **THEN** it kneels, falls and stays down, and is not squashed

### Requirement: Bosses stand out from dark walls
Every boss SHALL carry a light along its outline that is visible without any lamp. It SHALL be weaker for the boss of the white floors of Sector IV. It SHALL NOT add a draw call.

#### Scenario: Outline in the dark
- **WHEN** a boss is drawn in front of a black wall without any lamp
- **THEN** its outline is visible

#### Scenario: Body in weak light
- **WHEN** a boss of a dark zone stands in weak light
- **THEN** its body is clearly brighter than black, while the boss of Sector IV stays dark

### Requirement: Signs on a boss fit its drawn size
The health bar and the immunity cage of a boss SHALL fit the size in which it is drawn, for the boss of a Zone and for the larger boss of a floor. A hit SHALL show on the boss itself, at most three times a second, and weaker with reduced flashing.

#### Scenario: Hits
- **WHEN** a boss is hit ten times a second
- **THEN** it lights up at most three times a second, and less brightly with reduced flashing

#### Scenario: Bar over the head
- **WHEN** a boss is drawn at normal size or as an elite
- **THEN** its health bar hangs 0.15 to 0.6 m over its head

#### Scenario: Immunity cage
- **WHEN** a boss cannot be hurt during a phase change
- **THEN** a wire cage encloses its whole figure and the boss stays visible in it

### Requirement: Size of bosses
The boss of a Zone SHALL NOT be drawn smaller than the guard of a floor of the same Sector. The drawn width of a boss SHALL stay within 0.4 m of the area in which it takes hits.

#### Scenario: Zone boss and guard
- **WHEN** the boss of a Zone and the guard of a floor are drawn
- **THEN** the boss of the Zone is at least as large as the guard

#### Scenario: Width and hit area
- **WHEN** a boss is drawn at rest
- **THEN** half its width differs from the radius of its hit area by less than 0.4 m
