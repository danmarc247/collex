# pole-cannon-ring Specification

## Purpose

Show the player how far the full-circle third hit of the pole-cannon reaches, with a floor ring of its own.

## Requirements

### Requirement: Ring of the full-circle hit
The full-circle third hit of the pole-cannon SHALL draw one floor ring that ends at the reach of the hit. Other swings SHALL draw none. With reduced motion the ring SHALL appear at its full size and fade.

#### Scenario: Third hit draws the ring
- **WHEN** the pole-cannon makes a full-circle hit
- **THEN** a ring at the reach of the hit changes the picture on WebGL 2, and a half-circle swing draws none

#### Scenario: Reduced motion
- **WHEN** reduced motion is on
- **THEN** the ring has its full size from its first frame
