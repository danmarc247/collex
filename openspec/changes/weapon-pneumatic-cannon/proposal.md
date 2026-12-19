# Proposal: Pneumatic Cannon Weapon Family (Tiers 1–6)

## Problem
The game lacks a dedicated heavy spread shotgun family (`pneumatic-cannon`) across Tiers 1–6 in `src/sim/items/` and `src/game/view/`. Currently, ranged weapons consist mostly of single-projectile rifles and energy arms, missing close-range multi-pellet ballistic spread, independent per-pellet crit rolls, stagger/knockback scaling with distance, incendiary/corrosive slug element swapping, and muzzle-blast particle/light feedback.

## Proposal
1. **Pneumatic Cannon Simulation (`pneumatic-cannon` spec)**:
   - Add Tier 1–6 pneumatic cannon weapon bases and affixes in `src/sim/items/` firing 8 to 14 discrete pellets per shot with fixed spread cones.
   - Implement per-pellet independent crit and damage falloff calculations in `src/sim/systems/combat.ts`.
   - Implement close-range stagger and knockback force scaling inverse-square to distance.
   - Support slug variants (`standard`, `incendiary`, `corrosive`) applying thermal/chemical ailment buildup on hit.
2. **View & FX Integration (`pneumatic-cannon-view`)**:
   - Add pneumatic cannon 3D model rigs and muzzle-blast flash / particle burst FX in `src/game/view/fx/` and `src/game/view/actors/`.
   - Ensure WebGPU + `?forceWebGL=1` compatibility.

## Out of Scope
- Energy shotguns or plasma scatter guns (future weapon family).
- New external asset downloads (reuses procedural muzzle FX and existing mesh primitives per `assets-sourcing`).

## Rules & Dependencies
- Follows all rules in [AGENTS.md](../../../AGENTS.md): `src/sim` has no `three`/DOM imports, fixed-step deterministic simulation, WebGPU + WebGL 2 parity.
