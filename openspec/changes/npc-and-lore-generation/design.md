# Design: NPC and Lore Generation

## Architecture
The procedural generation of lore and NPCs is purely deterministic, living entirely within `src/sim/` to adhere to simulation constraints (no `three`, no DOM, zero `Math.random()`, fully seeded via `pure-rand`).

### 1. Tracery Lore Adapter (`src/sim/lore/traceryLore.ts`)
- Implements a lightweight, deterministic Tracery-style grammar evaluator driven by a `pure-rand` random number generator instance.
- Rules and expansions define hard sci-fi terminology (orbital mechanics, structural fatigue, plasma thermodynamics, vacuum seals, pressurized bulkheads) while strictly forbidding soft sci-fi or film-set tropes (no magic, no fantasy elements, no cinematic jargon).
- Generates station logs, maintenance reports, and archival snippets deterministically from a given seed and record ID.

### 2. Hub NPCs & Field Encounters (`src/sim/npc/hubNpcs.ts`, `src/sim/npc/fieldEncounters.ts`)
- Generates procedural NPC callsigns (e.g., callsign alphanumeric identifiers, functional division tags like `MAINT-04` or `NAV-EX-9`) and personality/operational status traits.
- Generates ambient barks and dialogue snippets appropriate for Hub I (`corroded_noir` tone: weary, pragmatic, industrial survival in a decaying orbital habitat).
- Field encounters generate localized telemetry signatures, automated distress beacons, or drifting derelict logs following the same deterministic rules.

## Verification Plan
- Unit tests verifying 100% determinism: identical seed produces identical lore text, NPC callsigns, and barks across runs.
- Verification that no `Math.random()`, `Date.now()`, `three`, or DOM references exist in `src/sim/`.
- Integration into OpenSpec trace tests.
