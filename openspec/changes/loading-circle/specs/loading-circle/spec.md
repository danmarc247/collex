# loading-circle Specification

## ADDED Requirements

### Requirement: One circle for every wait
The screen before the title and the screen between two places SHALL show the same loading circle: a ring that fills with the progress, the number in its middle, and inside it the orbital glitch variants, one after the other, each for about 1.2 seconds. Neighbouring glitches SHALL differ.

#### Scenario: Glitches take turns
- **WHEN** the circle is shown for longer than one glitch
- **THEN** another variant takes over, never the same one twice in a row

#### Scenario: Calm circle
- **WHEN** *Reduce flashing* is on
- **THEN** the ring, the number and the turning lines are drawn, and nothing is torn or flickers

### Requirement: The circle never stands still
The circle SHALL be drawn outside the page's own thread where the browser allows it, so that it moves on while the page builds and compiles.

#### Scenario: The page stands still
- **WHEN** the page is blocked for more than a second
- **THEN** the number runs on in that time

### Requirement: Honest, even progress
The number SHALL follow the steps of the work, each with the share of time it took at the last load on the device. It SHALL never go back, never leap, and never pass the end of a step that is not done. Downloads SHALL be counted.

#### Scenario: No jumps
- **WHEN** the steps take a quarter of, exactly, or three times their usual time
- **THEN** the number passes every tenth between 10 and 100 and moves less than 3 per frame

#### Scenario: Work takes longer
- **WHEN** a step takes far longer than usual
- **THEN** the number keeps moving more and more slowly and does not reach the next step

### Requirement: The circle opens onto the place
At 100 the circle SHALL open from its middle until it has left the picture, and the camera SHALL begin its turn at that moment. With reduced motion the screen SHALL be taken away at once.

#### Scenario: Arrival
- **WHEN** a place is ready
- **THEN** the number reaches 100, the circle opens, and the place is seen through it while the camera turns in
