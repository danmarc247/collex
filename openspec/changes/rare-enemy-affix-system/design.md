# Design: Rare Enemy Affix System

## Scope & Architecture
- **Sim logic**: `src/sim/affixes/` implements pure deterministic affix rules, state modifiers, hazard pools, and Sutra rule overrides without referencing three or DOM.
- **Engine rendering**: `src/engine/affixes/` maps sim affix states to TSL glow materials, particle emitters, and visual tells.
- **Loot & Scaling**: Guaranteed drop rate multipliers and affix combination rules handled in `src/sim/loot.ts`.

## Skills & Rules
- Follows AGENTS.md rules: deterministic fixed-step simulation, TSL rendering, zero sim DOM/Three dependencies.
