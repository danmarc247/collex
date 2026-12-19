# Proposal: Installment III Hub and Gallery Zones

## Problem
Collex currently lacks Installment III (`GALLERY & OPTIC`): Outpost Hub `hub_gallery` and its three distinct zones (`bloom_gallery`, `triptych_monolith`, `polarized_prism`), along with specialized regional mechanics such as real-time mirror-floor roughness/rough reflections, prism laser beam raycast hazards, triptych light wall state switches, landmark geometry, and calibrated difficulty pacing.

## Proposal
1. **Outpost Hub (`hub_gallery`)**:
   - Add safe outpost hub `hub_gallery` with re-arming terminals, lore terminals, and portal bridges to the gallery sectors.
2. **Gallery & Optic Zones (`bloom_gallery`, `triptych_monolith`, `polarized_prism`)**:
   - Implement `bloom_gallery` with flora-optic refractive structures and bio-luminescent canopy arches.
   - Implement `triptych_monolith` featuring massive alignment monoliths and synchronized light-wall gates.
   - Implement `polarized_prism` featuring rotating crystal prisms, laser emitter hazards, and mirror-floor reflective physics (`roughness: 0.05`, `metalness: 0.95`).
3. **Optic Pacing & Hazards**:
   - Calibrate encounter pacing, enemy spawn directors, optic laser refraction damage, and deterministic spawn seeds across Installment III.

## Out of Scope
- Multiplayer synchronization of laser mirrors (single-player offline/browser focus per `GAME.md`).
- Third-party packages or non-standard asset loaders.

## Rules & Dependencies
- Follows all rules in [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses only `three/webgpu` and `three/tsl`; boots on `?forceWebGL=1`.
