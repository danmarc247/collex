# npc-and-lore-generation Specification

## Purpose

Names and lines of generated characters, the same for the same seed.

## Requirements

### Requirement: Deterministic Tracery Lore Generation
The simulation SHALL provide a deterministic Tracery grammar adapter (`src/sim/lore/traceryLore.ts`) that generates lore snippets, maintenance logs, and archival entries using `pure-rand` seeding.

#### Scenario: Generating lore text deterministically
- **Given** a simulation PRNG seeded with value `12345`
- **When** the tracery lore adapter generates a station log
- **Then** the resulting text matches the expected deterministic string exactly.

### Requirement: Hub I NPC Generation
The simulation SHALL generate procedural NPC callsigns, division tags, and ambient barks (`src/sim/npc/hubNpcs.ts`) reflecting a `corroded_noir` tone for Hub I.

#### Scenario: Generating NPC callsigns and barks
- **Given** a simulation PRNG seeded with value `67890`
- **When** Hub I NPC generator builds a callsign and ambient bark
- **Then** the generated callsign and bark match the deterministic output for that seed without using `Math.random()`.

### Requirement: Nearby operator idle lines
An Outpost-04 operator SHALL display its generated idle line on its nameplate during an active bark within the notice radius. It SHALL hide the line during conversations and in purely functional mode.

#### Scenario: Operator speaks nearby
- **WHEN** an operator has an active bark within 4.5 meters
- **THEN** the operator nameplate includes its seeded text until the bark expires or the player moves away
