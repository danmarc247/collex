# calmer-glow Specification

## Purpose

Keep dark silhouettes readable against bright floors while preserving the glow of lamps, signs and beams.

## Requirements

### Requirement: Floors do not glow
The glow of the post stack SHALL come from lamps, neon signs, screens and beams. A lit floor or fresh paint SHALL NOT lighten the dark things in front of it.

#### Scenario: Dark things on bright floors
- **WHEN** a thin dark line lies on a wide floor that is up to 2.4 times as bright as white
- **THEN** the line has a contrast of at least 6 to 1 against the floor

#### Scenario: Lamps
- **WHEN** a white, cyan or red lamp of brightness 8 stands in the dark
- **THEN** it has a visible halo, with a contrast of at least 1.5 to 1 for the white lamp and 1.2 to 1 for the coloured ones

#### Scenario: Signs and screens
- **WHEN** a neon sign or a screen of brightness 2 stands in front of a dark wall
- **THEN** it keeps its halo, with a contrast of at least 1.15 to 1, while an equally bright surface that does not shine by itself has none
