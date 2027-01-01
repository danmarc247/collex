# floor-paint-look Specification

## Purpose

Make paint readable on the floor at play distance and bound how much texture data changes during combat.

## Requirements

### Requirement: Sharp floor paint
The edge of floor paint SHALL go from bare floor to full pigment within 4 cm on High and Ultra and within 8 cm on Low and Mid, on every level size.

#### Scenario: Edge on the largest level
- **WHEN** one splash lies on the largest campaign floor
- **THEN** its edge is no wider than the limit of the quality level

### Requirement: Paint has body
Paint SHALL be thicker and darker at its rim than inside, SHALL let the floor show through where it is thin, and SHALL dry from wet to matt. Drying SHALL depend on simulation time only.

#### Scenario: Rim and middle
- **WHEN** a kill splash is drawn
- **THEN** its rim is darker than its middle and the joints of the floor show in its thin parts

#### Scenario: Drying
- **WHEN** the same splash is drawn when new and 20 seconds later
- **THEN** the later one is rougher and has the same outline

### Requirement: Bounded paint upload
A burst of 30 kills in one step SHALL not make any frame upload more than 4 MB of paint.

#### Scenario: Thirty kills
- **WHEN** 30 enemies die in one step on the largest floor
- **THEN** no frame uploads more than 4 MB for paint and all splashes are shown within 6 frames
