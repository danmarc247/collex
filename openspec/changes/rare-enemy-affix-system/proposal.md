# Proposal: Rare Enemy Affix System

Introduce 12 modular rare/elite enemy affixes (`Thermal Slag`, `Arc-Charged`, `Corrosive Leak`, `Cryo-Plated`, `Armored Carapace`, `Pack Commander`, `Phase Blink`, `Static Nova`, `Leech Siphon`, `Volatile Core`, `Optic Jammer`, `Vanguard Shield`) with distinct visual tells, Sutra rule overrides, and guaranteed loot multipliers.

## Scope
- Define affix traits, simulation behaviors, and Sutra rule overrides under `src/sim/affixes/`.
- Provide visual tells (TSL glow/particles) under `src/engine/`.
- Guaranteed loot multiplier logic for rare/elite kills.
- Out of scope: Multiplayer sync, procedural dungeon generators.

## Packages & Asset Sources
- No new external packages. Assets use existing engine primitives and TSL materials.
