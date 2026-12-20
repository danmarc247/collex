# Proposal: Multi-Floor Sector Zone Descent & No-Backtracking Architecture

## Goal
Implement a multi-floor Sector Zone descent system that replaces single small procedural maps with 3 to 5 sequential sub-levels (floors/decks) sharing a regional tileset. Enforce a strict one-way forward descent with permanent floor sealing behind Unit K-04, escalating floor pacing, final floor boss summoning, orbital glitch transitions, and dedicated HUD integration.

## Scope
- **In Scope:**
  - Sequential floor structure (`3` to `5` floors per Sector Zone).
  - One-Way Forward Descent Gate (`remainingHostiles === 0` opens gate to floor `k+1`; cleared floors permanently sealed behind K-04).
  - Escalating floor pacing (deterministic scaling of pack density, elite/hazard presence, and loot drop quality from zone seed + floor index while preserving safety buffers and scout caps).
  - Final floor boss summoning (120-step Local Sector Boss Telegraph on final floor `N`, unlocking Sector Extraction Gate and marking zone cleared).
  - Orbital transition (`orbitalGlitchVariants` and `vfxRegistry.ts` recording) and HUD floor progress integration.
  - Pure simulation logic in `src/sim/systems/sectorFloorDescent.ts` with zero Three.js, DOM, or `Math.random()`.
- **Out of Scope:**
  - Macro-scale map expansion passes beyond regional sector zones.
  - Multiplayer synchronization or server-side state replication.

## Package & Asset Sourcing
- No new packages required (uses existing koota ECS, zod, and sim structures).
- No new asset files required (uses existing programmatic/registered VFX and tilesets).

## Rule Compliance
- Complies fully with `AGENTS.md` rules (deterministic simulation, pure sim in `src/sim`, strict test-driven development, and OpenSpec standards).
