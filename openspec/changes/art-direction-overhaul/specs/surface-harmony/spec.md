## ADDED Requirements

### Requirement: Props belong to their Zone
Furniture, fixtures, rubble and landmarks SHALL take their surfaces from the material palette of the Zone they stand in. Warnings, hazards and loot keep their fixed colours.

#### Scenario: White Zones
- **WHEN** the props of white_void, schematic_vellum, frost_monolith and Outpost IV are read
- **THEN** no large surface is rust, brown or orange, and their mean brightness lies within the range of the Zone's palette

#### Scenario: Every Zone has a palette
- **WHEN** the tilesets are listed
- **THEN** each has one palette with base, second, metal, accent and light

### Requirement: Neon lights its surroundings
A neon fixture SHALL have a dark housing and SHALL colour the wall or floor next to it in its own hue. A Zone SHALL use at most two neon hues.

#### Scenario: Hues of a Zone
- **WHEN** the neon fixtures of a Zone are listed
- **THEN** they use at most two hues and both are in the Zone's palette

### Requirement: Signals stay on top
Attack warnings and loot colours SHALL stay the most saturated surfaces on screen in every Zone.

#### Scenario: Warning on a neon floor
- **WHEN** an attack warning lies in the light of a neon fixture
- **THEN** it keeps the contrast the readability tests ask for
