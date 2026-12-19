# Proposal: Installment II: Foundry & Ferrofluid - Enemies & Bosses

## Summary
Introduce the complete Installment II enemy roster (`FOUNDRY & FERROFLUID`), including foundry smelters, ferrofluid hounds, sodium-arc drones, slag brutes, rare affix packs, and the 3 zone bosses + Foundry Capstone Boss with multi-phase choreography and Tier 3–4 drops.

## Scope & Out of Scope
- **In Scope**:
  - Full enemy AI and combat stats for foundry smelters, ferrofluid hounds, sodium-arc drones, and slag brutes in `src/sim`.
  - Rare affix packs (volatile, vampiric, shielded, phased).
  - 3 zone mini-bosses + Foundry Capstone Boss with multi-phase choreography and deterministic fixed-step state machines.
  - Tier 3–4 drop tables and loot scaling.
  - OpenSpec delta specs (`specs/enemies/spec.md`, `specs/bosses/spec.md`, `specs/affixes/spec.md`) and validation.
- **Out of Scope**:
  - Installment III or IV content.
  - Multiplayer synchronization code (single-player deterministic sim only).

## Dependencies & Packages
- No new packages required (`koota`, `zod`, `pure-rand` already installed).
