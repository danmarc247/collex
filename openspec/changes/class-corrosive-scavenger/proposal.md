# Proposal: Corrosive Scavenger Rig Specialization (Class 4)

## Problem

Unit K-04 lacks a dedicated **Corrosive Scavenger** rig specialization (`Class 4`) in `src/sim/` and `src/game/`. There is currently no chemical/poison ailment cloud deployment mechanics, no paint-splatter movement speed scaling & floor hazard immunity synergy, and no specialized stimpack potency or scrip/salvage bonus passive skill tree.

## Proposal

1. **Class 4 Rig Specialization & Passive Tree (`corrosive-scavenger`)**:
   - Add Corrosive Scavenger class archetype defining chemical/poison mastery, hazard immunity over painted tiles, and salvage/scrip yield bonuses.
   - Implement chemical/poison cloud generation (`src/sim/systems/clouds.ts`) applying continuous toxic buildup and dot to enemies/player in the zone.
   - Implement paint-splatter movement speed multiplier (`+25%` over player or floor paint) and full immunity to environmental acid/hazard hazards.
   - Implement stimpack potency modifier (`+50%` healing efficiency and instant cleanse of chemical status) and scavenger salvage/scrip yield multipliers (`+35%` currency drop and rare scrap collection).

2. **Simulation & View Integration**:
   - Expose class stats and active cloud state in `snapshot()` and HUD store.
   - Render green-acid chemical particle clouds and viscous splatter effects via WebGPU/TSL and WebGL 2 fallback (`?forceWebGL=1`).

## Out of Scope

- Multiplayer netcode synchronizing custom client-side particles.
- Third-party packages or non-AGPL assets.

## Rules & Dependencies

- Follows [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses only `three/webgpu` and `three/tsl`; boots on `?forceWebGL=1`.
