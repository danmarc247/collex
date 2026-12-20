# Proposal: Sector 01 Capstone Boss Encounter (`sector1-boss-encounter`)

## Goal
Implement the definitive Sector 01 capstone boss encounter for `tenement` / `corroded_noir`, featuring arena lock-in, multi-phase choreography (heavy slag slam, arena hazard zones, enraged add waves), deterministic telegraphs, and a rewarding defeat sequence with guaranteed Tier 3+ gear and Outpost-04 debrief trigger.

## Scope
- Dedicated boss arena at the end of Sector 01 with automated gate lock-in upon entry.
- Boss HUD integration showing boss name banner ("VULC-9 SLAG CONSTRUCT"), dynamic health bar, and phase indicators.
- Multi-phase combat choreography (`src/sim/ai/bossChoreography.ts` & `src/sim/systems/enemies.ts`):
  - **Phase 1 (100%–65% HP)**: Heavy slag slam and sweeping beam telegraphed via TSL/mesh lines.
  - **Phase 2 (65%–30% HP)**: Arena hazard activation (molten floors) and arc/slag barrage.
  - **Phase 3 (<30% HP)**: Enraged overdrive, faster windups, and add wave spawns.
- Deterministic stagger and vulnerability windows.
- Defeat reward flow: guaranteed Tier 3+ gear drop, scrip/tape/redactions payout, Sector 01 clearance flag, exit gate unlock, and Outpost-04 debrief transition.

## Non-Goals
- Adding new external 3D asset loaders or packages beyond existing Three.js TSL / Koota / Zod stack.
- Modifying Sector 02 generation rules.

## AGENTS.md Compliance
- Renderer code uses only `three/webgpu`, `three/tsl`, `three/addons/*`.
- Simulation code in `src/sim/` is deterministic, uses no wall-clock time or `Math.random()`, and imports neither `three` nor the DOM.
- Follows all strict formatting constraints and determinism contracts.
