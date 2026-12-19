# Proposal: Arc-Baton Weapon Family

## Problem
The game lacks the `baton` (**Arc-Baton**) weapon family across Tiers 1–6, including fast 3-hit combo cadences, Static Debt buildup and AoE electrical discharges, shock ailment synergy, Tier 4–6 unique variants, and arc-spark particle VFX.

## Proposal
1. **Deterministic Baton Simulation (`arc-baton-weapon`)**:
   - Add Tier 1–6 Arc-Baton definitions in `src/sim/items/weapons/baton.ts` with 3-hit combo timings, kinetic damage scaling, and Static Debt generation (4 per hit).
   - Implement Static Debt accumulation up to 100, triggering AoE shock discharge with a 1.3x shock ailment synergy multiplier.
   - Implement Tier 4–6 unique variants (`Conduit-Baton`, `Overdrive-Stave`, `Singularity-Rod`) with chain-lightning jumps.
2. **Rendering & VFX (`three/webgpu` + `three/tsl`)**:
   - Add baton mesh and TSL arc-spark particle emitter / electrical arc shader in `src/game/view/`.

## Out of Scope
- Multiplayer weapon synchronization (single-player sim only).
- Non-baton weapon families.

## Rules & Dependencies
- Follows all rules in [AGENTS.md](../../../AGENTS.md): fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only.
