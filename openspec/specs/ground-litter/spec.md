# ground-litter Specification

## Purpose

Scatter small debris that belongs to the location and stays visually distinct from loot.

## Requirements

### Requirement: Small parts on the floor
Every Zone SHALL show small loose parts of its own kind on the floor, more along walls and in corners than in open space. The same seed SHALL give the same parts.

#### Scenario: Every Zone has its own litter
- **WHEN** the litter table is read
- **THEN** each of the 16 Zones has two to four kinds of parts, and no two Zones of a Sector have the same set

#### Scenario: Corners collect more
- **WHEN** a level is built
- **THEN** the parts per square metre within 1.5 m of a wall are at least twice those in open floor

#### Scenario: Same level, same litter
- **WHEN** a level is built twice from one seed
- **THEN** the parts lie in the same places, and the simulation snapshot is the same with and without them

### Requirement: Litter is never mistaken for loot
Litter SHALL stay flat, matt and clear of anything the player can use or must avoid.

#### Scenario: Clear of things that matter
- **WHEN** the litter of a level is placed
- **THEN** no part lies within 0.9 m of a gate, station, hazard or dropped item's reserved place, and none is higher than 12 cm

#### Scenario: Cost
- **WHEN** a Zone is drawn on mid quality
- **THEN** its litter adds at most four draw calls and 40,000 triangles, and the lowest quality draws none
