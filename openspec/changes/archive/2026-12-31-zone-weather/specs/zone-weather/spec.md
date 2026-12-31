# zone-weather Specification

## Purpose

What is in the air of each Zone: rain, steam, sparks, short circuits or nothing. Cosmetic only.

## ADDED Requirements

### Requirement: Own air for each Zone
Each Zone and outpost SHALL have exactly one entry in one table: rain, steam, sparks, short circuits or still air. Rain and its rings SHALL be drawn only where the entry is rain. The white Zones and their outpost SHALL have still air, apart from the cold steam of `frost_monolith`. The effects SHALL NOT change the simulation.

#### Scenario: Each Zone has its own air
- **WHEN** the table is read
- **THEN** every Zone and outpost has one entry, and `white_void`, `schematic_vellum` and `hub_bleach` are still

#### Scenario: Rain only where it belongs
- **WHEN** the air of each Zone is built on the high tier
- **THEN** it has rain with rings, or its alternative, never both, and the minimal tier has none of the electrical effects

### Requirement: Small, calm faults
Sparks and short circuits SHALL appear at broken pipes along the walls, in the lamp hue of the Zone palette, with one draw call per Zone and no light source. In the whole Zone at most two discharges SHALL begin in any one second. Reduced motion and *Reduce flashing* SHALL hide both.

#### Scenario: Discharges never flicker
- **WHEN** one minute is followed in a Zone with 1, 6 or 14 broken places
- **THEN** at most two discharges begin in any second, and only one place discharges at a time

#### Scenario: Faults hidden when flashing is reduced
- **WHEN** sparks and short circuits are drawn with *Reduce flashing* on
- **THEN** the picture stays black, and with it off both can be seen

### Requirement: Sound of the air
Rain layers SHALL have gain 0 in every place whose air is not rain. Steam, sparks and short circuits SHALL each have one quiet layer that sounds only in Zones with that air.

#### Scenario: The ear agrees with the eye
- **WHEN** the mix of each Zone is computed
- **THEN** rain is heard exactly where the table says rain, and each other layer exactly where its own air is
