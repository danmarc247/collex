# Design: Multi-Floor Sector Zone Descent & No-Backtracking Architecture

## Architecture & Systems
- **Simulation System (`src/sim/systems/sectorFloorDescent.ts`):**
  - Manages multi-floor sector state in the ECS world.
  - Enforces deterministic progression from floor `1` to `N` (`totalFloors` between 3 and 5).
  - Tracks `remainingHostiles` per floor. When `remainingHostiles === 0`, opens the One-Way Forward Descent Gate (`descentGateOpen = true`).
  - Implements permanent floor sealing behind Unit K-04 (`sealedFloors` bitset or list).
  - Scales enemy health, enemy damage, boss strength and loot quality by floor (`computeFloorDifficultyProfile`).
  - On the final floor (`currentFloor === totalFloors`), emptying the floor triggers the 120-step Local Sector Boss Summon Telegraph (`sector-clearance-boss-summoning`), followed by boss defeat unlocking the Sector Extraction Gate and updating `sectorProgress.ts`.
- **Engine & Renderer (`src/engine/` & `src/game/`):**
  - Triggers `orbitalGlitchVariants` transition and records `floor_descent_transition` in `vfxRegistry.ts` when stepping through a Forward Descent Gate.
  - HUD integration displaying current floor progress (`FLOOR 2/4`, `DESCENT GATE OPEN — NO BACKTRACK`, `FINAL FLOOR 4/4 — BOSS DECK`), clearance gauge, and straggler pings.
- **Relevant Skills (`.agents/skills/`):**
  - `game-systems`: ECS traits, deterministic simulation loop.
  - `ui-input-accessibility`: HUD and status integration.
  - `threejs-webgpu-tsl`: VFX and orbital glitch variants.

## Compliance
- Pure simulation logic in `src/sim` imports neither Three.js nor the DOM.
- Deterministic per seed with zero `Math.random()` or `Date.now()`.

## Decisions (24 December 2026)

- Deeper floors get stronger enemies and better loot, not more enemies: the owner fixed the number of enemies per floor for the campaign.
- The start of a floor is safer than first planned: no enemy within 12 m and none in sight within 20 m. That makes the cap of two scouts at the edge unnecessary. The cap and `rareSpawnPolicy` were never built and are withdrawn.
- Task 2.3 (full verify and pictures) is removed. The one shared verify run of the lead and the owner acceptance of 23 December 2026 (looks count as accepted for now, each with a REVIEW jump) cover it; this change does not repeat them.
