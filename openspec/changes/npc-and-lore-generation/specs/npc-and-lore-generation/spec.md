# Spec Delta: NPC and Lore Generation

## ADDED Requirements

### Requirement: Deterministic Tracery Lore Generation
The simulation shall provide a deterministic Tracery grammar adapter (`src/sim/lore/traceryLore.ts`) that generates lore snippets, maintenance logs, and archival entries using `pure-rand` seeding.

#### Scenario: Generating lore text deterministically
- **Given** a simulation PRNG seeded with value `12345`
- **When** the tracery lore adapter generates a station log
- **Then** the resulting text matches the expected deterministic string exactly.

### Requirement: Hub I and Field NPC Generation
The simulation shall generate procedural NPC callsigns, division tags, and ambient barks (`src/sim/npc/hubNpcs.ts`, `src/sim/npc/fieldEncounters.ts`) reflecting a `corroded_noir` tone for Hub I.

#### Scenario: Generating NPC callsigns and barks
- **Given** a simulation PRNG seeded with value `67890`
- **When** Hub I NPC generator builds a callsign and ambient bark
- **Then** the generated callsign and bark match the deterministic output for that seed without using `Math.random()`.
