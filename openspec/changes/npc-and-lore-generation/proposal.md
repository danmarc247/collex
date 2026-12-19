# Proposal: NPC and Lore Generation

## What & Why
To deliver rich, atmospheric world-building and immersive interactions in the game without breaking deterministic simulation or hard sci-fi constraints, we need a robust, deterministic procedural generation system for lore and NPCs. 

Specifically, this change introduces:
1. A deterministic `tracery-grammar` lore adapter (`src/sim/lore/traceryLore.ts`) for procedural generation of station log entries, archival records, and ambient lore.
2. Hub I / `corroded_noir` NPC callsign and ambient bark generation (`src/sim/npc/hubNpcs.ts`, `src/sim/npc/fieldEncounters.ts`).
3. Strict adherence to 100% pure deterministic `src/sim/` architecture (seeded via `pure-rand`, zero `Math.random()`, zero `three`/DOM) and 100% pure hard sci-fi (zero film-set terms).

## Capabilities
- Deterministic lore text generation using a Tracery grammar adapter seeded by the simulation PRNG.
- Procedural NPC callsign, faction tag, and ambient bark generation for Hub I and field encounters.

## Impact & Affected Areas
- `src/sim/lore/traceryLore.ts` (New)
- `src/sim/npc/hubNpcs.ts` (New)
- `src/sim/npc/fieldEncounters.ts` (New)
- Simulation test suite (`tests/`)
