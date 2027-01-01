# monolith-scale Specification

## Purpose

Use towers and light bars to give each map a sense of scale and show the route forward.

## Requirements

### Requirement: Towers around the ground
Every Zone SHALL show tall structures outside its walls that fade into the haze and the black of that Zone. They MUST NOT stand between the play camera and the player, show through the floor or change the simulation.

#### Scenario: A Zone has its towers
- **WHEN** a Zone is built on picture level `mid`
- **THEN** its towers stand outside the walkable ground, use one draw call and at most 25,000 triangles

#### Scenario: The player is never covered by a tower
- **WHEN** the player stands on any walkable field of a Zone
- **THEN** no tower crosses the line between the play camera and the player

### Requirement: Bars of light lead the way
Light bars SHALL stand in pairs at equal distances and use the signal colour of their Zone. They MUST stand still when flashing is reduced.

#### Scenario: Bars keep to the palette
- **WHEN** the bars of every Zone are read
- **THEN** each colour is one of the light or accent colours of that Zone

#### Scenario: Wet ground repeats the bars
- **WHEN** a bar stands beside wet ground
- **THEN** the ground shows its light without an additional light source or pass
