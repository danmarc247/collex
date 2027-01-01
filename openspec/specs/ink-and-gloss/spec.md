# ink-and-gloss Specification

## Purpose

Combine ink outlines, hatch shading and moving highlights so machines and signs read clearly in each location.

## Requirements

### Requirement: Ink line and hatched shade
Figures, weapons and landmarks SHALL show a thin dark contour and hatching in their shade at normal game distance. The line SHALL not cover warnings, bars or loot. The body of a kind of figure stays one draw call; its line SHALL cost at most one more. On `mid` at least the 12 nearest enemies SHALL have the line; `low` and `minimal` MAY darken the edge of the surface instead.

#### Scenario: Line at game distance
- **WHEN** a figure stands on a floor of similar brightness
- **THEN** its outline is darker than both its body and the floor along at least two thirds of its length

#### Scenario: Calm while moving
- **WHEN** the camera moves at walking speed
- **THEN** hatched surfaces do not flicker more than plain ones

### Requirement: Polished machines
Machines SHALL have at least one polished surface that mirrors nearby light, next to matt ones. No machine SHALL be polished on more than half of its surface.

#### Scenario: Two finishes
- **WHEN** the machines and weapons are listed
- **THEN** each has a surface with roughness of at most 0.3 and one of at least 0.6

### Requirement: Abstract neon pictures
Screens, gates and landmark walls SHALL show a slow abstract picture with a motif of the Zone. Floors and plain walls SHALL not move.

#### Scenario: One motif per Zone
- **WHEN** the motif table is read
- **THEN** each Zone has one motif and at most two neon hues, both from its palette

#### Scenario: Still when asked
- **WHEN** reduced motion or reduced flashing is on
- **THEN** the pictures stand still
