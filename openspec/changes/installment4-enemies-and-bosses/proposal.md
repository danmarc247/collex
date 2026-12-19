# Proposal: Installment IV Enemies and Bosses

## Summary
Installment IV (`BLUEPRINT & BLEACHED SPACE`) introduces the core enemy roster of the Bleached Space zone (drafting drones, cryo-lock wardens, vellum phantoms, and monochrome auditors), rare affix packs for elite encounters, and the zone boss roster culminating in the Capstone Boss. All entities operate entirely within pure simulation rules (`src/sim`), maintaining full determinism.

## Scope
- **In Scope**:
  - Enemy roster specs and behaviors: drafting drones (ranged suppression), cryo-lock wardens (area denial/shields), vellum phantoms (stealth/ambush), monochrome auditors (drain/audit mechanics).
  - Rare affix packs (elite modifiers: refracted, volatile, reinforced, silencing).
  - Zone bosses and the Bleached Space Capstone Boss.
  - Simulation systems for enemy AI, affixes, boss phases, and deterministic hazard interactions.
- **Out of Scope**:
  - Asset asset sourcing or external models (reusing procedural or existing shapes as allowed by assets-sourcing).
  - Multiplayer synchronization features.

## Packages & Asset Sources
- No new external packages.
- All shapes and procedural assets adhere strictly to `assets-sourcing`.

## Rule Exceptions
- None.
