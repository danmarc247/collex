# Proposal: Installment III Enemies and Bosses (Gallery & Optic)

## Intent
Introduce the complete enemy roster and zone/capstone bosses for Installment III (`GALLERY & OPTIC`), featuring refractive sentinels, prism casters, optic stalkers, monolith wardens, rare affix packs, and complex multi-phase beam-split telegraph boss encounters.

## Scope
- Enemy roster definitions, AI behaviors, and deterministic simulation components under `src/sim`.
- Rare affix modifier packs for elite and boss variants.
- Gallery & Optic zone bosses and the Capstone Boss with beam-split telegraph mechanics.
- OpenSpec specs, proposal, design, tasks, and verification traceability.

## Out of Scope
- Multiplayer networking synchronization or server authoritative enemy logic (single-player focused).
- Audio asset recording or rendering pipeline rewriting beyond existing Three.js/TSL materials.
- Subsequent installment zones (Installment IV+).

## Packages & Asset Sources
- No new external packages required; uses existing ECS (`koota`), math utilities, and Three.js/TSL rendering modules.
- Assets sourced in accordance with `assets-sourcing` skill and documented in `assets-src/SOURCES.md`.
